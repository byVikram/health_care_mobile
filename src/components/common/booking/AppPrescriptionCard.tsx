// src/components/common/booking/AppPrescriptionCard.tsx
//
// "Prescription attached": a small paper thumbnail, a green status line, who wrote it and when, and an eye button that opens it.
// Used where an order carries the doctor's prescription from a visit (the medicine cart); the caller decides what the eye opens.

import React from 'react'
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { APP_COLORS } from '../../../config/theme'

export type AppPrescriptionCardProps = {
	/** Green status line. Defaults to "Prescription attached". */
	title?: string
	/** "Dr. Ananya Rao · Prescribed on 8 Dec". */
	subtitle?: string
	/** Opens the prescription. */
	onView: () => void
}

export function AppPrescriptionCard({ title = 'Prescription attached', subtitle, onView }: AppPrescriptionCardProps) {
	return (
		<View style={styles.card}>
			<View style={styles.paper} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
				<View style={styles.paperBar} />
				<Text style={styles.paperRx}>Rx</Text>
				<View style={[styles.paperLine, { width: '70%' }]} />
				<View style={[styles.paperLine, { width: '85%' }]} />
				<View style={[styles.paperLine, { width: '55%' }]} />
			</View>
			<View style={styles.text}>
				<View style={styles.titleRow}>
					<MaterialCommunityIcons name="check" size={15} color={APP_COLORS.success} />
					<Text style={styles.title} numberOfLines={1}>
						{title}
					</Text>
				</View>
				{!!subtitle && (
					<Text style={styles.subtitle} numberOfLines={2}>
						{subtitle}
					</Text>
				)}
			</View>
			<TouchableOpacity
				onPress={onView}
				accessibilityRole="button"
				accessibilityLabel="View prescription"
				style={styles.eye}
				hitSlop={8}
			>
				<MaterialCommunityIcons name="eye-outline" size={22} color={APP_COLORS.primary} />
			</TouchableOpacity>
		</View>
	)
}

const styles = StyleSheet.create({
	card: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 12,
		padding: 12,
		borderRadius: 14,
		borderWidth: 1,
		borderColor: APP_COLORS.divider,
		backgroundColor: APP_COLORS.surface,
	},
	paper: {
		width: 44,
		height: 56,
		borderRadius: 5,
		borderWidth: 1,
		borderColor: APP_COLORS.divider,
		backgroundColor: APP_COLORS.pageBg,
		overflow: 'hidden',
		paddingHorizontal: 5,
		gap: 4,
	},
	paperBar: { height: 7, marginHorizontal: -5, backgroundColor: APP_COLORS.ink },
	paperRx: { fontSize: 11, lineHeight: 12, fontWeight: '800', color: APP_COLORS.primary },
	paperLine: { height: 2, borderRadius: 1, backgroundColor: APP_COLORS.divider },
	text: { flex: 1, minWidth: 0, gap: 2 },
	titleRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
	title: { flexShrink: 1, fontSize: 14, lineHeight: 20, fontWeight: '700', color: APP_COLORS.success },
	subtitle: { fontSize: 13, lineHeight: 18, fontWeight: '600', color: APP_COLORS.ink },
	eye: {
		width: 44,
		height: 44,
		borderRadius: 22,
		alignItems: 'center',
		justifyContent: 'center',
		backgroundColor: APP_COLORS.mint,
	},
})
