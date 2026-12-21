// src/features/bookings/components/NeedsYourAction.tsx
//
// "NEEDS YOUR ACTION" on the Bookings tab (design "3 · Bookings"): what a doctor prescribed that the patient has not ordered yet. One white
// card per prescribed visit; in it one row per kind of order ("Book 2 lab tests" in the Lab tone, "Order 2 medicines" in the Pharmacy tone)
// with the names under it, a "Pending" chip and a chevron, then a footer: "Prescribed by Dr. X today" and "View Rx".
// A tap on a row hands the visit to the parent, which fetches that booking's prescription, fills the existing cart and opens it
// (prescriptionOrders.ts). Display only.

import React, { useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'
import { AppIconTile, AppPathIcon } from '../../../components/common'
import { APP_COLORS, TONES, type ToneKey } from '../../../config/theme'
import type { PrescriptionAction } from '../../../services/prescriptionActionsService'
import type { BookingsCategoryFilter } from '../../../services/bookingsService'
import { drName, type PendingReferral } from '../../referrals/referralService'

const LAB_ICON = 'M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3M7.5 15h9'
const PHARMACY_ICON = 'M10.5 20.5a4.95 4.95 0 0 1-7-7l6-6a4.95 4.95 0 0 1 7 7zM8.5 8.5l7 7'
const CHEVRON = 'M9 6l6 6-6 6'
const CHEVRON_DOWN = 'M6 9l6 6 6-6'
const CHEVRON_UP = 'M6 15l6-6 6 6'
const REFER_ICON = 'M7 7h11l-3-3M17 17H6l3 3'
const DOCUMENT = 'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M8 13h8M8 17h5'

export type NeedsActionKind = 'lab' | 'medicine'

/** Newest visits shown before "View all": the section is a nudge, it must not push the bookings off the screen. */
export const COLLAPSED_VISITS = 3

type Row = { key: string; kind: NeedsActionKind; title: string; items: string; tone: ToneKey; icon: string }

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** The rows a visit shows for the selected category tile: lab rows under All / Doctor / Lab, medicine rows under All / Doctor / Pharmacy. */
export const rowsOf = (action: PrescriptionAction, category: BookingsCategoryFilter): Row[] => {
	const rows: Row[] = []
	const showLab = category === 'all' || category === 'doctor' || category === 'lab'
	const showMedicines = category === 'all' || category === 'doctor' || category === 'pharmacy'
	if (showLab && action.lab.items.length > 0) {
		rows.push({
			key: `${action.appointment_id}:lab`,
			kind: 'lab',
			title: `Book ${plural(action.lab.items.length, 'lab test', 'lab tests')}`,
			items: action.lab.items.map((i) => i.item_name).join(' · '),
			tone: 'lilac',
			icon: LAB_ICON,
		})
	}
	if (showMedicines && action.medicines.items.length > 0) {
		rows.push({
			key: `${action.appointment_id}:medicine`,
			kind: 'medicine',
			title: `Order ${plural(action.medicines.items.length, 'medicine', 'medicines')}`,
			items: action.medicines.items.map((m) => m.medicine_name).join(' · '),
			tone: 'sand',
			icon: PHARMACY_ICON,
		})
	}
	return rows
}

const doctorTitle = (name: string | null) => {
	const trimmed = (name ?? '').trim()
	if (!trimmed) return 'your doctor'
	return /^dr\.?\s/i.test(trimmed) ? trimmed : `Dr. ${trimmed}`
}

type Props = {
	actions: PrescriptionAction[]
	category: BookingsCategoryFilter
	/** `appointmentId:kind` of the row whose order is being prepared (its chevron becomes a spinner, every row is disabled). */
	busyKey: string | null
	onOrder: (action: PrescriptionAction, kind: NeedsActionKind) => void
	onViewRx: (action: PrescriptionAction) => void
	/** Open referrals (a doctor sent the patient or a family member to another doctor): a tap opens booking with that doctor. */
	referrals?: PendingReferral[]
	onOpenReferral?: (referral: PendingReferral) => void
}

export function NeedsYourAction({
	actions,
	category,
	busyKey,
	onOrder,
	onViewRx,
	referrals = [],
	onOpenReferral,
}: Props) {
	const [expanded, setExpanded] = useState(false)
	const visible = actions
		.map((action) => ({ action, rows: rowsOf(action, category) }))
		.filter((v) => v.rows.length > 0)
	const shownReferrals = category === 'all' || category === 'doctor' ? referrals : []
	if (visible.length === 0 && shownReferrals.length === 0) return null
	const shown = expanded ? visible : visible.slice(0, COLLAPSED_VISITS)

	return (
		<View style={styles.section}>
			<Text style={styles.title} accessibilityRole="header">
				NEEDS YOUR ACTION
			</Text>
			{shownReferrals.map((r) => (
				<View key={r.id} style={styles.card}>
					<Pressable
						style={({ pressed }) => [styles.row, pressed && styles.pressed]}
						onPress={() => onOpenReferral?.(r)}
						disabled={!!busyKey}
						accessibilityRole="button"
						accessibilityLabel={`Book ${drName(r.referred_doctor.name)}. Referred by ${drName(r.referring_doctor.name)}${
							r.patient.is_family_member ? ` for ${r.patient.name}` : ''
						}`}
					>
						<AppIconTile size={40} radius={12} tone="mint">
							<AppPathIcon d={REFER_ICON} size={20} strokeWidth={2} color={TONES.mint.ink} />
						</AppIconTile>
						<View style={styles.rowText}>
							<Text style={styles.rowTitle} numberOfLines={1}>
								{`Book ${drName(r.referred_doctor.name)}`}
							</Text>
							<Text style={styles.rowItems} numberOfLines={1}>
								{`Referred by ${drName(r.referring_doctor.name)}${
									r.patient.is_family_member ? ` · for ${r.patient.name}` : ''
								}`}
							</Text>
						</View>
						<View style={styles.chip}>
							<Text style={styles.chipText}>Referral</Text>
						</View>
						<AppPathIcon d={CHEVRON} size={18} strokeWidth={2.2} color={APP_COLORS.inkMuted} />
					</Pressable>
				</View>
			))}
			{shown.map(({ action, rows }) => (
				<View key={action.appointment_id} style={styles.card}>
					{rows.map((row, index) => {
						const tone = TONES[row.tone]
						const busy = busyKey === row.key
						return (
							<Pressable
								key={row.key}
								style={({ pressed }) => [
									styles.row,
									index > 0 && styles.rowRule,
									pressed && styles.pressed,
								]}
								onPress={() => onOrder(action, row.kind)}
								disabled={!!busyKey}
								accessibilityRole="button"
								accessibilityLabel={`${row.title}. Pending. ${row.items}`}
							>
								<AppIconTile size={40} radius={12} tone={row.tone}>
									<AppPathIcon d={row.icon} size={20} strokeWidth={2} color={tone.ink} />
								</AppIconTile>
								<View style={styles.rowText}>
									<Text style={styles.rowTitle} numberOfLines={1}>
										{row.title}
									</Text>
									<Text style={styles.rowItems} numberOfLines={1}>
										{row.items}
									</Text>
								</View>
								<View style={styles.chip}>
									<Text style={styles.chipText}>Pending</Text>
								</View>
								{busy ? (
									<ActivityIndicator size="small" color={APP_COLORS.primary} />
								) : (
									<AppPathIcon d={CHEVRON} size={18} strokeWidth={2.2} color={APP_COLORS.inkMuted} />
								)}
							</Pressable>
						)
					})}
					<Pressable
						style={styles.footer}
						onPress={() => onViewRx(action)}
						disabled={!!busyKey}
						accessibilityRole="button"
						accessibilityLabel="View prescription"
					>
						<AppPathIcon d={DOCUMENT} size={14} strokeWidth={2.2} color={APP_COLORS.primary} />
						<Text style={styles.footerText} numberOfLines={1}>
							{`Prescribed by ${doctorTitle(action.doctor_name)} ${action.prescribed_label}`}
							{action.patient ? ` · for ${action.patient.name}` : ''}
						</Text>
						<Text style={styles.viewRx}>View Rx</Text>
					</Pressable>
				</View>
			))}
			{visible.length > COLLAPSED_VISITS && (
				<Pressable
					style={styles.toggle}
					onPress={() => setExpanded((v) => !v)}
					accessibilityRole="button"
					accessibilityLabel={
						expanded ? 'Show fewer prescriptions' : `View all ${visible.length} prescriptions`
					}
				>
					<Text style={styles.toggleText}>
						{expanded ? 'Show less' : `View ${visible.length - COLLAPSED_VISITS} more`}
					</Text>
					<AppPathIcon
						d={expanded ? CHEVRON_UP : CHEVRON_DOWN}
						size={16}
						strokeWidth={2.4}
						color={APP_COLORS.primary}
					/>
				</Pressable>
			)}
		</View>
	)
}

const styles = StyleSheet.create({
	section: { marginTop: 18, gap: 10 },
	title: {
		paddingHorizontal: 16,
		fontSize: 13,
		lineHeight: 18,
		fontWeight: '800',
		letterSpacing: 0.65,
		color: APP_COLORS.inkMuted,
	},
	card: {
		marginHorizontal: 16,
		borderRadius: 12,
		backgroundColor: APP_COLORS.surface,
		borderWidth: 1,
		borderColor: APP_COLORS.divider,
		overflow: 'hidden',
	},
	row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
	rowRule: { borderTopWidth: 1, borderTopColor: APP_COLORS.cardBorder },
	pressed: { backgroundColor: APP_COLORS.pageBg },
	rowText: { flex: 1, minWidth: 0 },
	rowTitle: { fontSize: 15, lineHeight: 20, fontWeight: '800', color: APP_COLORS.ink },
	rowItems: { fontSize: 12, lineHeight: 16, color: APP_COLORS.inkMuted },
	chip: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, backgroundColor: APP_COLORS.warningBg },
	chipText: { fontSize: 11, lineHeight: 16, fontWeight: '700', color: APP_COLORS.warning },
	footer: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 8,
		paddingVertical: 10,
		paddingHorizontal: 14,
		borderTopWidth: 1,
		borderTopColor: APP_COLORS.cardBorder,
		backgroundColor: APP_COLORS.pageBg,
	},
	footerText: { flex: 1, fontSize: 12, lineHeight: 16, color: APP_COLORS.inkMuted },
	// Same card shape as the visits above, so it reads as the last row of the list, not a stray link.
	toggle: {
		marginHorizontal: 16,
		minHeight: 44,
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'center',
		gap: 6,
		borderRadius: 12,
		borderWidth: 1,
		borderColor: APP_COLORS.divider,
		backgroundColor: APP_COLORS.surface,
	},
	toggleText: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: APP_COLORS.primary },
	viewRx: { fontSize: 12, lineHeight: 16, fontWeight: '700', color: APP_COLORS.primary },
})
