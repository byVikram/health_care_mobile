// One row per kind of ICU bed with its free count and Available / Few left / Full chip (partner dashboard and patient page).

import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { APP_COLORS } from '../../../config/theme'
import type { BedCount } from '../../../services/icuService'
import { BED_INFO, bedLevel } from '../icuFormat'

export function BedRows({ beds, audience }: { beds: BedCount[]; audience: 'partner' | 'patient' }) {
	return (
		<View style={styles.list}>
			{beds.map((bed) => {
				const info = BED_INFO[bed.type]
				const level = bedLevel(bed.free)
				const hint = audience === 'partner' ? info.partnerHint : info.patientHint
				return (
					<View
						key={bed.type}
						style={styles.row}
						accessible
						accessibilityLabel={`${info.name}, ${bed.free} free, ${level.label}`}
					>
						<View style={styles.text}>
							<Text style={styles.name}>{info.name}</Text>
							<Text style={styles.hint}>{hint}</Text>
						</View>
						<View style={styles.right}>
							<Text style={[styles.count, { color: level.ink }]}>{bed.free} free</Text>
							<View style={[styles.chip, { backgroundColor: level.bg }]}>
								<View style={[styles.dot, { backgroundColor: level.ink }]} />
								<Text style={[styles.chipText, { color: level.ink }]}>{level.label}</Text>
							</View>
						</View>
					</View>
				)
			})}
		</View>
	)
}

const styles = StyleSheet.create({
	list: { gap: 8 },
	row: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 12,
		padding: 14,
		borderRadius: 14,
		borderWidth: 1,
		borderColor: APP_COLORS.cardBorder,
		backgroundColor: APP_COLORS.surface,
	},
	text: { flex: 1, minWidth: 0, gap: 2 },
	name: { fontSize: 15, lineHeight: 20, fontWeight: '700', color: APP_COLORS.ink },
	hint: { fontSize: 12, lineHeight: 16, color: APP_COLORS.inkMuted },
	right: { alignItems: 'flex-end', gap: 4 },
	count: { fontSize: 16, lineHeight: 20, fontWeight: '800' },
	chip: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 5,
		paddingHorizontal: 8,
		paddingVertical: 2,
		borderRadius: 8,
	},
	dot: { width: 6, height: 6, borderRadius: 3 },
	chipText: { fontSize: 11, lineHeight: 16, fontWeight: '700' },
})
