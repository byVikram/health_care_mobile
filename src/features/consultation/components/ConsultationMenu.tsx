// src/features/consultation/components/ConsultationMenu.tsx
//
// The "more" menu of the consultation header, a small card that drops from the top right (as in the design): refer to another doctor
// (only while the visit is still being written) and share the prescription (not built yet: the row keeps its place and says so).
// Display only.

import React from 'react'
import { Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { AppIconTile } from '../../../components/common'
import { APP_COLORS } from '../../../config/theme'

type Props = {
	visible: boolean
	onClose: () => void
	/** The status bar's height: the card sits under the header's top row. */
	topInset: number
	/** The visit is still being written: referring is possible. */
	canRefer: boolean
	hasReferral: boolean
	onRefer: () => void
}

export function ConsultationMenu({ visible, onClose, topInset, canRefer, hasReferral, onRefer }: Props) {
	return (
		<Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
			<Pressable style={styles.scrim} onPress={onClose} accessibilityLabel="Close menu" />
			<View style={[styles.menu, { top: topInset + 56 }]} accessibilityRole="menu">
				{canRefer && (
					<TouchableOpacity
						activeOpacity={0.8}
						style={styles.row}
						accessibilityRole="menuitem"
						onPress={() => {
							onClose()
							onRefer()
						}}
					>
						<AppIconTile icon="account-arrow-right-outline" tone="mint" size={36} radius={10} />
						<View style={styles.text}>
							<Text style={styles.title}>
								{hasReferral ? 'Change referral' : 'Refer to another doctor'}
							</Text>
							<Text style={styles.sub}>Goes out with today’s prescription</Text>
						</View>
					</TouchableOpacity>
				)}
				<View
					style={[styles.row, canRefer && styles.rule]}
					accessibilityRole="menuitem"
					accessibilityState={{ disabled: true }}
				>
					<AppIconTile
						icon="share-variant-outline"
						backgroundColor={APP_COLORS.neutralBg}
						iconColor="#9AAFB2"
						size={36}
						radius={10}
					/>
					<View style={styles.text}>
						<View style={styles.titleRow}>
							<Text style={[styles.title, styles.disabled]}>Share prescription</Text>
							<View style={styles.soon}>
								<Text style={styles.soonText}>Coming soon</Text>
							</View>
						</View>
						<Text style={styles.sub}>WhatsApp, PDF or print</Text>
					</View>
				</View>
			</View>
		</Modal>
	)
}

const styles = StyleSheet.create({
	scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'transparent' },
	menu: {
		position: 'absolute',
		right: 16,
		width: 300,
		borderRadius: 14,
		backgroundColor: '#FFFFFF',
		overflow: 'hidden',
		shadowColor: APP_COLORS.shadow,
		shadowOffset: { width: 0, height: 12 },
		shadowOpacity: 0.2,
		shadowRadius: 16,
		elevation: 8,
	},
	row: {
		minHeight: 56,
		paddingVertical: 8,
		paddingHorizontal: 12,
		flexDirection: 'row',
		alignItems: 'center',
		gap: 12,
		backgroundColor: '#FFFFFF',
	},
	rule: { borderTopWidth: 1, borderTopColor: '#EEF2F3' },
	text: { flex: 1, minWidth: 0 },
	titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
	title: { fontSize: 14, lineHeight: 19, fontWeight: '800', color: APP_COLORS.ink },
	disabled: { color: '#7A8B8E' },
	sub: { fontSize: 12, lineHeight: 16, color: APP_COLORS.inkMuted },
	soon: { paddingHorizontal: 7, paddingVertical: 1, borderRadius: 9999, backgroundColor: APP_COLORS.neutralBg },
	soonText: { fontSize: 11, lineHeight: 16, fontWeight: '800', color: APP_COLORS.inkMuted },
})
