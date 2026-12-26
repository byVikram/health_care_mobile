// src/features/consultation/components/VisitOverview.tsx
//
// The top of "Today's consultation": why the patient came ("Reason for visit", with how long and how bad), and a folded
// "Conditions & medicines" card that opens to the conditions, the medicines they take now, family history and lifestyle.
// Display only: everything comes in as props from the patient's profile and the booking.

import React, { useState } from 'react'
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { AppIconTile, AppSoftCard } from '../../../components/common'
import { APP_COLORS } from '../../../config/theme'

type Props = {
	reasonText: string
	/** "2 weeks", "Moderate": small chips beside the title. */
	reasonTags: string[]
	conditions: string[]
	medicines: string[]
	familyHistory: string
	lifestyle: string
}

export function VisitOverview({ reasonText, reasonTags, conditions, medicines, familyHistory, lifestyle }: Props) {
	const [open, setOpen] = useState(false)
	const hasSummary = conditions.length > 0 || medicines.length > 0 || !!familyHistory || !!lifestyle
	const sub = [
		conditions.slice(0, 2).join(' · '),
		medicines.length ? `${medicines.length} ${medicines.length === 1 ? 'medicine' : 'medicines'}` : '',
	]
		.filter(Boolean)
		.join(' · ')

	return (
		<>
			{!!reasonText && (
				<AppSoftCard radius={14} style={styles.reason} accessibilityLabel="Reason for visit">
					<View style={styles.rowBetween}>
						<Text style={styles.cardTitle}>Reason for visit</Text>
						<View style={styles.tags}>
							{reasonTags.map((tag) => (
								<View key={tag} style={styles.tag}>
									<Text style={styles.tagText}>{tag}</Text>
								</View>
							))}
						</View>
					</View>
					<Text style={styles.reasonText}>&ldquo;{reasonText}&rdquo;</Text>
				</AppSoftCard>
			)}

			{hasSummary && (
				<>
					<TouchableOpacity
						activeOpacity={0.8}
						onPress={() => setOpen((v) => !v)}
						accessibilityRole="button"
						accessibilityState={{ expanded: open }}
						style={styles.toggle}
					>
						<AppIconTile icon="heart-outline" tone="mint" size={40} radius={12} />
						<View style={styles.toggleText}>
							<Text style={styles.cardTitle}>Conditions &amp; medicines</Text>
							{!!sub && (
								<Text style={styles.muted} numberOfLines={1}>
									{sub}
								</Text>
							)}
						</View>
						<MaterialCommunityIcons
							name={open ? 'chevron-up' : 'chevron-down'}
							size={20}
							color={APP_COLORS.inkMuted}
						/>
					</TouchableOpacity>

					{open && (
						<AppSoftCard
							radius={14}
							padding={14}
							style={styles.summary}
							accessibilityLabel="Medical summary"
						>
							{conditions.length > 0 && (
								<View style={styles.block}>
									<Text style={styles.cardTitle}>Conditions</Text>
									{conditions.map((c, i) => (
										<View key={`${c}-${i}`} style={styles.conditionRow}>
											<View style={styles.dot} />
											<Text style={styles.conditionText}>{c}</Text>
										</View>
									))}
								</View>
							)}
							{medicines.length > 0 && (
								<>
									{conditions.length > 0 && <View style={styles.hr} />}
									<View style={styles.block}>
										<Text style={styles.cardTitle}>Current medicines</Text>
										{medicines.map((m, i) => (
											<View key={`${m}-${i}`} style={styles.medRow}>
												<AppIconTile icon="pill" tone="mint" size={36} radius={10} />
												<Text style={styles.medText}>{m}</Text>
											</View>
										))}
									</View>
								</>
							)}
							{(!!familyHistory || !!lifestyle) && (
								<>
									<View style={styles.hr} />
									<View style={styles.pairs}>
										{!!familyHistory && (
											<View style={styles.pair}>
												<Text style={styles.label}>FAMILY HISTORY</Text>
												<Text style={styles.value}>{familyHistory}</Text>
											</View>
										)}
										{!!lifestyle && (
											<View style={styles.pair}>
												<Text style={styles.label}>LIFESTYLE</Text>
												<Text style={styles.value}>{lifestyle}</Text>
											</View>
										)}
									</View>
								</>
							)}
						</AppSoftCard>
					)}
				</>
			)}
		</>
	)
}

const styles = StyleSheet.create({
	reason: { gap: 6 },
	rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
	cardTitle: { fontSize: 15, lineHeight: 20, fontWeight: '800', color: APP_COLORS.ink },
	tags: { flexShrink: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 6 },
	tag: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9999, backgroundColor: APP_COLORS.neutralBg },
	tagText: { fontSize: 12, lineHeight: 16, fontWeight: '700', color: '#3F5357' },
	reasonText: { fontSize: 14, lineHeight: 20, color: APP_COLORS.ink },

	toggle: {
		padding: 14,
		borderRadius: 14,
		backgroundColor: APP_COLORS.surface,
		borderWidth: 1,
		borderColor: APP_COLORS.divider,
		flexDirection: 'row',
		alignItems: 'center',
		gap: 12,
	},
	toggleText: { flex: 1, minWidth: 0 },
	muted: { fontSize: 12, lineHeight: 16, color: APP_COLORS.inkMuted },

	summary: { gap: 14 },
	block: { gap: 8 },
	conditionRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
	dot: { width: 8, height: 8, borderRadius: 9999, backgroundColor: APP_COLORS.primary },
	conditionText: { flex: 1, fontSize: 14, lineHeight: 20, fontWeight: '700', color: APP_COLORS.ink },
	medRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
	medText: { flex: 1, fontSize: 14, lineHeight: 20, fontWeight: '700', color: APP_COLORS.ink },
	hr: { height: 1, backgroundColor: '#EEF2F3' },
	pairs: { flexDirection: 'row', gap: 12 },
	pair: { flex: 1, gap: 2 },
	label: { fontSize: 11, lineHeight: 14, fontWeight: '800', letterSpacing: 0.66, color: APP_COLORS.inkMuted },
	value: { fontSize: 13, lineHeight: 18, fontWeight: '600', color: APP_COLORS.ink },
})
