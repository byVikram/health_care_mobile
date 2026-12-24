// src/features/laboratory/LabSkeletons.tsx
//
// Shimmer placeholders for the lab flow, drawn at the size of the real things so nothing moves when the data arrives
// (they replace the spinners): catalogue rows, the time chips of a slot picker, and an order screen's cards.
import React from 'react'
import { StyleSheet, View } from 'react-native'
import { AppSkeleton } from '../../components/common'
import { APP_COLORS } from '../../config/theme'

const C = APP_COLORS.divider

/** AppCatalogItemRow-shaped rows: icon tile, name, price, a line of points and the Add button. */
export function LabRowsSkeleton({ count = 4, label = 'Loading tests' }: { count?: number; label?: string }) {
	return (
		<View style={styles.rows} accessibilityLabel={label}>
			{Array.from({ length: count }, (_, i) => (
				<View key={i} style={[styles.row, i > 0 && styles.rowRule]}>
					<AppSkeleton shimmer width={44} height={44} borderRadius={12} color={C} />
					<View style={styles.textCol}>
						<AppSkeleton shimmer width="78%" height={18} borderRadius={5} color={C} />
						<AppSkeleton shimmer width="38%" height={14} borderRadius={4} color={C} />
						<AppSkeleton shimmer width="62%" height={12} borderRadius={4} color={C} />
					</View>
					<AppSkeleton shimmer width={64} height={36} borderRadius={10} color={C} />
				</View>
			))}
		</View>
	)
}

/** The wrapped time chips of a slot picker (a part-of-day label, then two rows of chips). */
export function LabSlotsSkeleton() {
	return (
		<View style={styles.slots} accessibilityLabel="Loading times">
			<AppSkeleton shimmer width={90} height={14} borderRadius={4} color={C} />
			<View style={styles.chips}>
				{Array.from({ length: 6 }, (_, i) => (
					<AppSkeleton key={i} shimmer width={96} height={40} borderRadius={10} color={C} />
				))}
			</View>
		</View>
	)
}

/** A whole order screen while it loads: a summary card and two section cards. */
export function LabOrderSkeleton() {
	return (
		<View style={styles.page} accessibilityLabel="Loading order">
			<AppSkeleton shimmer width="100%" height={120} borderRadius={14} color={C} />
			<AppSkeleton shimmer width="100%" height={170} borderRadius={14} color={C} />
			<AppSkeleton shimmer width="100%" height={110} borderRadius={14} color={C} />
		</View>
	)
}

const styles = StyleSheet.create({
	rows: { backgroundColor: '#FFFFFF', paddingHorizontal: 16 },
	row: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 16 },
	rowRule: { borderTopWidth: 1, borderTopColor: APP_COLORS.divider },
	textCol: { flex: 1, minWidth: 0, gap: 6 },
	slots: { gap: 10 },
	chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
	page: { flex: 1, gap: 12, padding: 16, backgroundColor: APP_COLORS.pageBg },
})
