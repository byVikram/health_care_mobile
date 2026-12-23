// The row on the Availability screen that opens "Your week at a glance": total hours and places, and a badge when some day has
// overlapping hours.

import React from 'react'
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { APP_COLORS } from '../../../../config/theme'
import { DAY_SHORT } from '../availabilityUtils'
import { buildGlance, glanceTotal, type GlanceClinic } from './WeekAtAGlance'

export function GlanceEntryRow({ clinics, onPress }: { clinics: GlanceClinic[]; onPress: () => void }) {
	const glance = buildGlance(clinics)
	const clash = glance.clashDay ? `Overlap on ${DAY_SHORT[glance.clashDay.day]}` : null
	return (
		<TouchableOpacity
			style={styles.row}
			onPress={onPress}
			accessibilityRole="button"
			accessibilityLabel={`Your week at a glance, ${glanceTotal(glance)}${clash ? `, ${clash}` : ''}`}
		>
			<View style={styles.tile}>
				<MaterialCommunityIcons name="calendar-month-outline" size={20} color={APP_COLORS.primary} />
			</View>
			<View style={styles.text}>
				<Text style={styles.title}>Your week at a glance</Text>
				<Text style={styles.sub}>{glanceTotal(glance)}</Text>
			</View>
			{clash && (
				<View style={styles.badge}>
					<Text style={styles.badgeText}>{clash}</Text>
				</View>
			)}
			<MaterialCommunityIcons name="chevron-right" size={20} color={APP_COLORS.border} />
		</TouchableOpacity>
	)
}

const styles = StyleSheet.create({
	row: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 12,
		paddingVertical: 12,
		paddingHorizontal: 16,
		backgroundColor: APP_COLORS.surface,
	},
	tile: {
		width: 40,
		height: 40,
		borderRadius: 10,
		backgroundColor: APP_COLORS.mint,
		alignItems: 'center',
		justifyContent: 'center',
	},
	text: { flex: 1, gap: 2 },
	title: { fontSize: 15, lineHeight: 20, fontWeight: '800', color: APP_COLORS.ink },
	sub: { fontSize: 12, lineHeight: 16, color: APP_COLORS.inkMuted },
	badge: { paddingVertical: 2, paddingHorizontal: 8, borderRadius: 6, backgroundColor: APP_COLORS.warningBg },
	badgeText: { fontSize: 11, lineHeight: 16, fontWeight: '800', color: APP_COLORS.warning },
})
