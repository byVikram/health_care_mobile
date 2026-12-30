// "Your week at a glance" (design: doc_profile.html, Doctor 5e). Every place together, day by day: the hours each place gets in a
// week, a chip per weekday (an amber dot marks a day with overlapping hours) and the chosen day's time ranges, the overlapping ones
// marked with who they overlap. Only in-clinic hours are drawn and checked for overlaps (a video call may share a time with a
// visit); video hours show as one row of totals, only while video consultations are on. It reads the screen's draft, so it
// follows edits before they are saved.

import React, { useState } from 'react'
import {
	StyleSheet,
	Text,
	TouchableOpacity,
	View,
} from 'react-native'
import { AppScrollView as ScrollView } from '../../../../components/common/layout/AppScroll'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { AppButton } from '../../../../components/common'
import { VIDEO_CONSULTATION_ENABLED } from '../../../../config/features'
import { APP_COLORS, TONES, TONE_ORDER } from '../../../../config/theme'
import {
	DAY_FULL,
	DAY_SHORT,
	WEEK_ORDER,
	dayRanges,
	formatTime,
	toHHMM,
	toMinutes,
	type WeekSections,
} from '../availabilityUtils'

export type GlanceClinic = { id: string; name: string; week: WeekSections; video: WeekSections }

export type GlanceSlot = {
	clinic: number
	start: number
	end: number
	/** Overlaps a range at another place. */
	clash: boolean
	/** The other places it overlaps. */
	with: string[]
}

export type GlanceDay = { day: number; slots: GlanceSlot[]; minutes: number; places: number; clash: boolean }

/** "3 hrs 30 min", "5 hrs", "45 min". */
export const formatDuration = (minutes: number): string => {
	const h = Math.floor(minutes / 60)
	const m = minutes % 60
	if (h === 0) return `${m} min`
	return `${h} ${h === 1 ? 'hr' : 'hrs'}${m ? ` ${m} min` : ''}`
}

/** "3.5 hrs" for a day chip, which is only 56 wide. */
const chipHours = (minutes: number): string => {
	const h = Math.round((minutes / 60) * 10) / 10
	return `${h} ${h === 1 ? 'hr' : 'hrs'}`
}

/** "Apollo Hospital, Bangalore" -> "Apollo Hospital". */
const shortName = (name: string) => name.split(',')[0].trim() || name

/** What each clinic is called in a slot row: the short name, or the full one when two clinics would read the same. */
export const clinicLabels = (clinics: GlanceClinic[]): string[] => {
	const short = clinics.map((c) => shortName(c.name))
	return clinics.map((c, i) => (short.filter((n) => n === short[i]).length > 1 ? c.name : short[i]))
}

const tone = (i: number) => TONES[TONE_ORDER[i % TONE_ORDER.length]]

const timeOf = (minutes: number) => formatTime(toHHMM(minutes))

/** Minutes covered by at least one of the ranges (a stretch that two ranges share counts once). */
const coveredMinutes = (ranges: { start: number; end: number }[]): number => {
	let covered = 0
	let reach = -1
	for (const { start, end } of [...ranges].sort((a, b) => a.start - b.start)) {
		const from = Math.max(start, reach)
		if (end > from) covered += end - from
		reach = Math.max(reach, end)
	}
	return covered
}

/** Minutes of the week covered by at least one range of `weeks` (video hours may be saved under any of the places). */
const unionMinutes = (weeks: WeekSections[]): number =>
	WEEK_ORDER.reduce(
		(total, day) =>
			total +
			coveredMinutes(
				weeks
					.flatMap((w) => (w[day] ? dayRanges(w[day]) : []))
					.map((r) => ({ start: toMinutes(r.start), end: toMinutes(r.end) }))
					.filter((r) => r.end > r.start)
			),
		0
	)

export type Glance = {
	days: GlanceDay[]
	places: { id: string; name: string; minutes: number }[]
	videoMinutes: number
	totalMinutes: number
	/** The first weekday (Monday first) with overlapping hours, or null. */
	clashDay: GlanceDay | null
}

/** Everything the screen and the Availability entry row show, from the clinics' draft weeks. */
export const buildGlance = (clinics: GlanceClinic[]): Glance => {
	const labels = clinicLabels(clinics)
	const days: GlanceDay[] = WEEK_ORDER.map((day) => {
		const raw = clinics
			.flatMap((c, clinic) =>
				(c.week[day] ? dayRanges(c.week[day]) : []).map((r) => ({
					clinic,
					start: toMinutes(r.start),
					end: toMinutes(r.end),
				}))
			)
			.filter((s) => s.end > s.start)
			.sort((a, b) => a.start - b.start || a.end - b.end)
		const slots: GlanceSlot[] = raw.map((s) => {
			const others = [
				...new Set(
					raw.filter((o) => o.clinic !== s.clinic && o.start < s.end && s.start < o.end).map((o) => o.clinic)
				),
			]
			return { ...s, clash: others.length > 0, with: others.map((i) => labels[i]) }
		})
		return {
			day,
			slots,
			// time covered, so hours two places share count once
			minutes: coveredMinutes(slots),
			places: new Set(slots.map((s) => s.clinic)).size,
			clash: slots.some((s) => s.clash),
		}
	})
	const places = clinics.map((c, i) => ({
		id: c.id,
		name: c.name,
		minutes: days.reduce(
			(total, d) => total + d.slots.filter((s) => s.clinic === i).reduce((n, s) => n + (s.end - s.start), 0),
			0
		),
	}))
	return {
		days,
		places,
		videoMinutes: unionMinutes(clinics.map((c) => c.video)),
		totalMinutes: days.reduce((total, d) => total + d.minutes, 0),
		clashDay: days.find((d) => d.clash) ?? null,
	}
}

/** "67 hrs · 3 places", or "No hours set yet". */
export const glanceTotal = (g: Glance) =>
	g.totalMinutes === 0
		? 'No hours set yet'
		: `${formatDuration(g.totalMinutes)} · ${g.places.length} ${g.places.length === 1 ? 'place' : 'places'}`

export type WeekAtAGlanceProps = {
	clinics: GlanceClinic[]
	/** The doctor has edited the weekly hours without saving: say the picture includes them. */
	unsaved?: boolean
	/** "Fix in weekly hours" on a day with overlapping hours. */
	onFix?: (day: number, clinicId: string) => void
}

export function WeekAtAGlance({ clinics, unsaved = false, onFix }: WeekAtAGlanceProps) {
	const glance = buildGlance(clinics)
	const labels = clinicLabels(clinics)
	// opens on the first day with overlapping hours (that is what the doctor needs to see), else the first day with hours
	const [picked, setPicked] = useState<number | null>(null)
	const current =
		glance.days.find((d) => d.day === picked) ??
		glance.clashDay ??
		glance.days.find((d) => d.minutes > 0) ??
		glance.days[0]

	return (
		<>
			<View style={styles.section}>
				<View style={styles.totalRow}>
					<Text style={styles.eyebrow}>THIS WEEK</Text>
					<Text style={styles.total}>{glanceTotal(glance)}</Text>
				</View>
				{unsaved && (
					<Text style={styles.unsaved}>
						Includes changes you have not saved yet. Save them under Weekly hours.
					</Text>
				)}
				<View style={styles.places}>
					{glance.places.map((p, i) => (
						<View key={p.id} style={[styles.placeRow, i > 0 && styles.rule]}>
							<View style={[styles.dot, { backgroundColor: tone(i).ink }]} />
							<Text style={styles.placeName} numberOfLines={1}>
								{p.name}
							</Text>
							<Text style={styles.placeHours}>
								{p.minutes ? `${formatDuration(p.minutes)} / week` : 'No hours'}
							</Text>
						</View>
					))}
					{VIDEO_CONSULTATION_ENABLED && (
						<View style={[styles.placeRow, styles.rule]}>
							<View style={[styles.dot, { backgroundColor: APP_COLORS.inkDisabled }]} />
							<Text style={[styles.placeName, !glance.videoMinutes && styles.off]}>Video call</Text>
							<Text style={[styles.placeHours, !glance.videoMinutes && styles.off]}>
								{glance.videoMinutes ? `${formatDuration(glance.videoMinutes)} / week` : 'Not set'}
							</Text>
						</View>
					)}
				</View>
			</View>

			<View style={[styles.section, styles.daySection]}>
				<ScrollView
					horizontal
					showsHorizontalScrollIndicator={false}
					style={styles.chipScroll}
					contentContainerStyle={styles.chips}
					accessibilityRole="tablist"
				>
					{glance.days.map((d) => {
						const sel = d.day === current.day
						return (
							<TouchableOpacity
								key={d.day}
								onPress={() => setPicked(d.day)}
								style={[styles.chip, sel && styles.chipSel]}
								accessibilityRole="tab"
								accessibilityState={{ selected: sel }}
								accessibilityLabel={`${DAY_FULL[d.day]}, ${d.minutes ? `${formatDuration(d.minutes)}` : 'no hours'}${d.clash ? ', overlapping hours' : ''}`}
							>
								<Text style={[styles.chipDay, sel && styles.onPrimary]}>{DAY_SHORT[d.day]}</Text>
								<Text
									style={[
										styles.chipHours,
										sel && styles.onPrimaryMuted,
										!d.minutes && !sel && styles.off,
									]}
								>
									{d.minutes ? chipHours(d.minutes) : 'Off'}
								</Text>
								{d.clash && <View style={styles.chipClash} />}
							</TouchableOpacity>
						)
					})}
				</ScrollView>

				<View style={styles.dayHead}>
					<Text style={styles.dayTitle}>{DAY_FULL[current.day]}</Text>
					<Text style={styles.daySub}>
						{current.minutes
							? `${formatDuration(current.minutes)} · ${current.places} ${current.places === 1 ? 'place' : 'places'}`
							: 'Off'}
					</Text>
				</View>

				{current.clash && (
					<View style={styles.note} accessibilityRole="alert">
						<MaterialCommunityIcons
							name="alert-outline"
							size={16}
							color={APP_COLORS.warning}
							style={styles.noteIcon}
						/>
						<Text style={styles.noteText}>
							<Text style={styles.noteBold}>Overlapping hours. </Text>
							Patients could book you at two places at the same time.
						</Text>
					</View>
				)}

				{current.slots.length === 0 ? (
					<View style={styles.empty}>
						<Text style={styles.emptyText}>
							No bookings on {DAY_FULL[current.day]}s. Add hours under Weekly hours.
						</Text>
					</View>
				) : (
					<View style={styles.slots}>
						{current.slots.map((s, i) => (
							<View
								key={`${s.clinic}-${s.start}-${i}`}
								style={[styles.slot, s.clash && styles.slotClash]}
								accessible
								accessibilityLabel={`${timeOf(s.start)} to ${timeOf(s.end)}, ${clinics[s.clinic].name}${s.clash ? `, overlaps with ${s.with.join(' and ')}` : ''}`}
							>
								<Text style={styles.slotTime}>
									{timeOf(s.start)} – {timeOf(s.end)}
								</Text>
								<View style={styles.slotPlace}>
									<View style={[styles.slotDot, { backgroundColor: tone(s.clinic).ink }]} />
									<Text style={styles.slotPlaceText} numberOfLines={1}>
										{labels[s.clinic]} · {formatDuration(s.end - s.start)}
									</Text>
								</View>
								{s.clash && <Text style={styles.slotWith}>Overlaps with {s.with.join(' and ')}</Text>}
							</View>
						))}
					</View>
				)}

				{current.clash && onFix && (
					<AppButton
						variant="outline"
						size="md"
						onPress={() => onFix(current.day, clinics[current.slots.find((s) => s.clash)!.clinic].id)}
					>
						Fix in weekly hours
					</AppButton>
				)}
			</View>
		</>
	)
}

const styles = StyleSheet.create({
	section: { backgroundColor: APP_COLORS.surface, paddingVertical: 14, paddingHorizontal: 16, gap: 10 },
	daySection: { gap: 14, paddingBottom: 16 },
	totalRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
	eyebrow: { fontSize: 12, lineHeight: 16, fontWeight: '800', letterSpacing: 0.7, color: APP_COLORS.inkMuted },
	total: { fontSize: 15, lineHeight: 20, fontWeight: '800', color: APP_COLORS.ink },
	unsaved: { fontSize: 12, lineHeight: 16, fontWeight: '700', color: APP_COLORS.warning },
	places: { borderWidth: 1, borderColor: APP_COLORS.cardBorder, borderRadius: 12, overflow: 'hidden' },
	placeRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 12 },
	rule: { borderTopWidth: 1, borderTopColor: APP_COLORS.cardBorder },
	dot: { width: 10, height: 10, borderRadius: 5 },
	placeName: { flex: 1, fontSize: 14, lineHeight: 20, fontWeight: '700', color: APP_COLORS.ink },
	placeHours: { fontSize: 13, lineHeight: 18, fontWeight: '600', color: APP_COLORS.inkMuted },
	off: { color: APP_COLORS.inkDisabled },
	chipScroll: { marginHorizontal: -16, flexGrow: 0 },
	chips: { gap: 8, paddingHorizontal: 16, paddingVertical: 2 },
	chip: {
		width: 56,
		height: 52,
		borderRadius: 10,
		borderWidth: 1.5,
		borderColor: APP_COLORS.mintAccent,
		backgroundColor: APP_COLORS.mint,
		alignItems: 'center',
		justifyContent: 'center',
		gap: 2,
	},
	chipSel: { backgroundColor: APP_COLORS.primary, borderColor: APP_COLORS.primary },
	chipDay: { fontSize: 14, lineHeight: 18, fontWeight: '800', color: APP_COLORS.ink },
	chipHours: { fontSize: 10, lineHeight: 12, fontWeight: '600', color: APP_COLORS.primary },
	onPrimary: { color: APP_COLORS.surface },
	onPrimaryMuted: { color: APP_COLORS.mint },
	chipClash: {
		position: 'absolute',
		top: 2,
		right: 2,
		width: 10,
		height: 10,
		borderRadius: 5,
		backgroundColor: APP_COLORS.star,
		borderWidth: 1.5,
		borderColor: APP_COLORS.surface,
	},
	dayHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
	dayTitle: { fontSize: 16, lineHeight: 22, fontWeight: '800', color: APP_COLORS.ink },
	daySub: { fontSize: 13, lineHeight: 18, color: APP_COLORS.inkMuted },
	note: {
		flexDirection: 'row',
		gap: 8,
		paddingVertical: 10,
		paddingHorizontal: 12,
		borderRadius: 12,
		backgroundColor: APP_COLORS.warningBg,
	},
	noteIcon: { marginTop: 1 },
	noteText: { flex: 1, fontSize: 13, lineHeight: 18, color: APP_COLORS.inkMuted },
	noteBold: { fontWeight: '800', color: APP_COLORS.warning },
	slots: { gap: 8 },
	slot: {
		gap: 2,
		padding: 12,
		borderRadius: 12,
		borderWidth: 1,
		borderColor: APP_COLORS.cardBorder,
		backgroundColor: APP_COLORS.surface,
	},
	slotClash: { borderColor: `${APP_COLORS.warning}33`, backgroundColor: APP_COLORS.warningBg },
	slotTime: { fontSize: 15, lineHeight: 20, fontWeight: '800', color: APP_COLORS.ink },
	slotPlace: { flexDirection: 'row', alignItems: 'center', gap: 6 },
	slotDot: { width: 8, height: 8, borderRadius: 4 },
	slotPlaceText: { flexShrink: 1, fontSize: 13, lineHeight: 18, color: APP_COLORS.inkMuted },
	slotWith: { fontSize: 12, lineHeight: 16, fontWeight: '700', color: APP_COLORS.warning },
	empty: { padding: 14, borderRadius: 12, borderWidth: 1.5, borderStyle: 'dashed', borderColor: APP_COLORS.divider },
	emptyText: { fontSize: 13, lineHeight: 18, color: APP_COLORS.inkMuted, textAlign: 'center' },
})
