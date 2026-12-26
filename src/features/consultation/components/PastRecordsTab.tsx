// src/features/consultation/components/PastRecordsTab.tsx
//
// "Past records" of the consultation: three folded sections, one open at a time. Prescriptions (the patient's earlier visits with the
// doctor's notes and the prescription), Laboratory (the HbA1c trend and every lab / patient file) and Vitals (the readings
// taken on earlier days, one row per day). Everything is the patient's real record, passed in by the page, except the vitals history,
// which this tab asks for once when it opens.

import React, { useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import Toast from 'react-native-toast-message'
import { AppIconTile, AppSkeleton, AppSoftCard, ConsultationNotesImage } from '../../../components/common'
import { APP_COLORS } from '../../../config/theme'
import { buildS3Url } from '../../../utils/s3Utils'
import { openWebUrl } from '../../../utils/safeLinking'
import { MON_SHORT, clinicDateIso, clinicTimeHm, formatTime12h } from '../../doctor/scheduleUtils'
import type { TreatmentRecord } from '../ConsultationService'
import { getVitalsHistory, type VitalRecord } from '../VitalsService'
import { RATING_TONES, parseRecordedAt, ratingOf, type VitalRating } from '../vitalsEntry'

export type PastReport = {
	id: string
	kind: 'lab' | 'ancillary'
	name: string
	meta: string
	statusLabel: string
	statusTone: { bg: string; fg: string }
}

type Props = {
	patientId: string
	loading: boolean
	treatments: TreatmentRecord[]
	reports: PastReport[]
	hba1c: { date: string; value: number }[]
	/** "12 Jun 2026" for a date from the server. */
	formatDate: (iso?: string | null) => string
	onReportPress: (id: string) => void
	onNotesExpired: () => void
	/** Opens the bundled DICOM sample full screen. */
	onOpenSample: () => void
	/** The sample is being read. */
	opening: boolean
}

type Section = 'rx' | 'lab' | 'vitals' | ''

const VITAL_TYPES = ['blood_pressure', 'glucose_level', 'pulse', 'spo2', 'temperature'] as const
const HISTORY_DAYS = 365

type DayChip = { key: string; label: string; rating: VitalRating }
type DayRow = { day: string; at: Date; chips: DayChip[] }

const num = (v: unknown): string => (v === undefined || v === null || v === '' ? '' : String(v))

/** One reading as the chip of its day: BP 128/84, Sugar 186, Pulse 78, SpO₂ 98%, Temp 98.6°F. */
function chipOf(record: VitalRecord): DayChip | null {
	const v = record.value as Record<string, unknown>
	const rating = ratingOf(record)
	switch (record.vital_type) {
		case 'blood_pressure':
			return v.systolic && v.diastolic
				? { key: `bp-${record.id}`, label: `BP ${num(v.systolic)}/${num(v.diastolic)}`, rating }
				: null
		case 'glucose_level': {
			const sugar = num(v.random ?? v.fasting)
			return sugar ? { key: `sg-${record.id}`, label: `Sugar ${sugar}`, rating } : null
		}
		case 'pulse': {
			const pulse = num(v.pulse_rate ?? v.pulse ?? v.value)
			return pulse ? { key: `pl-${record.id}`, label: `Pulse ${pulse}`, rating } : null
		}
		case 'spo2': {
			const spo2 = num(v.spo2 ?? v.value)
			return spo2 ? { key: `o2-${record.id}`, label: `SpO₂ ${spo2}%`, rating } : null
		}
		case 'temperature': {
			const temp = num(v.temperature)
			return temp ? { key: `tp-${record.id}`, label: `Temp ${temp}°F`, rating } : null
		}
		default:
			return null
	}
}

/** The readings grouped by the clinic's day, newest day first. */
function groupByDay(records: VitalRecord[]): DayRow[] {
	const days = new Map<string, DayRow>()
	records.forEach((record) => {
		const at = parseRecordedAt(record.recorded_at)
		const chip = chipOf(record)
		if (!at || !chip) return
		const day = clinicDateIso(at)
		const row = days.get(day) ?? { day, at, chips: [] }
		if (at > row.at) row.at = at
		row.chips.push(chip)
		days.set(day, row)
	})
	return [...days.values()].sort((a, b) => b.at.getTime() - a.at.getTime())
}

const dayLabel = (row: DayRow, formatDate: Props['formatDate']): string =>
	`${formatDate(row.day)}, ${formatTime12h(clinicTimeHm(row.at))}`

/** A folded section's bar: the title and a line about what is inside, and a chevron (no icon: the design has none). */
function AccordionHeader({
	title,
	sub,
	open,
	onPress,
}: {
	title: string
	sub: string
	open: boolean
	onPress: () => void
}) {
	return (
		<TouchableOpacity
			activeOpacity={0.8}
			onPress={onPress}
			accessibilityRole="button"
			accessibilityState={{ expanded: open }}
			style={styles.header}
		>
			<View style={styles.headerText}>
				<Text style={styles.title}>{title}</Text>
				<Text style={styles.muted} numberOfLines={1}>
					{sub}
				</Text>
			</View>
			<MaterialCommunityIcons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={APP_COLORS.inkMuted} />
		</TouchableOpacity>
	)
}

/** "Sep 25": the month under a bar of the HbA1c trend. */
function shortMonth(iso: string): string {
	const d = new Date(iso)
	return Number.isNaN(d.getTime()) ? iso : `${MON_SHORT[d.getMonth()]} ${String(d.getFullYear()).slice(-2)}`
}

function Empty({ label }: { label: string }) {
	return <Text style={styles.empty}>{label}</Text>
}

export function PastRecordsTab({
	patientId,
	loading,
	treatments,
	reports,
	hba1c,
	formatDate,
	onReportPress,
	onNotesExpired,
	onOpenSample,
	opening,
}: Props) {
	const [open, setOpen] = useState<Section>('rx')
	// The visits whose prescription page is shown (it opens when "View prescription" is pressed).
	const [shownRx, setShownRx] = useState<(typeof treatments)[number]['id'][]>([])
	const [history, setHistory] = useState<VitalRecord[]>([])
	const [historyLoad, setHistoryLoad] = useState<'loading' | 'ready' | 'error'>('loading')

	// The vitals of earlier days: once, when the tab opens.
	useEffect(() => {
		if (!patientId) return
		let active = true
		const load = async () => {
			try {
				const groups = await Promise.all(
					VITAL_TYPES.map((vital_type) => getVitalsHistory(patientId, { vital_type, days: HISTORY_DAYS }))
				)
				if (!active) return
				setHistory(groups.flat())
				setHistoryLoad('ready')
			} catch (err) {
				console.error('[PastRecordsTab] failed to fetch vitals history:', err)
				if (active) setHistoryLoad('error')
			}
		}
		void load()
		return () => {
			active = false
		}
	}, [patientId])

	const days = useMemo(() => groupByDay(history), [history])
	const toggle = (section: Exclude<Section, ''>) => setOpen((current) => (current === section ? '' : section))

	const lastVisit = treatments[0]
	const rxSub = treatments.length
		? `${treatments.length} ${treatments.length === 1 ? 'visit' : 'visits'}${
				lastVisit ? ` · last on ${formatDate((lastVisit as any).appointment_date || lastVisit.created_at)}` : ''
			}`
		: 'No past visits yet'
	const labSub = reports.length
		? `${reports.length} ${reports.length === 1 ? 'report' : 'reports'}`
		: 'No reports yet'
	const vitalsSub =
		historyLoad === 'loading'
			? 'Loading…'
			: days.length
				? `${days.length} ${days.length === 1 ? 'check' : 'checks'} · last on ${formatDate(days[0].day)}`
				: 'No readings yet'

	const openFile = (key?: string | null) =>
		openWebUrl(buildS3Url(key)).catch(() => Toast.show({ type: 'error', text1: 'Could not open this file' }))

	// The latest HbA1c and how far it moved since the one before.
	const latest = hba1c[hba1c.length - 1] ?? { date: '', value: 0 }
	const previous = hba1c[hba1c.length - 2]
	const change = previous ? latest.value - previous.value : 0
	const delta =
		previous && Math.abs(change) >= 0.05
			? `${change > 0 ? '▲' : '▼'} ${Math.abs(change).toFixed(1)} since ${shortMonth(previous.date).split(' ')[0]}`
			: ''
	const latestTone = latest.value >= 7 ? '#8A5300' : APP_COLORS.success

	return (
		<View style={styles.wrap}>
			{/* ── Prescriptions ── */}
			<AccordionHeader title="Prescriptions" sub={rxSub} open={open === 'rx'} onPress={() => toggle('rx')} />
			{open === 'rx' && (
				<AppSoftCard radius={14} padding={14} style={styles.sectionTight}>
					<Text style={[styles.title, styles.titleGap]}>Prescription history</Text>
					{loading ? (
						<AppSkeleton width="100%" height={120} borderRadius={12} />
					) : treatments.length === 0 ? (
						<Empty label="No past visits yet" />
					) : (
						treatments.map((h, i) => {
							const last = i === treatments.length - 1
							return (
								<View key={h.id} style={styles.visit}>
									<View style={styles.rail}>
										<View style={styles.dotRing} />
										<View style={styles.railDot} />
										<View style={[styles.railLine, last && styles.railLineEnd]} />
									</View>
									<View style={styles.visitText}>
										<Text style={styles.visitDate}>
											{formatDate((h as any).appointment_date || h.created_at)}
										</Text>
										<Text style={styles.visitTitle}>{h.hospital_name || 'Consultation'}</Text>
										{!!h.doctor_name && (
											<Text style={styles.visitBy}>
												{/* The name may already start with "Dr." */}
												{/^dr\.?\s/i.test(h.doctor_name)
													? h.doctor_name
													: `Dr. ${h.doctor_name}`}
											</Text>
										)}
										{/* Only the link until it is pressed: the page then opens below it (or the file, when there is no page image). */}
										{(!!h.notes_image_url || !!h.prescription_s3_key) && (
											<TouchableOpacity
												onPress={() =>
													h.notes_image_url
														? setShownRx((ids) =>
																ids.includes(h.id)
																	? ids.filter((x) => x !== h.id)
																	: [...ids, h.id]
															)
														: openFile(h.prescription_s3_key)
												}
												accessibilityRole="link"
												accessibilityState={{ expanded: shownRx.includes(h.id) }}
												style={styles.linkWrap}
											>
												<Text style={styles.link}>
													{shownRx.includes(h.id) ? 'Hide prescription' : 'View prescription'}
												</Text>
											</TouchableOpacity>
										)}
										{!!h.notes_image_url && shownRx.includes(h.id) && (
											<ConsultationNotesImage
												uri={h.notes_image_url}
												onExpired={onNotesExpired}
											/>
										)}
									</View>
								</View>
							)
						})
					)}
				</AppSoftCard>
			)}

			{/* ── Laboratory ── */}
			<AccordionHeader title="Laboratory" sub={labSub} open={open === 'lab'} onPress={() => toggle('lab')} />
			{open === 'lab' && (
				<View style={styles.stack}>
					{hba1c.length >= 2 && (
						<AppSoftCard radius={14} padding={14} style={styles.section}>
							<View style={styles.trendHead}>
								<View>
									<Text style={styles.title}>HbA1c trend</Text>
									<Text style={styles.muted}>Target below 7.0%</Text>
								</View>
								<View style={styles.trendLatest}>
									<Text style={[styles.trendValue, { color: latestTone }]}>
										{latest.value.toFixed(1)}%
									</Text>
									{!!delta && <Text style={[styles.trendDelta, { color: latestTone }]}>{delta}</Text>}
								</View>
							</View>
							<View style={styles.bars}>
								<View style={styles.target} />
								{hba1c.map((p, i) => {
									const high = p.value >= 7
									const isLatest = i === hba1c.length - 1
									return (
										<View key={`${p.date}-${i}`} style={styles.barCol}>
											<Text
												style={[
													styles.barValue,
													{ color: isLatest && high ? '#8A5300' : APP_COLORS.inkMuted },
												]}
											>
												{p.value.toFixed(1)}
											</Text>
											<View
												style={[
													styles.bar,
													{
														height: Math.max(6, Math.round((p.value - 5) * 26)),
														backgroundColor: high
															? isLatest
																? '#C98A1B'
																: '#F3E2BE'
															: APP_COLORS.mintAccent,
													},
												]}
											/>
										</View>
									)
								})}
							</View>
							<View style={styles.months}>
								{hba1c.map((p, i) => (
									<Text key={`${p.date}-${i}`} style={styles.barMonth} numberOfLines={1}>
										{shortMonth(p.date)}
									</Text>
								))}
							</View>
						</AppSoftCard>
					)}

					<AppSoftCard radius={14} padding={14} style={styles.sectionTight}>
						<View style={[styles.baseline, styles.titleGap]}>
							<Text style={styles.title}>Lab reports</Text>
							<Text style={styles.count}>
								{reports.length} {reports.length === 1 ? 'file' : 'files'}
							</Text>
						</View>
						{loading ? (
							<AppSkeleton width="100%" height={100} borderRadius={12} />
						) : reports.length === 0 ? (
							<Empty label="No reports yet" />
						) : (
							reports.map((r, i) => (
								<TouchableOpacity
									key={r.id}
									onPress={() => onReportPress(r.id)}
									style={[styles.report, i < reports.length - 1 && styles.reportRule]}
									accessibilityRole="button"
								>
									<AppIconTile
										icon={r.kind === 'lab' ? 'flask-outline' : 'file-document-outline'}
										backgroundColor={
											r.kind === 'ancillary' ? APP_COLORS.neutralBg : APP_COLORS.mint
										}
										iconColor={r.kind === 'ancillary' ? APP_COLORS.inkMuted : APP_COLORS.primary}
										size={40}
										radius={10}
									/>
									<View style={styles.reportText}>
										<Text style={styles.reportName} numberOfLines={1}>
											{r.name}
										</Text>
										<Text style={styles.muted} numberOfLines={1}>
											{r.meta}
										</Text>
									</View>
									<View style={[styles.status, { backgroundColor: r.statusTone.bg }]}>
										<Text style={[styles.statusText, { color: r.statusTone.fg }]} numberOfLines={1}>
											{r.statusLabel}
										</Text>
									</View>
								</TouchableOpacity>
							))
						)}
						<TouchableOpacity
							style={[styles.report, !loading && reports.length > 0 && styles.reportRuleAbove]}
							onPress={onOpenSample}
							disabled={opening}
							accessibilityRole="button"
						>
							<AppIconTile icon="image-outline" backgroundColor={APP_COLORS.neutralBg} />
							<View style={styles.reportText}>
								<Text style={styles.reportName}>Sample DICOM image</Text>
								<Text style={styles.muted}>Viewer demo, not a patient record</Text>
							</View>
							{opening && <ActivityIndicator color={APP_COLORS.primary} />}
						</TouchableOpacity>
					</AppSoftCard>
				</View>
			)}

			{/* ── Vitals ── */}
			<AccordionHeader title="Vitals" sub={vitalsSub} open={open === 'vitals'} onPress={() => toggle('vitals')} />
			{open === 'vitals' && (
				<AppSoftCard radius={14} padding={14} style={styles.sectionTight}>
					<View style={styles.baseline}>
						<Text style={styles.title}>Vitals history</Text>
						{days.length > 0 && <Text style={styles.countSmall}>{days.length} checks</Text>}
					</View>
					{historyLoad === 'loading' ? (
						<AppSkeleton width="100%" height={100} borderRadius={12} />
					) : historyLoad === 'error' ? (
						<Empty label="Couldn’t load the vitals history" />
					) : days.length === 0 ? (
						<Empty label="No readings recorded yet" />
					) : (
						days.map((d, i) => (
							<View key={d.day} style={[styles.dayRow, i > 0 && styles.dayRule]}>
								<Text style={styles.dayLabel}>{dayLabel(d, formatDate)}</Text>
								<View style={styles.dayChips}>
									{d.chips.map((c) => {
										const tone = RATING_TONES[c.rating]
										return (
											<View
												key={c.key}
												style={[styles.dayChip, { backgroundColor: tone.chipBg }]}
											>
												<View style={[styles.dayDot, { backgroundColor: tone.dot }]} />
												<Text style={[styles.dayChipText, { color: tone.chipInk }]}>
													{c.label}
												</Text>
											</View>
										)
									})}
								</View>
							</View>
						))
					)}
				</AppSoftCard>
			)}
		</View>
	)
}

const styles = StyleSheet.create({
	wrap: { gap: 14 },
	stack: { gap: 14 },
	section: { gap: 12 },
	sectionTight: { gap: 4 },
	header: {
		padding: 14,
		borderRadius: 14,
		backgroundColor: APP_COLORS.surface,
		borderWidth: 1,
		borderColor: APP_COLORS.divider,
		flexDirection: 'row',
		alignItems: 'center',
		gap: 12,
	},
	headerText: { flex: 1, minWidth: 0 },
	title: { fontSize: 15, lineHeight: 20, fontWeight: '800', color: APP_COLORS.ink },
	titleGap: { marginBottom: 4 },
	muted: { fontSize: 12, lineHeight: 16, color: APP_COLORS.inkMuted },
	count: { fontSize: 12, lineHeight: 16, fontWeight: '700', color: APP_COLORS.inkMuted },
	countSmall: { fontSize: 11, lineHeight: 14, fontWeight: '700', color: APP_COLORS.inkMuted },
	empty: { paddingVertical: 12, fontSize: 13, lineHeight: 18, textAlign: 'center', color: APP_COLORS.inkMuted },
	baseline: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
	link: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: APP_COLORS.primary },
	linkWrap: { alignSelf: 'flex-start' },

	visit: { flexDirection: 'row', gap: 12 },
	rail: { alignItems: 'center', width: 12 },
	// The dot with a ring round it: a white gap of 3px, then a 1px ring, drawn behind the dot (a box-shadow spread has no RN equivalent).
	dotRing: {
		position: 'absolute',
		top: 0,
		width: 20,
		height: 20,
		borderRadius: 10,
		borderWidth: 1,
		borderColor: APP_COLORS.primary,
		backgroundColor: '#FFFFFF',
	},
	railDot: { width: 12, height: 12, marginTop: 4, borderRadius: 9999, backgroundColor: APP_COLORS.primary },
	railLine: { flexGrow: 1, width: 2, marginTop: 8, marginBottom: 4, backgroundColor: APP_COLORS.divider },
	railLineEnd: { backgroundColor: 'transparent' },
	visitText: { flex: 1, minWidth: 0, paddingBottom: 18, gap: 4 },
	visitDate: { fontSize: 12, lineHeight: 16, fontWeight: '700', color: APP_COLORS.inkMuted },
	visitTitle: { fontSize: 14, lineHeight: 20, fontWeight: '800', color: APP_COLORS.ink },
	visitBy: { fontSize: 12, lineHeight: 16, fontWeight: '600', color: APP_COLORS.ink },

	trendHead: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
	trendLatest: { alignItems: 'flex-end' },
	trendValue: { fontSize: 20, lineHeight: 26, fontWeight: '800' },
	trendDelta: { fontSize: 12, lineHeight: 16, fontWeight: '700' },
	bars: { flexDirection: 'row', gap: 12, alignItems: 'flex-end', height: 120, paddingTop: 8 },
	// The 7.0% line: a bar of 7.0 is (7 - 5) * 26 = 52px high.
	target: {
		position: 'absolute',
		left: 0,
		right: 0,
		bottom: 52,
		borderTopWidth: 1.5,
		borderStyle: 'dashed',
		borderColor: APP_COLORS.success,
	},
	barCol: { flex: 1, alignItems: 'center', gap: 4 },
	barValue: { fontSize: 11, lineHeight: 14, fontWeight: '800' },
	bar: {
		width: '100%',
		borderTopLeftRadius: 6,
		borderTopRightRadius: 6,
		borderBottomLeftRadius: 2,
		borderBottomRightRadius: 2,
	},
	months: { flexDirection: 'row', gap: 12, marginTop: -6 },
	barMonth: {
		flex: 1,
		fontSize: 11,
		lineHeight: 14,
		fontWeight: '600',
		textAlign: 'center',
		color: APP_COLORS.inkMuted,
	},

	report: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
	reportRule: { borderBottomWidth: 1, borderBottomColor: APP_COLORS.divider },
	reportRuleAbove: { borderTopWidth: 1, borderTopColor: APP_COLORS.divider },
	reportText: { flex: 1, minWidth: 0 },
	reportName: { fontSize: 14, lineHeight: 20, fontWeight: '800', color: APP_COLORS.ink },
	status: { paddingHorizontal: 8, paddingVertical: 1, borderRadius: 6, maxWidth: 110 },
	statusText: { fontSize: 11, lineHeight: 16, fontWeight: '700' },

	dayRow: { paddingVertical: 10, gap: 6 },
	dayRule: { borderTopWidth: 1, borderTopColor: '#EEF2F3' },
	dayLabel: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: APP_COLORS.ink },
	dayChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
	dayChip: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 5,
		paddingHorizontal: 8,
		paddingVertical: 2,
		borderRadius: 9999,
	},
	dayDot: { width: 6, height: 6, borderRadius: 9999 },
	dayChipText: { fontSize: 12, lineHeight: 18, fontWeight: '700' },
})
