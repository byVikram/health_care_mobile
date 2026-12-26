# Consultation redesign: what the backend still has to do

The doctor's Consultation screen (`src/features/consultation/ConsultationPage.tsx`) was redesigned to the "Consultation page" design. The app side is built; this note lists what it **fakes or works around** and what the backend should add so the screen can stop doing that. Items 1 and 2 are now built (backend branch `feature/consultation-prescription`, `docs/consultation-prescription.md` there); the rest is not.

Branch: `feature/doctor-consultation-redesign`. Only the screen was done. The vitals card and the Record vitals sheet are unchanged (`docs/consultation-vitals.md`).

## What the screen does today (and where it is not real)

| Part of the screen | Today | Problem |
|---|---|---|
| Medicines, Tests | Held in the page. Search is LabStack through the backend (`consultationCatalogue.ts`: `GET /api/pharmacy/drugs/search`, 3+ letters, each strength its own row; `GET /api/laboratory/catalogue`, tests and packages, and the list opens when the box is tapped), debounced; a typed one can still be added | On **Sign & send** they go as data (`buildPrescription`, the `prescription` part of the notes submission) and the server draws them as the MEDICINES and TESTS ADVISED sections of the prescription page (the same card as the preview and the scribble page: `RxPreview.tsx`, `PrescriptionPaper.tsx`, the backend's `prescription_image.py`; the colours, footer and validity come down with `GET /api/lookup/app-config` -> `prescription`, `usePrescriptionLook`). They are NOT written into the notes text any more (they would print twice); only the referral still is (`composeRxNotes`: the typed notes, then `Referred to ...`) |
| Referral | Doctor picked with the existing refer sheet (`DoctorActionSheet`, `pickDoctor`), kept on the screen, sent as a line of the notes | No referral record, the patient gets no doctor profile and cannot book from it. The existing `createReferral` was **not** used: it closes the appointment as Referred |
| Follow-up | 2 weeks / 1 month / 3 months / none, sent as `follow_up_date` | Real (already supported) |
| Clinical notes | Type or Scribble on the prescription page, submitted once and locked (`submitNotes`, 409 on a second edit) | Real. No draft: nothing is saved until Sign & send (the old "Auto-saved" label was removed) |
| Past records | Treatment history, lab / radiology / patient files, and a vitals history built from five per-type calls grouped by day on the phone | Works, but see 5 and 6 below |
| Header | Name, age, sex, blood group, weight, BMI, visit count, allergy chip | Real, from the patient record and the vitals |

## To build, in the order the screen needs it

### 1. A structured prescription: DONE except the page table
Built on the backend: `prescription_medicines` and `prescription_lab_items`, the optional JSON `prescription` part of `POST /api/treatments/appointment/{id}/notes` (same final, atomic submission), and `medicines` / `lab_items` on the treatment record and the patient history. The backend draws the medicines, tests, follow-up and signature on the page, and the app no longer sends them as lines of the notes. Still to do: the patient's own view drawn from the data, a stored referral, and "Repeat last Rx". The original plan, for reference:
- `prescription_items`: `treatment_id`, `name`, `strength`, `form`, `times` (morning / afternoon / night), `food` (before / after), `duration_value` + `duration_unit` or `ongoing`, `position`.
- `ordered_tests`: `treatment_id`, `test_code` (nullable for a typed one), `name`.
- Accept them in the same request as the notes: extend `POST /api/treatments/{appointment}/submit-notes` (multipart) with a JSON `prescription` part, so that the notes and the prescription stay one final, atomic submission (still 409 on a second one).
- Draw them on the stored prescription page properly (a medicine table, tests, referral, follow-up, the signature line), instead of relying on lines in the notes. `config/prescription.ts` already holds the page geometry.
- Return them on the treatment record, so the patient's visit summary and "Repeat last Rx" can use them.
- Done: the app sends the lists (`buildPrescription`) and `composeRxNotes` only carries the typed notes and the referral line.

### 2. Catalogues with search: DONE (LabStack, no new endpoint)
The medicine and test search use the existing LabStack-backed endpoints (see the table above); the list below was the first plan and is kept for the "often ordered" idea only.
- `GET /api/catalog/medicines?q=` → `{ name, strengths[], form, class }` (the screen's suggestions show name, form and class, then one chip per strength).
- `GET /api/catalog/tests?q=` → `{ code, name, sample, preparation }` ("Blood · 8–10 hr fasting").
- Optional: "often ordered" and "suggested for this condition" lists.
- Replaces the placeholder arrays in `consultationRx.ts`.

### 3. Referral from a consultation
- `POST /api/treatments/{appointment}/referral` (or inside the submit payload): `doctor_id`, `note`. Must **not** close the appointment (the current referral flow does).
- Notify the patient with the doctor's name only (the push rule: names, dates and times, never free text). The patient's app shows the doctor's profile and can book.
- Show it on the prescription page ("Referred to Dr X · speciality").

### 4. Draft of the notes ("Saved · 5:31 PM")
- `PUT /api/treatments/{appointment}/draft`: typed notes, medicines, tests, referral, follow-up, scribble image. Not final, not shown to the patient, overwritten each time, cleared on submit.
- The app would save on a pause in typing and when it goes to the background, and load the draft with the record. Today a doctor who leaves the screen loses everything.

### 5. Vitals history in one call
- `GET /api/patients/{id}/vitals/checks?days=` → one row per check (readings recorded together) with `recorded_at`, `recorded_by` / place (in-clinic, home visit), the readings and their ratings.
- Today the phone makes five calls (one per type, `days=365`) and groups them by clinic day. A check taken at 5:24 PM and a fix at 5:40 PM are one row on the phone only by day.

### 6. Fields the design shows that the patient record does not have
- Patient display id: the screen shows `KH-` plus the first 8 characters of `patient_public_id`. A real short, stable patient number would be better.
- Queue token of the appointment ("Token 06" in the design header).
- Conditions with a start (`Type 2 diabetes · since 2023`) and medicines with dose, schedule and adherence (`92% taken`). The screen shows the plain lists the profile has (`chronic_diseases`, `current_medications`, free text).
- Past visit kind ("Follow-up", "New") and a diagnosis per visit for the Prescriptions list (the Diagnosis input was dropped from the screen; `submitNotes` still accepts `diagnosis`).
- HbA1c target and the change since the last result for the Laboratory trend (the screen draws the bars only).

### 7. After the notes are locked
- **Addendum**: `POST /api/treatments/{id}/addendum` `{ text, notify }`. The original stays as it is; the addendum is added below it with a date and time; optional "Notify the patient". Not built in the app yet (the design has the sheet).
- **Share prescription** (WhatsApp, PDF, print): `POST /api/treatments/{id}/share` `{ channel }`, only to the patient's registered number; return the delivery status. The app shows the menu row as "coming soon".
- **Signature**: the page and the preview say "Digitally signed" (text only, no name, registration number or `signed_at`). Still to do: store who signed and when (`signed_at`, the registration number) on the record and put them on the stamp.

### 8. Notes tools (nice to have)
- Scribble → text (handwriting recognition) for the design's "Convert to text".
- Voice dictation languages (English, Hindi, Kannada). The mic is commented out in the screen (it needs a dev build, see the page header).
- `GET /api/patients/{id}/last-prescription` for "Repeat last Rx".

## What changed in the app, for the reviewer
- New: `consultationRx.ts`, `consultationCatalogue.ts` (LabStack search and the debounce hook), and `components/` `RxControls` (the design's own track switch and search box), `ConsultationHeader`, `VisitOverview`, `PastRecordsTab`, `MedicinesCard`, `TestsCard`, `ReferralFollowUp` (ReferralBlock, FollowUpCard), `RxPreview`, `ConsultationMenu`.
- Changed: `ConsultationPage.tsx` (two tabs, Review & send → Sign & send, the header folds on scroll). Reused: `AppSoftCard`, `AppIconTile`, `ConsultationNotesImage`, `DoctorActionSheet`, `PrescriptionPaper`, `VitalsNotesCard`, `RecordVitalsSheet`.
- Removed from the screen: the read-only "Vitals today" grid of the old Overview tab (the vitals card already shows today's readings), the Diagnosis field, the Voice mode entry (it was already commented out), the standalone Reports and History tabs (now folded in Past records).
- Not built from the design: Share and Addendum (above), "Repeat last Rx", Voice and "Convert to text".
- Checked with `tsc` and ESLint only; **not run on a device**. The scribble canvas, the header fold on scroll and the refer sheet inside the screen need a look on a phone.

- **Doses**: each medicine has a stepper for Morning / Afternoon / Night (`MedicinesCard.tsx`, `consultationRx.ts`: `doses`, `stepDose`, `doseText`): 0, 1/2, 1, 1 1/2 ... up to 10, sent as `dose_morning` / `dose_afternoon` / `dose_night`. The card and the saved page write halves as `1/2` and `1 1/2` (the page font has no half sign).
- **Follow-up**: 2 wks, 1 month, 3 months or Custom (a date picked with the shared `AppCalendar`, tomorrow or later); there is no None button, tapping the chosen one again clears it. Sending with Custom and no date asks for the date. The card and the saved page count "After ..." from the clinic's today.
- **Font**: the Preview and the scribble page are drawn in Roboto Regular / Bold from `assets/fonts` (the same two files as the backend's `app/assets/fonts`), loaded by `RxFonts` / `RxText` (`components/RxText.tsx`); until they load the card shows in the phone's font. Keep the files identical on both sides.
