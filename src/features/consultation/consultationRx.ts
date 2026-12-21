// src/features/consultation/consultationRx.ts
//
// What the doctor writes in "Today's consultation" besides the notes: the medicines, the tests, the referral and the follow-up date.
// On Sign & send the medicines and tests go as data (`buildPrescription`, the `prescription` part of the notes submission, kept as rows,
// and drawn by the server as the MEDICINES and TESTS ADVISED sections of the prescription page); the referral goes as a line of the notes
// text (`composeRxNotes`). The wording of the card (strength, days, area, signature, follow-up) is here too, the same as the server's page.

import { clinicTodayIso, DOW_SHORT, MON_SHORT } from '../doctor/scheduleUtils'
import type { PrescriptionPayload } from './ConsultationService'
import type { FavouriteDoctorListItem } from '../doctor/search/components/FavouriteDoctorList'

export type RxTime = 'm' | 'a' | 'n'
export type RxFood = 'Before food' | 'After food'

export type RxMedicine = {
	id: string
	/** "Metformin 500 mg" */
	name: string
	/** LabStack's catalogue id when picked from the search; null for a medicine typed by hand. */
	drugId: string | null
	/** How much to take at each time of the day, in halves: 0 (not then), 0.5, 1, 1.5 ... up to DOSE_MAX. */
	doses: Record<RxTime, number>
	food: RxFood
	/** "1 month", "10 days", "Ongoing" */
	duration: string
}

/** `sent`: the referral is already made on the server (the other doctor and the patient know), so it can no longer be changed or removed here. */
export type RxReferral = { doctor: FavouriteDoctorListItem; note: string; sent?: boolean }

export const RX_TIMES: { id: RxTime; label: string }[] = [
	{ id: 'm', label: 'Morning' },
	{ id: 'a', label: 'Afternoon' },
	{ id: 'n', label: 'Night' },
]

export const RX_FOODS: RxFood[] = ['Before food', 'After food']

export const RX_DURATIONS = ['3 days', '5 days', '1 week', '2 weeks', '1 month', '3 months', 'Ongoing']
export const CUSTOM_DURATION = 'Custom…'
export type DurationUnit = 'days' | 'weeks' | 'months'
export const DURATION_UNITS: { id: DurationUnit; label: string }[] = [
	{ id: 'days', label: 'Days' },
	{ id: 'weeks', label: 'Weeks' },
	{ id: 'months', label: 'Months' },
]

/** "10 days", "1 week": the unit loses its s for one. */
export function formatDuration(count: number | string, unit: DurationUnit): string {
	const n = Math.max(1, parseInt(String(count), 10) || 1)
	return `${n} ${n === 1 ? unit.replace(/s$/, '') : unit}`
}

// What the search lists comes from LabStack (see consultationCatalogue.ts): one row per product, so "Metformin 500 mg" and
// "Metformin 1000 mg" are two rows and the strength is part of the name.

export type MedicineSuggestion = {
	/** LabStack's catalogue id (LSD...). */
	drugId: string
	name: string
	/** "Metformin · strip of 10": the salt and the pack, when LabStack says. */
	meta: string
	/** The part of the name the doctor typed (shown bold) and the rest. */
	hit: string
	rest: string
}

export type TestSuggestion = {
	testId: string
	kind: 'test' | 'package'
	name: string
	meta: string
	hit: string
	rest: string
}

/** A test on the prescription: from the lab catalogue (has an id) or typed by hand (has none). */
export type RxTest = { key: string; name: string; testId: string | null; kind: 'test' | 'package' | null; meta: string }

export function newTest(name: string, from?: { testId: string; kind: 'test' | 'package'; meta: string }): RxTest {
	return {
		key: from ? `lab-${from.testId}` : `typed-${name.trim().toLowerCase()}`,
		name: name.trim(),
		testId: from?.testId ?? null,
		kind: from?.kind ?? null,
		meta: from?.meta ?? 'Added as typed',
	}
}

/** Bold the typed part of a name when it starts with it, else show the name plain. */
export function splitHit(name: string, query: string): { hit: string; rest: string } {
	const q = query.trim().toLowerCase()
	const at = q ? name.toLowerCase().indexOf(q) : -1
	return at < 0 ? { hit: '', rest: name } : { hit: name.slice(0, at + q.length), rest: name.slice(at + q.length) }
}

/** A dose goes up and down by half a tablet; the backend allows up to 10 (`PrescriptionMedicineIn`). */
export const DOSE_STEP = 0.5
export const DOSE_MAX = 10

/** 0 -> "0", 0.5 -> "1/2", 1 -> "1", 1.5 -> "1 1/2": plain characters, the same as the saved page (its font has no half sign). */
export function doseText(dose: number): string {
	const whole = Math.floor(dose)
	const half = dose - whole >= 0.5
	if (!half) return String(whole)
	return whole ? `${whole} 1/2` : '1/2'
}

/** One tap on + or -: half a tablet more or less, never below 0 or above DOSE_MAX. */
export const stepDose = (dose: number, direction: 1 | -1): number =>
	Math.min(DOSE_MAX, Math.max(0, Math.round((dose + direction * DOSE_STEP) / DOSE_STEP) * DOSE_STEP))

/** "1 – 0 – 1", "1/2 – 0 – 1 1/2" */
export const dosePattern = (m: RxMedicine): string =>
	`${doseText(m.doses.m)} – ${doseText(m.doses.a)} – ${doseText(m.doses.n)}`

/** The name up to the first word that starts with a digit (the strength), and the rest: ("Metformin", "1000 mg tablet"). */
export function splitMedicineName(name: string): { brand: string; strength: string } {
	const words = name.trim().split(/\s+/)
	const at = words.findIndex((w, i) => i > 0 && /^\d/.test(w))
	return at < 0
		? { brand: words.join(' '), strength: '' }
		: { brand: words.slice(0, at).join(' '), strength: words.slice(at).join(' ') }
}

/** The card says days, as the server stores them: "30 days", "1 day"; "Ongoing" when there is no number. */
export function durationText(duration: string): string {
	const days = durationDays(duration)
	return days == null ? 'Ongoing' : `${days} day${days === 1 ? '' : 's'}`
}

/** ("Karolahealth Clinic", "Indiranagar") from "Karolahealth Clinic · Indiranagar"; a name without the dot has no area. */
export function splitClinic(name: string): { clinic: string; area: string } {
	const text = name.trim()
	const at = text.indexOf(' · ')
	const clinic = at < 0 ? '' : text.slice(0, at).trim()
	const area = at < 0 ? '' : text.slice(at + 3).trim()
	return clinic && area ? { clinic, area } : { clinic: text, area: '' }
}

/** A gap in days as a doctor would say it: 14 -> "2 weeks", 30 -> "1 month", 90 -> "3 months", 10 -> "10 days". */
export function intervalText(days: number): string {
	const [size, unit] = (
		[
			[30, 'month'],
			[7, 'week'],
			[1, 'day'],
		] as const
	).find(([s]) => days % s === 0)!
	const count = days / size
	return `${count} ${unit}${count === 1 ? '' : 's'}`
}

export function newMedicine(name: string, drugId: string | null = null): RxMedicine {
	return {
		id: `rx-${Date.now()}-${Math.round(Math.random() * 1e6)}`,
		name,
		drugId,
		doses: { m: 1, a: 0, n: 0 },
		food: 'After food',
		duration: '1 month',
	}
}

// ── Follow-up ────────────────────────────────────────────────────────────────

/** 'custom' is a date the doctor picks; 'none' is nothing chosen (it is not offered as a button: tapping the chosen one again clears it). */
export type FollowUpOption = '2wk' | '1month' | '3months' | 'custom' | 'none'

export const FOLLOW_UP_OPTIONS: { id: FollowUpOption; label: string; days: number | null }[] = [
	{ id: '2wk', label: '2 wks', days: 14 },
	{ id: '1month', label: '1 month', days: 30 },
	{ id: '3months', label: '3 months', days: 90 },
	{ id: 'custom', label: 'Custom', days: null },
]

/**
 * The follow-up date as the API wants it ('YYYY-MM-DD', the clinic's calendar), or null for none. `customIso` is the picked date of
 * 'custom' ('' until one is picked).
 */
export function followUpIso(option: FollowUpOption, customIso = ''): string | null {
	if (option === 'custom') return customIso || null
	const days = FOLLOW_UP_OPTIONS.find((f) => f.id === option)?.days
	if (days == null) return null
	const [y, m, d] = clinicTodayIso().split('-').map(Number)
	return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

/** "Tue 22 Dec" for a 'YYYY-MM-DD' date. */
export function shortDay(iso: string): string {
	const [y, m, d] = iso.split('-').map(Number)
	const day = new Date(Date.UTC(y, m - 1, d))
	return `${DOW_SHORT[day.getUTCDay()]} ${d} ${MON_SHORT[m - 1]}`
}

/** Whole days from the clinic's today to a 'YYYY-MM-DD' date (negative for a past date). */
export function daysFromToday(iso: string): number {
	const [y, m, d] = iso.split('-').map(Number)
	const [ty, tm, td] = clinicTodayIso().split('-').map(Number)
	return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(ty, tm - 1, td)) / 86_400_000)
}

/** The card's follow-up line: "After 1 month · Sat 25 Oct", or "No follow-up". The gap is counted from the clinic's today, as the saved page does. */
export function followUpLine(option: FollowUpOption, customIso = ''): string {
	const iso = followUpIso(option, customIso)
	if (!iso) return 'No follow-up'
	const days = daysFromToday(iso)
	return days >= 1 ? `After ${intervalText(days)} · ${shortDay(iso)}` : shortDay(iso)
}

/** What a follow-up button says under its label: the date, or "Pick date" for a custom one not picked yet. */
export function followUpDateLabel(option: FollowUpOption, customIso = ''): string {
	const iso = followUpIso(option, customIso)
	if (iso) return shortDay(iso)
	return option === 'custom' ? 'Pick date' : 'No visit'
}

/** The earliest date a custom follow-up can be: tomorrow, on the clinic's calendar (noon, so no time zone moves it a day). */
export function followUpEarliestDate(): Date {
	const [y, m, d] = clinicTodayIso().split('-').map(Number)
	return new Date(y, m - 1, d + 1, 12, 0, 0, 0)
}

/** The option a saved follow-up date was chosen with: the preset that gives exactly that date, else 'custom'. */
export function followUpOptionFor(iso: string): FollowUpOption {
	const preset = FOLLOW_UP_OPTIONS.find((f) => f.days != null && followUpIso(f.id) === iso)
	return preset ? preset.id : 'custom'
}

// ── Into the notes ──────────────────────────────────────────────────────────

export type ComposeInput = {
	notes: string
	referral: RxReferral | null
}

/**
 * The text that goes to the server as the notes: what the doctor typed, then the referral as a plain line (it has no place of its own yet).
 * The medicines and tests are NOT in it: they go as data (buildPrescription) and the server draws them as the MEDICINES and TESTS sections
 * of the prescription page, so writing them here too would print them twice.
 */
export function composeRxNotes({ notes, referral }: ComposeInput): string {
	const parts: string[] = []
	if (notes.trim()) parts.push(notes.trim())
	if (referral) {
		const where = referral.doctor.specialities?.[0] ? ` (${referral.doctor.specialities[0]})` : ''
		parts.push(
			`Referred to ${referral.doctor.name}${where}${referral.note.trim() ? `: ${referral.note.trim()}` : ''}`
		)
	}
	return parts.join('\n\n')
}

// ── Into the prescription data ──────────────────────────────────────────────

/** "2 weeks" -> 14, "1 month" -> 30, "10 days" -> 10; "Ongoing" (or anything it cannot read) -> null, which the server keeps as ongoing. */
export function durationDays(text: string): number | null {
	const m = /^(\d+)\s+(day|week|month)s?$/i.exec(text.trim())
	if (!m) return null
	const perUnit = { day: 1, week: 7, month: 30 }[m[2].toLowerCase() as 'day' | 'week' | 'month']
	return Math.min(365, parseInt(m[1], 10) * perUnit)
}

/** The medicines and tests as the server stores them, and draws on the prescription page. */
export function buildPrescription(meds: RxMedicine[], tests: RxTest[]): PrescriptionPayload {
	return {
		medicines: meds.map((m) => ({
			medicine_name: m.name,
			labstack_drug_id: m.drugId,
			dose_morning: m.doses.m,
			dose_afternoon: m.doses.a,
			dose_night: m.doses.n,
			food_timing: m.food === 'Before food' ? 'BEFORE_FOOD' : 'AFTER_FOOD',
			duration_days: durationDays(m.duration),
		})),
		lab_items: tests.map((t) => ({
			item_name: t.name,
			lab_catalogue_item_id: t.testId,
			item_type: t.kind === 'package' ? 'PACKAGE' : 'TEST',
		})),
	}
}
