// src/components/common/booking/AppAddressCheckoutBar.tsx
//
// Pinned footer for "Review & pay": the visit address (pin tile, one line, "Change") above a primary bar
// with the TOTAL on the left and the confirm button on the right. The button is the caller's own AppButton
// (`children`), so its label, loading and disabled behaviour stay with the screen.

import React from 'react'
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { APP_COLORS } from '../../../config/theme'

export type AppAddressCheckoutBarProps = {
	/** One-line address; shows `placeholder` when empty. */
	address?: string
	placeholder?: string
	onChangeAddress: () => void
	/** Formatted total, e.g. "₹248". */
	total: string
	totalLabel?: string
	disabled?: boolean
	/** The confirm AppButton. Its background is made transparent so it sits on the bar. */
	children: React.ReactNode
}

export function AppAddressCheckoutBar({
	address,
	placeholder = 'Add the visit address',
	onChangeAddress,
	total,
	totalLabel = 'TOTAL',
	disabled = false,
	children,
}: AppAddressCheckoutBarProps) {
	const insets = useSafeAreaInsets()
	return (
		<View style={[styles.footer, { paddingBottom: 16 + insets.bottom }]}>
			<View style={styles.addrRow}>
				<View style={styles.tile}>
					<MaterialCommunityIcons name="map-marker-outline" size={22} color={APP_COLORS.primary} />
				</View>
				<Text style={styles.addr} numberOfLines={1}>
					{address || placeholder}
				</Text>
				<TouchableOpacity
					onPress={onChangeAddress}
					hitSlop={8}
					accessibilityRole="button"
					accessibilityLabel="Change visit address"
				>
					<Text style={styles.change}>Change</Text>
				</TouchableOpacity>
			</View>
			<View style={[styles.bar, disabled && styles.barDisabled]}>
				<View style={styles.totalBox} accessible accessibilityLabel={`${totalLabel} ${total}`}>
					<Text style={styles.total}>{total}</Text>
					<Text style={styles.totalLabel}>{totalLabel}</Text>
				</View>
				<View style={styles.btnWrap}>{children}</View>
			</View>
		</View>
	)
}

const styles = StyleSheet.create({
	footer: {
		backgroundColor: APP_COLORS.surface,
		borderTopWidth: 1,
		borderTopColor: APP_COLORS.divider,
		paddingTop: 12,
		paddingHorizontal: 16,
		gap: 12,
	},
	addrRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
	tile: {
		width: 44,
		height: 44,
		borderRadius: 22,
		backgroundColor: APP_COLORS.mint,
		alignItems: 'center',
		justifyContent: 'center',
	},
	addr: { flex: 1, minWidth: 0, fontSize: 15, lineHeight: 20, fontWeight: '700', color: APP_COLORS.ink },
	change: { fontSize: 15, lineHeight: 20, fontWeight: '800', color: APP_COLORS.primary },
	bar: {
		flexDirection: 'row',
		alignItems: 'center',
		backgroundColor: APP_COLORS.primary,
		borderRadius: 16,
		paddingLeft: 16,
		minHeight: 56,
	},
	barDisabled: { opacity: 0.6 },
	totalBox: { justifyContent: 'center' },
	total: { fontSize: 20, lineHeight: 24, fontWeight: '800', color: '#FFFFFF' },
	totalLabel: {
		fontSize: 12,
		lineHeight: 14,
		fontWeight: '700',
		letterSpacing: 0.5,
		color: 'rgba(255,255,255,0.75)',
	},
	btnWrap: { flex: 1, minWidth: 0, alignItems: 'flex-end' },
})

export default AppAddressCheckoutBar
