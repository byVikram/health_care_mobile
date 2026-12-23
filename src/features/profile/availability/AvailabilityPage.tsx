// Availability for doctors: hours per hospital / clinic and per mode (in clinic or video). Ancillary providers keep no schedule
// (only the online switch on Today); their profile row opens TravelRadiusPage instead.
//   Weekly hours  -- pick a day, turn it on, then add Morning / Afternoon / Evening time ranges; "Copy to
//                    all weekdays"; slot length. Saved with the footer button.
//   Your week at a glance -- a row above the tabs opens a read-only screen with every clinic's in-clinic hours together, day by
//                    day, and the overlapping ones marked (it follows unsaved edits; "Fix in weekly hours" comes back here).
//   Time off & custom hours (special days) -- leave / unavailable, a break, or different hours for one date. Each save / delete is immediate.

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import Toast from 'react-native-toast-message'
import { AppConfirmSheet, AppFormCard, AppSaveFooter, AppSegmentedControl, AppToggle } from '../../../components/common'
import { VIDEO_CONSULTATION_ENABLED } from '../../../config/features'
import { APP_COLORS } from '../../../config/theme'
import { useAuth } from '../../../context/AuthContext'
import { apiErrorMessage } from '../../ancillary/patient/useVisitPatientAddress'
import { ROUTES } from '../../../navigation/routes'
import type { AppStackParamList } from '../../../navigation/types'
import {
	createDoctorOverride,
	deleteDoctorOverride,
	fetchDoctorHospitals,
	fetchDoctorOverrides,
	previewDoctorOverride,
	type OverridePreview,
	saveDoctorWeeklyHours,
} from '../doctor/doctorProfileService'
import TravelRadiusPage from '../ancillary/TravelRadiusPage'
import { useProfileForm } from '../hooks/useProfileForm'
import { ProfileScreen } from '../shared/components/ProfileScreen'
import {
	DAY_FULL,
	SECTION_DEFAULT_RANGE,
	cloneWeek,
	dayRanges,
	daySummary,
	emptyDay,
	emptyWeek,
	isDayOn,
	overrideKind,
	parseIsoDate,
	toIsoDate,
	weekHasErrors,
	type DateOverride,
	type TimeRange,
	type WeekSections,
} from './availabilityUtils'
import {
	doctorAvailabilityToWeek,
	doctorOverridePayload,
	groupDoctorOverrides,
	weeksToDoctorAvailability,
	type DoctorMode,
	type DoctorOverrideRow,
} from './availabilityAdapters'
import { DayStrip } from './components/DayStrip'
import { DaySections } from './components/DaySections'
import { SlotLengthCard } from './components/SlotLengthCard'
import { GlanceEntryRow } from './components/GlanceEntryRow'
import { OverrideDateStrip, type OverrideKind } from './components/OverrideDateStrip'
import { BlockedBookingsList } from './components/BlockedBookingsList'
import { OverridePanel } from './components/OverridePanel'
import { ClinicPickerSheet } from './components/ClinicPickerSheet'
import { showStatusModal } from '../../../services/apiService'

type Place = { id: string; name: string }
type Nav = NativeStackNavigationProp<AppStackParamList>

interface AvailabilityDraft {
	weeks: Record<string, Record<DoctorMode, WeekSections>>
	slots: Record<string, Record<DoctorMode, number>>
}

const DOCTOR_SLOTS = [10, 15, 20, 30]
const MODE_OPTIONS: { value: DoctorMode; label: string }[] = [
	{ value: 'clinic', label: 'In clinic' },
	{ value: 'video', label: 'Video' },
]
const WEEKDAYS = [1, 2, 3, 4, 5]

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** Doctors set hours per clinic; an ancillary provider only sets how far they travel. */
export default function AvailabilityPage() {
	const { role } = useAuth()
	return role === 'doctor' ? <DoctorAvailabilityPage /> : <TravelRadiusPage />
}

function DoctorAvailabilityPage() {
	const [places, setPlaces] = useState<Place[]>([])
	const [placeId, setPlaceId] = useState<string>('')
	const [mode, setMode] = useState<DoctorMode>('clinic')
	const navigation = useNavigation<Nav>()
	const { params } = useRoute<RouteProp<AppStackParamList, typeof ROUTES.STACK.PROFILE_AVAILABILITY>>()
	const [tab, setTab] = useState<'week' | 'dates'>('week')
	const [day, setDay] = useState(1)
	// "Same hours Mon–Fri": while on, an edit to any weekday is applied to all five weekdays
	const [sameHours, setSameHours] = useState(false)
	const [pickerOpen, setPickerOpen] = useState(false)

	const [doctorRows, setDoctorRows] = useState<DoctorOverrideRow[]>([])
	const [pickedDate, setPickedDate] = useState<string | null>(null)
	const [removing, setRemoving] = useState<DateOverride | null>(null)
	// a save that would cancel bookings waits here for the doctor's confirmation (the data stays while the sheet closes)
	const [cancelSheetOpen, setCancelSheetOpen] = useState(false)
	const [cancelling, setCancelling] = useState<{
		override: Pick<DateOverride, 'date' | 'off' | 'ranges' | 'note'>
		preview: OverridePreview
	} | null>(null)

	// ── Weekly hours (draft + footer save) ───────────────────────────────────
	const load = useCallback(async (): Promise<AvailabilityDraft> => {
		const hospitals = await fetchDoctorHospitals()
		const list = hospitals
			.filter((h) => h.hospital?.id)
			.map((h) => ({
				id: h.hospital!.id,
				name: h.hospital!.name || 'Clinic',
				primary: !!h.is_primary,
				availability: h.availability,
			}))
			.sort((a, b) => Number(b.primary) - Number(a.primary))
		setPlaces(list.map(({ id, name }) => ({ id, name })))
		setPlaceId((cur) => (list.some((p) => p.id === cur) ? cur : (list[0]?.id ?? '')))
		const weeks: AvailabilityDraft['weeks'] = {}
		const slots: AvailabilityDraft['slots'] = {}
		for (const p of list) {
			const clinic = doctorAvailabilityToWeek(p.availability, 'clinic')
			const video = doctorAvailabilityToWeek(p.availability, 'video')
			weeks[p.id] = { clinic: clinic.week, video: video.week }
			slots[p.id] = { clinic: clinic.slotDuration ?? 15, video: video.slotDuration ?? 15 }
		}
		return { weeks, slots }
	}, [])

	const save = useCallback(async (draft: AvailabilityDraft, saved: AvailabilityDraft) => {
		for (const id of Object.keys(draft.weeks)) {
			if (same(draft.weeks[id], saved.weeks[id]) && same(draft.slots[id], saved.slots[id])) continue
			await saveDoctorWeeklyHours(id, weeksToDoctorAvailability(draft.weeks[id], draft.slots[id]))
		}
		return draft
	}, [])

	const form = useProfileForm<AvailabilityDraft>({ load, save, successMessage: 'Availability saved' })
	const { draft } = form
	const week = draft?.weeks[placeId]?.[mode]

	const placeName = (id: string) => places.find((p) => p.id === id)?.name ?? 'Clinic'

	// "Fix in weekly hours" on the glance screen lands here: the in-clinic weekly tab on that day, at that place
	const { focusDay, focusPlace, focusKey } = params ?? {}
	const [seenFocus, setSeenFocus] = useState<number | undefined>(undefined)
	if (focusDay !== undefined && focusKey !== seenFocus) {
		setSeenFocus(focusKey)
		setMode('clinic')
		setTab('week')
		setDay(focusDay)
		if (focusPlace) setPlaceId(focusPlace)
	}

	/**
	 * The same day's ranges of the SAME kind at other places, for clash checks (two clinics at once). Video and
	 * in-clinic hours may share a time: a booking of either one takes that time for both.
	 */
	const othersFor = useCallback(
		(pid: string, m: DoctorMode, d: number): { place: string; range: TimeRange }[] => {
			if (!draft) return []
			const out: { place: string; range: TimeRange }[] = []
			for (const [otherId, modes] of Object.entries(draft.weeks)) {
				for (const otherMode of [m]) {
					if (otherId === pid) continue
					const label = `${placeName(otherId).split(',')[0]}${otherMode === 'video' ? ' (video)' : ''}`
					for (const range of dayRanges(modes[otherMode][d])) out.push({ place: label, range })
				}
			}
			return out
		},
		[draft, places]
	)

	const invalid = useMemo(() => {
		if (!draft) return false
		return Object.entries(draft.weeks).some(([pid, modes]) =>
			(['clinic', 'video'] as DoctorMode[]).some((m) => weekHasErrors(modes[m], (d) => othersFor(pid, m, d)))
		)
	}, [draft, othersFor])

	const setWeek = (next: WeekSections) =>
		form.setDraft((cur) =>
			cur
				? {
						...cur,
						weeks: { ...cur.weeks, [placeId]: { ...cur.weeks[placeId], [mode]: next } },
					}
				: cur
		)

	const setSlot = (minutes: number) =>
		form.setDraft((cur) =>
			cur
				? {
						...cur,
						slots: { ...cur.slots, [placeId]: { ...cur.slots[placeId], [mode]: minutes } },
					}
				: cur
		)

	/** Put `value` on day `d`; with "Same hours Mon–Fri" on, a weekday's value goes to every weekday. */
	const setDayValue = (d: number, value: WeekSections[number]) => {
		if (!week) return
		const next = cloneWeek(week)
		const targets = sameHours && WEEKDAYS.includes(d) ? WEEKDAYS : [d]
		for (const t of targets) next[t] = JSON.parse(JSON.stringify(value))
		setWeek(next)
	}

	const toggleDay = (on: boolean) =>
		setDayValue(day, on ? { ...emptyDay(), morning: [SECTION_DEFAULT_RANGE.morning] } : emptyDay())

	const toggleSameHours = (on: boolean) => {
		setSameHours(on)
		if (!on || !week) return
		// Turning it on makes the selected weekday (Monday when a weekend day is open) the shared set of hours.
		const source = WEEKDAYS.includes(day) ? day : 1
		const next = cloneWeek(week)
		for (const d of WEEKDAYS) next[d] = JSON.parse(JSON.stringify(week[source]))
		setWeek(next)
	}

	// ── Date overrides (immediate) ───────────────────────────────────────────
	const loadOverrides = useCallback(async () => {
		try {
			setDoctorRows(await fetchDoctorOverrides())
		} catch {
			// The weekly tab still works; the list just stays empty.
		}
	}, [])

	useEffect(() => {
		void loadOverrides()
	}, [loadOverrides])

	const today = toIsoDate(new Date())
	const overrides = useMemo(
		() => groupDoctorOverrides(doctorRows, placeId, mode).filter((o) => o.date >= today),
		[doctorRows, placeId, mode, today]
	)

	// the special day on the open date (null when the date has none)
	const pickedOverride = pickedDate ? (overrides.find((o) => o.date === pickedDate) ?? null) : null

	const offLabel = 'Unavailable all day'
	// patients who have already checked in are never cancelled: when they are the only ones, the sheet is a heads-up
	const cancelsBookings = !!cancelling && cancelling.preview.accepted.length + cancelling.preview.requests.length > 0

	/** "Tuesday 24 December" */
	const longDate = (iso: string) => {
		const d = parseIsoDate(iso)
		return `${DAY_FULL[d.getDay()]} ${d.getDate()} ${d.toLocaleString('en-GB', { month: 'long' })}`
	}

	const deleteRows = async (ids: number[]) => {
		for (const id of ids) await deleteDoctorOverride(id)
	}

	/** Saving blocks time, which cancels what is booked in it: look first, and ask the doctor when something would be cancelled. */
	const saveOverride = async (o: Pick<DateOverride, 'date' | 'off' | 'ranges' | 'note'>) => {
		const usual = week ? dayRanges(week[parseIsoDate(o.date).getDay()]) : []
		let preview: OverridePreview
		try {
			preview = await previewDoctorOverride(doctorOverridePayload(placeId, mode, o, usual))
		} catch {
			return // nothing is saved when the bookings cannot be checked (the shared API client shows the error)
		}
		if (preview.accepted.length + preview.requests.length + preview.checked_in.length > 0) {
			setCancelling({ override: o, preview })
			setCancelSheetOpen(true)
			return
		}
		await persistOverride(o, [])
	}

	/** Saves the day; `confirmedIds` are the appointments the doctor agreed to cancel (the server refuses the save without them). */
	const persistOverride = async (
		o: Pick<DateOverride, 'date' | 'off' | 'ranges' | 'note'>,
		confirmedIds: string[]
	) => {
		try {
			const usual = week ? dayRanges(week[parseIsoDate(o.date).getDay()]) : []
			if (pickedOverride) await deleteRows(pickedOverride.ids)
			try {
				await createDoctorOverride({
					...doctorOverridePayload(placeId, mode, o, usual),
					confirmed_appointment_ids: confirmedIds,
				})
			} catch (e) {
				// the old rows are already gone: put the day back as it was, so a failed save does not lose it
				if (pickedOverride) {
					try {
						await createDoctorOverride(doctorOverridePayload(placeId, mode, pickedOverride, usual))
					} catch {
						// nothing more to do: the error below is shown and the list is reloaded
					}
				}
				throw e
			}
			Toast.show({ type: 'success', text1: 'Saved' })
		} catch (e) {
			showStatusModal({
				status: 'error',
				title: "Couldn't update availability",
				description: apiErrorMessage(e) || 'Please try again.',
				submitText: 'OK',
			})
		} finally {
			await loadOverrides()
		}
	}

	const removeOverride = async () => {
		if (!removing) return
		try {
			await deleteRows(removing.ids)
			Toast.show({ type: 'success', text1: 'Removed' })
		} catch (e) {
			showStatusModal({
				status: 'error',
				title: "Couldn't update availability",
				description: e instanceof Error ? e.message : 'Please try again.',
				submitText: 'OK',
			})
		} finally {
			setRemoving(null)
			await loadOverrides()
		}
	}

	const currentSlot = draft?.slots[placeId]?.[mode]

	// A special day is unavailable all day, a break (its open time lies inside the usual hours of that weekday) or different hours.
	const kindOfOverride = (o: DateOverride): OverrideKind =>
		overrideKind(o, week ? dayRanges(week[parseIsoDate(o.date).getDay()]) : [])

	// every clinic's draft hours (unsaved edits included) for the "week at a glance" row and screen
	const glanceClinics = draft
		? places.map((p) => ({
				id: p.id,
				name: p.name,
				week: draft.weeks[p.id]?.clinic ?? emptyWeek(),
				video: draft.weeks[p.id]?.video ?? emptyWeek(),
			}))
		: []

	// "6 days a week · 1 override" under the clinic's name
	const placeSummary = (() => {
		if (!draft?.weeks[placeId]) return ''
		const daysOn = [1, 2, 3, 4, 5, 6, 0].filter(
			(d) => isDayOn(draft.weeks[placeId].clinic[d]) || isDayOn(draft.weeks[placeId].video[d])
		).length
		return `${daysOn} day${daysOn === 1 ? '' : 's'} a week · ${overrides.length} override${overrides.length === 1 ? '' : 's'}`
	})()

	return (
		<ProfileScreen
			title="Availability"
			subtitle="Hours are set per clinic"
			loading={form.loading}
			loadError={form.loadError}
			onRetry={form.reload}
			saveError={form.saveError}
			onDismissSaveError={form.clearSaveError}
			footer={
				// the weekly hours save from here; a special day saves at once, so that tab has no footer
				tab === 'week' && places.length > 0 ? (
					<AppSaveFooter
						onSave={form.submit}
						dirty={form.dirty}
						saving={form.saving}
						invalid={invalid}
						label="Save availability"
						invalidLabel="Fix the highlighted times"
					/>
				) : null
			}
			overlays={
				<>
					<ClinicPickerSheet
						visible={pickerOpen}
						onClose={() => setPickerOpen(false)}
						clinics={places.map((p) => ({
							id: p.id,
							name: p.name,
							summary: draft
								? `${[1, 2, 3, 4, 5, 6, 0].filter((d) => isDayOn(draft.weeks[p.id].clinic[d]) || isDayOn(draft.weeks[p.id].video[d])).length} days a week`
								: '',
						}))}
						selectedId={placeId}
						onSelect={setPlaceId}
					/>
					<AppConfirmSheet
						visible={!!removing}
						onClose={() => setRemoving(null)}
						title="Remove this change?"
						message="Your weekly hours will apply on this date again."
						confirmLabel="Remove"
						onConfirm={removeOverride}
					/>
					<AppConfirmSheet
						visible={cancelSheetOpen}
						onClose={() => setCancelSheetOpen(false)}
						title={
							cancelsBookings ? 'These bookings will be cancelled' : 'A patient has already checked in'
						}
						message={
							cancelling
								? cancelsBookings
									? `You are not available on ${longDate(cancelling.override.date)} at these times. Saving cancels them, and each patient is notified.`
									: `You are not available on ${longDate(cancelling.override.date)} at these times, but the patient below is already at the clinic. Nothing is cancelled.`
								: undefined
						}
						tone={cancelsBookings ? 'danger' : 'primary'}
						confirmLabel={cancelsBookings ? 'Cancel bookings and save' : 'Save'}
						cancelLabel="Go back"
						onConfirm={async () => {
							// the sheet stays open, with its spinner, until the save is done
							try {
								if (cancelling) {
									await persistOverride(
										cancelling.override,
										[...cancelling.preview.accepted, ...cancelling.preview.requests].map(
											(i) => i.id
										)
									)
								}
							} finally {
								setCancelSheetOpen(false)
							}
						}}
					>
						{cancelling && <BlockedBookingsList preview={cancelling.preview} />}
					</AppConfirmSheet>
				</>
			}
		>
			{places.length === 0 ? (
				<AppFormCard
					title="No hospitals or clinics yet"
					helper="Add a place you consult at first, then set its hours here."
				/>
			) : (
				draft &&
				week && (
					<>
						<View style={styles.placeCard}>
							{/* video calls are switched off: only clinic hours are edited, saved video hours stay as they are */}
							{VIDEO_CONSULTATION_ENABLED && (
								<AppSegmentedControl
									options={MODE_OPTIONS}
									value={mode}
									onChange={setMode}
									accessibilityLabel="Appointment type"
								/>
							)}
							<Text style={[styles.eyebrow, mode === 'video' && styles.placeOff]}>SCHEDULE FOR</Text>
							<TouchableOpacity
								style={[styles.placeRow, mode === 'video' && styles.placeRowOff]}
								onPress={() => setPickerOpen(true)}
								// Video calls aren't tied to a clinic, so the card is greyed out and can't be changed there.
								disabled={places.length < 2 || mode === 'video'}
								accessibilityRole="button"
								accessibilityState={{ disabled: places.length < 2 || mode === 'video' }}
								accessibilityLabel={`Schedule for ${placeName(placeId)}. Change clinic`}
								accessibilityHint={mode === 'video' ? 'Not used for video calls' : undefined}
							>
								<MaterialCommunityIcons name="hospital-building" size={22} color={APP_COLORS.primary} />
								<View style={styles.flex}>
									<Text style={styles.placeName} numberOfLines={1}>
										{placeName(placeId)}
									</Text>
									<Text style={styles.placeSummary} numberOfLines={1}>
										{placeSummary}
									</Text>
								</View>
								{places.length > 1 && <Text style={styles.change}>Change</Text>}
							</TouchableOpacity>
							<Text style={styles.placeNote}>Each clinic has its own hours and date overrides.</Text>
						</View>

						<GlanceEntryRow
							clinics={glanceClinics}
							onPress={() =>
								navigation.navigate(ROUTES.STACK.PROFILE_AVAILABILITY_GLANCE, {
									clinics: glanceClinics,
									unsaved: form.dirty,
								})
							}
						/>

						<View style={styles.tabs}>
							<AppSegmentedControl
								options={[
									{ value: 'week', label: 'Weekly hours' },
									{ value: 'dates', label: 'Time off' },
								]}
								value={tab}
								onChange={setTab}
								shape="rounded"
								tabs
								accessibilityLabel="Schedule view"
							/>
						</View>

						{tab === 'week' ? (
							<AppFormCard
								title="Weekly hours"
								helper="Pick a day, then add one or more time ranges, e.g. 9–10 AM and 11 AM–12 PM."
							>
								<SlotLengthCard
									options={DOCTOR_SLOTS}
									value={currentSlot}
									onChange={setSlot}
									sameHours={sameHours}
									onSameHoursChange={toggleSameHours}
								/>
								<DayStrip week={week} selected={day} onSelect={setDay} />
								<View style={styles.dayHead}>
									<View style={styles.flex}>
										<Text style={styles.dayTitle}>{DAY_FULL[day]}</Text>
										<Text style={styles.daySub}>{daySummary(week[day])}</Text>
									</View>
									<AppToggle
										value={isDayOn(week[day])}
										onValueChange={toggleDay}
										accessibilityLabel={`Available on ${DAY_FULL[day]}`}
									/>
								</View>
								{isDayOn(week[day]) ? (
									<DaySections
										day={week[day]}
										onChange={(next) => setDayValue(day, next)}
										others={othersFor(placeId, mode, day)}
									/>
								) : (
									<Text style={styles.offText}>
										No bookings on {DAY_FULL[day]}s. Turn on to add hours.
									</Text>
								)}
							</AppFormCard>
						) : (
							<AppFormCard
								title="Time off & custom hours"
								helper="Leave, a break or different hours at this clinic only. Tap a date to add or change it."
							>
								<OverrideDateStrip
									overrides={overrides}
									selected={pickedDate ?? undefined}
									kindOf={kindOfOverride}
									onPick={setPickedDate}
								/>
								{pickedDate ? (
									<OverridePanel
										key={`${pickedDate}:${pickedOverride?.ids.join(',') ?? 'new'}`}
										date={pickedDate}
										initial={pickedOverride}
										offLabel={offLabel}
										weeklyRanges={(iso) =>
											week ? dayRanges(week[parseIsoDate(iso).getDay()]) : []
										}
										onSave={saveOverride}
										onRemove={pickedOverride ? () => setRemoving(pickedOverride) : undefined}
									/>
								) : (
									<Text style={styles.offText}>
										{overrides.length
											? 'Tap a coloured date to change it, or any other date to add time off or custom hours.'
											: 'No time off or custom hours yet. Your weekly hours apply on every date. Tap a date to add one.'}
									</Text>
								)}
							</AppFormCard>
						)}
					</>
				)
			)}
		</ProfileScreen>
	)
}

const styles = StyleSheet.create({
	flex: {
		flex: 1,
	},
	placeCard: {
		backgroundColor: APP_COLORS.surface,
		padding: 16,
		gap: 10,
	},
	eyebrow: {
		fontSize: 12,
		lineHeight: 16,
		fontWeight: '800',
		letterSpacing: 0.7,
		color: APP_COLORS.inkMuted,
	},
	placeRow: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 10,
		padding: 12,
		borderRadius: 12,
		borderWidth: 1,
		borderColor: APP_COLORS.divider,
	},
	// Video mode: the clinic doesn't apply, so the card reads as unavailable.
	placeOff: {
		opacity: 0.45,
	},
	placeRowOff: {
		opacity: 0.45,
		backgroundColor: APP_COLORS.pageBg,
	},
	placeName: {
		flex: 1,
		fontSize: 15,
		lineHeight: 20,
		fontWeight: '700',
		color: APP_COLORS.ink,
	},
	change: {
		fontSize: 13,
		fontWeight: '700',
		color: APP_COLORS.primary,
	},
	placeSummary: {
		fontSize: 12,
		lineHeight: 16,
		color: APP_COLORS.inkMuted,
	},
	placeNote: {
		fontSize: 12,
		lineHeight: 16,
		color: APP_COLORS.inkMuted,
	},
	tabs: {
		paddingHorizontal: 16,
		paddingTop: 4,
	},
	dayHead: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 12,
	},
	dayTitle: {
		fontSize: 16,
		lineHeight: 22,
		fontWeight: '800',
		color: APP_COLORS.ink,
	},
	daySub: {
		fontSize: 12,
		lineHeight: 16,
		color: APP_COLORS.inkMuted,
	},
	offText: {
		fontSize: 13,
		lineHeight: 18,
		color: APP_COLORS.inkMuted,
	},
})
