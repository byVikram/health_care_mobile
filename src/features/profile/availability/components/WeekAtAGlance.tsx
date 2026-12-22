// "Your week at a glance": a week grid. Days run down a fixed column on the left; to its right a time ruler scrolls sideways, and the
// in-clinic hours of every clinic are coloured bars along it (one colour per clinic, the day's total under its name). Blocks that
// overlap another block (two clinics at once, or the same clinic twice) sit on separate lines and are outlined in red. It reads the
// screen's draft, so it follows edits before they are saved.

import React, { useRef } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { APP_COLORS, CARD_SHADOW, TONES, TONE_ORDER } from '../../../../config/theme'
import { DAY_SHORT, WEEK_ORDER, dayRanges, formatRange, toMinutes, type WeekSections } from '../availabilityUtils'

export type GlanceClinic = { id: string; name: string; week: WeekSections }

type Block = { clinic: number; start: number; end: number; range: string; clash: boolean; lane: number }

const HOUR_W = 56 // width of one hour on the ruler
const LANE_H = 26 // height of one bar
const LANE_GAP = 4
const ROW_PAD = 8
const DAY_COL_W = 62
const RULER_H = 28

/** "3 hrs 30 min", "5 hrs", "45 min". */
export const formatDuration = (minutes: number): string => {
	const h = Math.floor(minutes / 60)
	const m = minutes % 60
	if (h === 0) return `${m} min`
	return `${h} ${h === 1 ? 'hr' : 'hrs'}${m ? ` ${m} min` : ''}`
}

/** "Apollo Hospital, Bangalore" -> "Apollo Hospital" (a bar is narrow). */
const shortName = (name: string) => name.split(',')[0].trim() || name

/** "6 AM", "12 PM" for the ruler. */
const hourLabel = (h: number) => `${h % 12 || 12} ${h % 24 < 12 ? 'AM' : 'PM'}`

/** Every in-clinic block of one weekday across the clinics, earliest first, each with the line it sits on (overlaps get their own). */
const blocksOf = (clinics: GlanceClinic[], day: number): { blocks: Block[]; lanes: number } => {
	const raw = clinics
		.flatMap((c, clinic) =>
			dayRanges(c.week[day]).map((r) => ({
				clinic,
				start: toMinutes(r.start),
				end: toMinutes(r.end),
				range: formatRange(r),
			}))
		)
		.filter((b) => b.end > b.start)
		.sort((a, b) => a.start - b.start || a.end - b.end)
	const laneEnds: number[] = []
	const blocks = raw.map((b) => {
		let lane = laneEnds.findIndex((end) => end <= b.start)
		if (lane === -1) lane = laneEnds.length
		laneEnds[lane] = b.end
		const clash = raw.some((o) => o !== b && o.start < b.end && b.start < o.end)
		return { ...b, clash, lane }
	})
	return { blocks, lanes: Math.max(1, laneEnds.length) }
}

const sum = (blocks: { start: number; end: number }[]) => blocks.reduce((total, b) => total + (b.end - b.start), 0)

export function WeekAtAGlance({ clinics, unsaved = false }: { clinics: GlanceClinic[]; unsaved?: boolean }) {
	const scroller = useRef<ScrollView>(null)
	const tone = (i: number) => TONES[TONE_ORDER[i % TONE_ORDER.length]]
	// only the days with hours are drawn: a day off has no row
	const week = WEEK_ORDER.map((day) => ({ day, ...blocksOf(clinics, day) })).filter((d) => d.blocks.length > 0)
	const all = week.flatMap((d) => d.blocks)
	const legend = clinics
		.map((c, i) => ({ c, i, minutes: sum(all.filter((b) => b.clinic === i)) }))
		.filter((l) => l.minutes > 0)

	// the ruler shows 6 AM to 11 PM, wider when some hours fall outside that
	const firstHour = Math.min(6, Math.floor(Math.min(...all.map((b) => b.start), 360) / 60))
	const lastHour = Math.max(23, Math.ceil(Math.max(...all.map((b) => b.end), 0) / 60))
	const hours = Array.from({ length: lastHour - firstHour + 1 }, (_, i) => firstHour + i)
	const trackW = (lastHour - firstHour) * HOUR_W
	const x = (minutes: number) => ((minutes - firstHour * 60) / 60) * HOUR_W
	const rowH = (lanes: number) => ROW_PAD * 2 + lanes * LANE_H + (lanes - 1) * LANE_GAP

	// open on the earliest hours of the week, not on 6 AM, when nothing starts early
	const opensAt = all.length ? Math.max(0, x(Math.min(...all.map((b) => b.start))) - HOUR_W / 2) : 0

	return (
		<View style={styles.card}>
			<Text style={styles.title} accessibilityRole="header">
				Your week at a glance
			</Text>
			<Text style={styles.subtitle}>In-clinic hours of every clinic. Overlapping hours are outlined in red.</Text>
			{unsaved && (
				<Text style={styles.unsaved}>
					Includes changes you have not saved yet. Save them under Weekly hours.
				</Text>
			)}
			<Text style={styles.total}>
				{formatDuration(sum(all))} a week · {legend.length} {legend.length === 1 ? 'clinic' : 'clinics'}
			</Text>

			{legend.length > 0 && (
				<View style={styles.legend}>
					{legend.map(({ c, i, minutes }) => (
						<View key={c.id} style={[styles.legendItem, { backgroundColor: tone(i).bg }]}>
							<View style={[styles.dot, { backgroundColor: tone(i).ink }]} />
							<Text style={styles.legendText} numberOfLines={1}>
								<Text style={styles.legendName}>{shortName(c.name)}</Text> {formatDuration(minutes)}
							</Text>
						</View>
					))}
				</View>
			)}

			{week.length === 0 && <Text style={styles.empty}>No hours set yet. Add them under Weekly hours.</Text>}

			<View style={styles.grid}>
				<View style={styles.dayCol}>
					<View style={{ height: RULER_H }} />
					{week.map(({ day, blocks, lanes }) => (
						<View key={day} style={[styles.dayCell, { height: rowH(lanes) }]}>
							<Text style={styles.dayName}>{DAY_SHORT[day]}</Text>
							<Text style={styles.dayTotal}>{formatDuration(sum(blocks))}</Text>
						</View>
					))}
				</View>

				<ScrollView
					ref={scroller}
					style={styles.scroller}
					horizontal
					showsHorizontalScrollIndicator
					onContentSizeChange={() => scroller.current?.scrollTo({ x: opensAt, animated: false })}
					accessibilityLabel="Week timeline, scroll sideways for the other hours"
				>
					<View style={{ width: trackW }}>
						<View style={[styles.ruler, { height: RULER_H }]}>
							{hours.slice(0, -1).map((h) => (
								<Text key={h} style={[styles.rulerText, { left: x(h * 60) + 4 }]}>
									{hourLabel(h)}
								</Text>
							))}
						</View>
						{week.map(({ day, blocks, lanes }) => (
							<View key={day} style={[styles.track, { height: rowH(lanes) }]}>
								{hours.slice(1, -1).map((h) => (
									<View key={h} style={[styles.hourLine, { left: x(h * 60) }]} />
								))}
								{blocks.map((b, i) => (
									<View
										key={`${b.clinic}-${b.start}-${i}`}
										style={[
											styles.bar,
											{
												left: x(b.start),
												width: Math.max(8, x(b.end) - x(b.start)),
												top: ROW_PAD + b.lane * (LANE_H + LANE_GAP),
												backgroundColor: tone(b.clinic).bg,
											},
											b.clash && styles.barClash,
										]}
										accessible
										accessibilityLabel={`${DAY_SHORT[day]}, ${clinics[b.clinic].name}, ${b.range}${b.clash ? ', overlaps another block' : ''}`}
									>
										<Text style={[styles.barText, { color: tone(b.clinic).ink }]} numberOfLines={1}>
											<Text style={styles.barName}>{shortName(clinics[b.clinic].name)}</Text>{' '}
											{b.range}
										</Text>
									</View>
								))}
							</View>
						))}
					</View>
				</ScrollView>
			</View>
		</View>
	)
}

const styles = StyleSheet.create({
	card: {
		padding: 16,
		gap: 8,
		borderRadius: 20,
		borderWidth: 1,
		borderColor: APP_COLORS.divider,
		backgroundColor: APP_COLORS.surface,
		...CARD_SHADOW,
	},
	title: { fontSize: 17, lineHeight: 24, fontWeight: '800', color: APP_COLORS.ink },
	subtitle: { fontSize: 13, lineHeight: 18, color: APP_COLORS.inkMuted },
	total: { fontSize: 13, lineHeight: 18, fontWeight: '800', color: APP_COLORS.ink },
	legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
	legendItem: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 6,
		maxWidth: '100%',
		paddingVertical: 5,
		paddingHorizontal: 10,
		borderRadius: 8,
	},
	dot: { width: 8, height: 8, borderRadius: 4 },
	legendText: { flexShrink: 1, fontSize: 12, lineHeight: 16, color: APP_COLORS.inkMuted },
	legendName: { fontWeight: '800', color: APP_COLORS.ink },
	empty: { fontSize: 13, lineHeight: 18, color: APP_COLORS.inkMuted },
	unsaved: { fontSize: 12, lineHeight: 16, fontWeight: '700', color: APP_COLORS.warning },
	scroller: { flex: 1 },
	grid: { flexDirection: 'row', marginTop: 4 },
	dayCol: { width: DAY_COL_W },
	dayCell: {
		justifyContent: 'center',
		borderTopWidth: 1,
		borderTopColor: APP_COLORS.cardBorder,
	},
	dayName: { fontSize: 14, lineHeight: 18, fontWeight: '800', color: APP_COLORS.ink },
	dayTotal: { fontSize: 11, lineHeight: 15, color: APP_COLORS.inkMuted },
	ruler: { borderBottomWidth: 1, borderBottomColor: APP_COLORS.divider },
	rulerText: { position: 'absolute', top: 6, fontSize: 11, lineHeight: 16, color: APP_COLORS.inkMuted },
	track: { borderTopWidth: 1, borderTopColor: APP_COLORS.cardBorder },
	hourLine: { position: 'absolute', top: 0, bottom: 0, width: 1, backgroundColor: APP_COLORS.neutralBg },
	bar: {
		position: 'absolute',
		height: LANE_H,
		justifyContent: 'center',
		paddingHorizontal: 6,
		borderRadius: 6,
		borderWidth: 1.5,
		borderColor: 'transparent',
		overflow: 'hidden',
	},
	barClash: { borderColor: APP_COLORS.danger },
	barText: { fontSize: 11, lineHeight: 15, fontWeight: '700' },
	barName: { fontWeight: '800' },
})
