// One hospital in "Find ICU beds".

import React from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { APP_COLORS } from '../../../config/theme'
import type { IcuHospital } from '../../../services/icuService'
import { formatKm } from '../../../utils/formatters'
import { callPhone } from '../../../utils/maps'
import { BED_INFO, hospitalLook, hospitalTypeLabel, placeOf, updatedLabel } from '../icuFormat'

export function IcuHospitalCard({ hospital, onPress }: { hospital: IcuHospital; onPress: () => void }) {
	const look = hospitalLook(hospital.hospital_type)
	const beds = [
		...hospital.beds.filter((bed) => bed.free > 0).map((bed) => `${BED_INFO[bed.type].short} ${bed.free}`),
		...(hospital.ventilators_free > 0 ? [`Ventilator ${hospital.ventilators_free}`] : []),
	].join(' · ')
	const where = [placeOf(hospital), hospital.distance_km != null ? `${formatKm(hospital.distance_km)} km` : '']
		.filter(Boolean)
		.join(' · ')
	const open = hospital.accepting_admissions && hospital.total_free > 0
	const status = !hospital.accepting_admissions
		? 'Not accepting now'
		: `${hospital.total_free} ICU ${hospital.total_free === 1 ? 'bed' : 'beds'} free`

	return (
		<View style={styles.card}>
			<Pressable
				style={styles.body}
				onPress={onPress}
				accessibilityRole="button"
				accessibilityLabel={`${hospital.name}, ${status}, ${where}`}
			>
				<View style={[styles.tile, { backgroundColor: look.tone.bg }]}>
					<MaterialCommunityIcons name={look.icon} size={24} color={look.tone.ink} />
				</View>
				<View style={styles.flex}>
					<Text style={styles.name} numberOfLines={2}>
						{hospital.name}
					</Text>
					<View style={[styles.tag, { backgroundColor: look.tone.bg }]}>
						<Text style={[styles.tagText, { color: look.tone.ink }]}>
							{hospitalTypeLabel(hospital.hospital_type)}
						</Text>
					</View>
					<Text style={styles.beds}>{beds || 'No ICU beds free right now'}</Text>
					{where ? (
						<View style={styles.whereRow}>
							<MaterialCommunityIcons name="map-marker-outline" size={14} color={APP_COLORS.inkMuted} />
							<Text style={styles.where} numberOfLines={1}>
								{where}
							</Text>
						</View>
					) : null}
				</View>
			</Pressable>
			<View style={styles.footer}>
				<View style={styles.flex}>
					<View style={styles.whereRow}>
						<View style={styles.dot} />
						<Text style={styles.where}>{updatedLabel(hospital.updated_minutes_ago)}</Text>
					</View>
					<Text style={[styles.status, { color: open ? APP_COLORS.success : APP_COLORS.danger }]}>
						{status}
					</Text>
				</View>
				<Pressable
					style={styles.call}
					onPress={() => void callPhone(hospital.helpdesk_number)}
					accessibilityRole="button"
					accessibilityLabel={`Call ${hospital.name}`}
				>
					<MaterialCommunityIcons name="phone" size={18} color={APP_COLORS.primary} />
					<Text style={styles.callText}>Call</Text>
				</Pressable>
			</View>
		</View>
	)
}

const styles = StyleSheet.create({
	flex: { flex: 1, minWidth: 0 },
	card: {
		borderRadius: 16,
		borderWidth: 1,
		borderColor: APP_COLORS.cardBorder,
		backgroundColor: APP_COLORS.surface,
	},
	body: { flexDirection: 'row', gap: 12, padding: 14 },
	tile: { width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
	name: { fontSize: 16, lineHeight: 22, fontWeight: '800', color: APP_COLORS.ink },
	tag: { alignSelf: 'flex-start', marginTop: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
	tagText: { fontSize: 11, lineHeight: 16, fontWeight: '700' },
	beds: { marginTop: 6, fontSize: 13, lineHeight: 18, color: APP_COLORS.ink },
	whereRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
	where: { flexShrink: 1, fontSize: 12, lineHeight: 16, color: APP_COLORS.inkMuted },
	footer: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 12,
		paddingHorizontal: 14,
		paddingVertical: 10,
		borderTopWidth: 1,
		borderTopColor: APP_COLORS.divider,
	},
	dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: APP_COLORS.success },
	status: { marginTop: 2, fontSize: 15, lineHeight: 20, fontWeight: '800' },
	call: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 6,
		minHeight: 44,
		paddingHorizontal: 18,
		borderRadius: 12,
		borderWidth: 1,
		borderColor: APP_COLORS.primary,
	},
	callText: { fontSize: 14, lineHeight: 20, fontWeight: '800', color: APP_COLORS.primary },
})
