// Loading placeholders for the ICU pages, each in the shape of what it stands in for.

import React from 'react'
import { StyleSheet, View, type ViewStyle } from 'react-native'
import { AppSkeleton } from '../../../components/common'
import { APP_COLORS, CARD_SHADOW } from '../../../config/theme'
import { BED_TYPES } from '../icuFormat'

function Block({
	w = '100%',
	h = 14,
	r = 6,
	style,
}: {
	w?: number | string
	h?: number
	r?: number
	style?: ViewStyle
}) {
	return <AppSkeleton width={w} height={h} borderRadius={r} color={APP_COLORS.mint} style={style} />
}

/** A title and a smaller line under it, filling the space beside a tile or a control. */
function Lines({ title = '55%', sub = '75%' }: { title?: string; sub?: string }) {
	return (
		<View style={styles.lines}>
			<Block w={title} h={15} />
			<Block w={sub} h={12} />
		</View>
	)
}

/** The rows of `BedRows`: name and hint on the left, count and level chip on the right. */
export function BedRowsSkeleton() {
	return (
		<View style={styles.list}>
			{BED_TYPES.map((type) => (
				<View key={type} style={styles.bedRow}>
					<Lines title="45%" sub="70%" />
					<View style={styles.right}>
						<Block w={52} h={16} />
						<Block w={68} h={18} r={8} />
					</View>
				</View>
			))}
		</View>
	)
}

/** The partner's Beds tab: the free-now card, then the beds by type. */
export function BedsDashboardSkeleton() {
	return (
		<>
			<View style={[styles.card, styles.raised]}>
				<View style={styles.stats}>
					<View style={styles.lines}>
						<Block w={130} h={11} />
						<Block w={150} h={30} />
					</View>
					<View style={styles.statSide}>
						<Block w={84} h={11} />
						<Block w={56} h={24} />
					</View>
				</View>
				<Block h={52} r={12} />
				<Block h={12} />
				<Block w="60%" h={12} />
			</View>
			<Block w={100} h={16} />
			<BedRowsSkeleton />
		</>
	)
}

/** One card of "Find ICU beds": tile and details, then the footer with the free count and Call. */
export function HospitalCardSkeleton() {
	return (
		<View style={styles.hospital}>
			<View style={styles.hospitalBody}>
				<Block w={48} h={48} r={12} />
				<View style={styles.lines}>
					<Block w="80%" h={17} />
					<Block w={96} h={18} r={8} />
					<Block w="70%" h={13} />
					<Block w="45%" h={12} />
				</View>
			</View>
			<View style={styles.hospitalFooter}>
				<View style={styles.lines}>
					<Block w={120} h={12} />
					<Block w={110} h={16} />
				</View>
				<Block w={86} h={44} r={12} />
			</View>
		</View>
	)
}

/** One hospital for a patient: name, beds by type, then the location card. */
export function HospitalDetailSkeleton() {
	return (
		<>
			<View style={styles.detailCard}>
				<Block w="75%" h={20} />
				<Block w="45%" h={12} />
			</View>
			<View style={styles.titleGroup}>
				<Block w={120} h={16} />
				<Block w={100} h={12} />
			</View>
			<BedRowsSkeleton />
			<Block w={110} h={12} />
			<Block w={80} h={16} />
			<View style={styles.detailCard}>
				<Block h={120} r={12} />
				<Block w="90%" />
				<Block w="55%" />
				<Block h={44} r={12} />
			</View>
		</>
	)
}

/** "Update availability": a row and stepper per bed type, then ventilators and admissions. */
export function AvailabilitySkeleton() {
	const row = (key: string, last: boolean, control: number) => (
		<View key={key} style={[styles.stepRow, !last && styles.divider]}>
			<Lines title="45%" sub="65%" />
			<Block w={control} h={36} r={10} />
		</View>
	)
	return (
		<View style={styles.page}>
			<View style={styles.sheet}>{BED_TYPES.map((type, i) => row(type, i === BED_TYPES.length - 1, 112))}</View>
			<View style={styles.sheet}>{row('ventilators', true, 112)}</View>
			<View style={styles.sheet}>{row('admissions', true, 44)}</View>
		</View>
	)
}

/** A form field: its label and the input. */
function Field() {
	return (
		<View style={styles.field}>
			<Block w={120} h={12} />
			<Block h={48} r={10} />
		</View>
	)
}

/** "Registration & documents": the number and expiry date, then the five documents. */
export function DocumentsSkeleton() {
	return (
		<View style={styles.page}>
			<View style={styles.form}>
				<Field />
				<Field />
			</View>
			<View style={styles.form}>
				{[0, 1, 2, 3, 4].map((i) => (
					<View key={i} style={styles.document}>
						<Block w={40} h={40} r={10} />
						<Lines title="65%" sub="90%" />
						<Block w={72} h={32} r={8} />
					</View>
				))}
			</View>
		</View>
	)
}

/** "Hospital details": the photo, then the basic details, contact and address cards. */
export function HospitalFormSkeleton() {
	const card = (fields: number) => (
		<View style={styles.form}>
			<Block w={140} h={18} />
			{Array.from({ length: fields }, (_, i) => (
				<Field key={i} />
			))}
		</View>
	)
	return (
		<View style={styles.page}>
			<View style={[styles.form, styles.center]}>
				<Block w={88} h={88} r={16} />
				<Block w={220} h={12} />
			</View>
			{card(2)}
			{card(2)}
			{card(5)}
		</View>
	)
}

const styles = StyleSheet.create({
	page: { gap: 8, paddingBottom: 16, overflow: 'hidden' },
	lines: { flex: 1, minWidth: 0, gap: 6 },
	list: { gap: 8 },
	bedRow: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 12,
		padding: 14,
		borderRadius: 14,
		borderWidth: 1,
		borderColor: APP_COLORS.cardBorder,
		backgroundColor: APP_COLORS.surface,
	},
	right: { alignItems: 'flex-end', gap: 4 },
	card: { gap: 12, padding: 16, borderRadius: 16, backgroundColor: APP_COLORS.surface },
	raised: { ...CARD_SHADOW, elevation: 2 },
	stats: { flexDirection: 'row', alignItems: 'flex-end', gap: 16 },
	statSide: { gap: 6 },
	hospital: {
		borderRadius: 16,
		borderWidth: 1,
		borderColor: APP_COLORS.cardBorder,
		backgroundColor: APP_COLORS.surface,
	},
	hospitalBody: { flexDirection: 'row', gap: 12, padding: 14 },
	hospitalFooter: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 12,
		paddingHorizontal: 14,
		paddingVertical: 10,
		borderTopWidth: 1,
		borderTopColor: APP_COLORS.divider,
	},
	detailCard: { gap: 8, padding: 14, borderRadius: 14, backgroundColor: APP_COLORS.surface },
	titleGroup: { gap: 6 },
	sheet: { paddingHorizontal: 16, backgroundColor: APP_COLORS.surface },
	stepRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, paddingVertical: 10 },
	divider: { borderBottomWidth: 1, borderBottomColor: APP_COLORS.divider },
	form: { gap: 12, padding: 16, backgroundColor: APP_COLORS.surface },
	center: { alignItems: 'center' },
	field: { gap: 6 },
	document: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 12,
		padding: 12,
		borderWidth: 1,
		borderColor: APP_COLORS.divider,
		borderRadius: 10,
	},
})
