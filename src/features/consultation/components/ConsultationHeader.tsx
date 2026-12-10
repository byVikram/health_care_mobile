// src/features/consultation/components/ConsultationHeader.tsx
//
// The dark header of the consultation: back, "Consultation" and the visit line, the In session pill, the more button, the patient (photo,
// name, age / sex / id, and a red chip when they have an allergy) and the four numbers (blood group, weight, BMI, visit count) that fold
// away once the page is scrolled. Display only.

import React from 'react'
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { AppPathIcon } from '../../../components/common'
import { APP_COLORS } from '../../../config/theme'

const WARNING = 'M12 3l9.5 17h-19zM12 10v4M12 17h.01'

type Props = {
	/** The status bar's height: the header paints under it. */
	topInset: number
	/** "In-clinic · 5:30 PM" */
	subtitle: string
	live: boolean
	onBack: () => void
	onMore: () => void
	name: string
	avatarUri?: string
	/** "34 yrs · Male · ID KH-4821" */
	meta: string
	allergies: string[]
	stats: { label: string; value: string }[]
	/** The numbers are folded away (the page was scrolled). */
	compact: boolean
}

export function ConsultationHeader({
	topInset,
	subtitle,
	live,
	onBack,
	onMore,
	name,
	avatarUri,
	meta,
	allergies,
	stats,
	compact,
}: Props) {
	return (
		<View style={[styles.header, { paddingTop: topInset + 8 }]}>
			<View pointerEvents="none" style={styles.circle} />
			<View style={styles.topRow}>
				<TouchableOpacity
					onPress={onBack}
					style={styles.backBtn}
					accessibilityRole="button"
					accessibilityLabel="Back"
				>
					<MaterialCommunityIcons name="chevron-left" size={26} color="#FFFFFF" />
				</TouchableOpacity>
				<View style={styles.titleBox}>
					<Text style={styles.title}>Consultation</Text>
					<Text style={styles.subtitle} numberOfLines={1}>
						{subtitle}
					</Text>
				</View>
				{live && (
					<View style={styles.livePill}>
						<View style={styles.liveDot} />
						<Text style={styles.livePillText}>In session</Text>
					</View>
				)}
				<TouchableOpacity
					onPress={onMore}
					style={styles.moreBtn}
					accessibilityRole="button"
					accessibilityLabel="More options"
				>
					<MaterialCommunityIcons name="dots-vertical" size={20} color="#FFFFFF" />
				</TouchableOpacity>
			</View>

			<View style={styles.patientRow}>
				{avatarUri ? (
					<Image source={{ uri: avatarUri }} style={styles.avatar} />
				) : (
					<View style={[styles.avatar, styles.avatarFallback]}>
						<Text style={styles.avatarFallbackText}>{name.slice(0, 2).toUpperCase() || '?'}</Text>
					</View>
				)}
				<View style={styles.patientText}>
					<Text style={styles.patientName} numberOfLines={1}>
						{name}
					</Text>
					<Text style={styles.patientMeta} numberOfLines={1}>
						{meta}
					</Text>
					{allergies.length > 0 && (
						<View style={styles.allergyChip} accessibilityRole="alert">
							<AppPathIcon d={WARNING} size={13} strokeWidth={2.4} color={APP_COLORS.danger} />
							<Text style={styles.allergyText} numberOfLines={1}>
								Allergic to {allergies.join(', ')}
							</Text>
						</View>
					)}
				</View>
			</View>

			{!compact && (
				<View style={styles.statGrid}>
					{stats.map((s) => (
						<View key={s.label} style={styles.statCell}>
							<Text style={styles.statLabel}>{s.label}</Text>
							<Text style={styles.statValue}>{s.value}</Text>
						</View>
					))}
				</View>
			)}
		</View>
	)
}

const styles = StyleSheet.create({
	header: {
		position: 'relative',
		overflow: 'hidden',
		backgroundColor: APP_COLORS.ink,
		paddingHorizontal: 16,
		paddingBottom: 16,
		gap: 12,
		borderBottomLeftRadius: 24,
		borderBottomRightRadius: 24,
	},
	// The design's one flat circle in the corner (not the app's gradient glows).
	circle: {
		position: 'absolute',
		right: -60,
		top: -80,
		width: 220,
		height: 220,
		borderRadius: 110,
		backgroundColor: APP_COLORS.primary,
	},
	topRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
	backBtn: {
		width: 44,
		height: 44,
		marginLeft: -8,
		borderRadius: 12,
		alignItems: 'center',
		justifyContent: 'center',
	},
	titleBox: { flex: 1, minWidth: 0 },
	title: { fontSize: 16, lineHeight: 22, fontWeight: '800', color: '#FFFFFF' },
	subtitle: { fontSize: 12, lineHeight: 16, color: APP_COLORS.mintAccent },
	livePill: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 6,
		height: 28,
		paddingHorizontal: 10,
		borderRadius: 9999,
		backgroundColor: '#FFFFFF1F',
	},
	liveDot: { width: 8, height: 8, borderRadius: 9999, backgroundColor: '#F97A4A' },
	livePillText: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
	moreBtn: {
		width: 44,
		height: 44,
		borderRadius: 12,
		backgroundColor: '#FFFFFF1F',
		alignItems: 'center',
		justifyContent: 'center',
	},

	patientRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
	avatar: {
		width: 56,
		height: 56,
		borderRadius: 14,
		backgroundColor: APP_COLORS.mint,
		borderWidth: 2,
		borderColor: APP_COLORS.mintAccent,
	},
	avatarFallback: { alignItems: 'center', justifyContent: 'center' },
	avatarFallbackText: { color: APP_COLORS.ink, fontWeight: '800', fontSize: 16 },
	patientText: { flex: 1, minWidth: 0, gap: 2 },
	patientName: { fontSize: 20, lineHeight: 26, fontWeight: '800', color: '#FFFFFF' },
	patientMeta: { fontSize: 13, lineHeight: 18, color: APP_COLORS.mint },
	allergyChip: {
		alignSelf: 'flex-start',
		maxWidth: '100%',
		marginTop: 4,
		flexDirection: 'row',
		alignItems: 'center',
		gap: 5,
		paddingHorizontal: 9,
		paddingVertical: 3,
		borderRadius: 9999,
		backgroundColor: APP_COLORS.dangerBg,
	},
	allergyText: { flexShrink: 1, fontSize: 12, lineHeight: 16, fontWeight: '800', color: APP_COLORS.danger },

	statGrid: { flexDirection: 'row', gap: 6 },
	statCell: { flex: 1, padding: 8, borderRadius: 10, backgroundColor: '#FFFFFF14', gap: 2 },
	statLabel: { fontSize: 11, lineHeight: 14, color: APP_COLORS.mintAccent, fontWeight: '700' },
	statValue: { fontSize: 14, lineHeight: 20, fontWeight: '800', color: '#FFFFFF' },
})
