# ICU care

Two sides of one feature, both in `src/features/icu/`, talking to `health_care_backend/app/icu` through `src/services/icuService.ts`.

## ICU care partner (role `icu_care_partner`)

- Sign-up is the usual register + OTP; the name field reads "Hospital name" and there is no Welcome screen: the partner lands on the Beds tab.
- Tabs: **Beds** (`partner/IcuBedsScreen`, on the Home route) and **Profile** (the shared profile hub, `HubRole` `icu`).
- Beds asks for the hospital's details until they are complete, then shows free beds and ventilators, "Update availability" and one row per bed type (3+ Available, 1–2 Few left, 0 Full).
- `IcuHospitalPage`: photo (the shared avatar upload), name, type, helpdesk numbers, address and map pin. There is no map view: the pin comes from the phone's position or an address search (`components/PinSheet`).
- `IcuDocumentsPage`: the registration number and expiry date, and five documents (clinical establishment registration, HFR ID, government photo ID or staff ID, authorisation letter, proof of ownership), all required. An admin approves them on the web portal (Verification > ICU hospitals) before patients see the hospital. Later changes to details apply at once.

## Patient

- The "ICU care" tile on Home opens `patient/IcuHospitalsPage` (search with voice, bed type chips, filters, sort; nearest first) and `IcuHospitalDetailPage` (beds by type, address, directions, share, call the ICU helpdesk). Both have the Call 108 banner.
- "Real time" means fetched on open, on pull-down and every 30 seconds while the screen is in front (`patient/useLiveRefresh`).

## Not built

Bed booking or admission requests, push alerts for ICU, and a re-review when a verified hospital changes its name or address.
