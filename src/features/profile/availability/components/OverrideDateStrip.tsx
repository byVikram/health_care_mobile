// The special-days date strip: the next three weeks as small day tiles. A date that already differs from the weekly hours is tinted
// (red = unavailable, amber = a break, blue = different hours); tapping a date adds a special day on it or opens the one it has.

import React from 'react'
import {
	StyleSheet,
	Text,
	TouchableOpacity,
	View,
} from 'react-native'
import { AppScrollView as ScrollView } from '../../../../components/common/layout/AppScroll'
import { APP_COLORS, TONES } from '../../../../config/theme'
import { DAY_SHORT, toIsoDate, upcomingDates, type DateOverride } from '../availabilityUtils'

export type OverrideKind = 'off' | 'break' | 'hours'

export type OverrideDateStripProps = {
	overrides: DateOverride[]
	onPick: (iso: string) => void
	/** The date being added or changed (highlighted). */
	selected?: string
	/** What a special day is: unavailable, a break (inside the usual hours) or different hours. */
	kindOf: (o: DateOverride) => OverrideKind
	/** How many days to show, starting today. */
	days?: number
}

const LABEL: Record<OverrideKind, string> = { off: 'Unavailable', break: 'Break', hours: 'Different hours' }
const DOT: Record<OverrideKind, string> = { off: APP_COLORS.danger, break: TONES.sand.ink, hours: TONES.sky.ink }

export function OverrideDateStrip({ overrides, onPick, selected, kindOf, days = 21 }: OverrideDateStripProps) {
	const dates = upcomingDates(days)
	const byDate = new Map(overrides.map((o) => [o.date, o]))
	return (
		<View style={styles.wrap}>
			<ScrollView
				horizontal
				showsHorizontalScrollIndicator={false}
				contentContainerStyle={styles.row}
				accessibilityRole="menu"
			>
				{dates.map((d) => {
					const iso = toIsoDate(d)
					const special = byDate.get(iso)
					const kind = special ? kindOf(special) : null
					const picked = iso === selected
					return (
						<TouchableOpacity
							key={iso}
							style={[
								styles.tile,
								kind === 'off' && styles.tileOff,
								kind === 'break' && styles.tileBreak,
								kind === 'hours' && styles.tileHours,
								picked && styles.tilePicked,
							]}
							onPress={() => onPick(iso)}
							accessibilityRole="button"
							accessibilityLabel={`${d.toDateString()}${kind ? `, ${LABEL[kind].toLowerCase()}` : ''}`}
						>
							<Text style={[styles.dow, picked && styles.textPicked]}>{DAY_SHORT[d.getDay()]}</Text>
							<Text style={[styles.num, picked && styles.textPicked]}>{d.getDate()}</Text>
						</TouchableOpacity>
					)
				})}
			</ScrollView>
			<View style={styles.legend}>
				{(['off', 'break', 'hours'] as OverrideKind[]).map((k) => (
					<View key={k} style={styles.legendItem}>
						<View style={[styles.legendDot, { backgroundColor: DOT[k] }]} />
						<Text style={styles.legendText}>{LABEL[k]}</Text>
					</View>
				))}
			</View>
		</View>
	)
}

const styles = StyleSheet.create({
	wrap: {
		gap: 8,
	},
	row: {
		gap: 6,
	},
	tile: {
		width: 52,
		height: 64,
		borderRadius: 12,
		borderWidth: 1.5,
		borderColor: APP_COLORS.divider,
		backgroundColor: APP_COLORS.surface,
		alignItems: 'center',
		justifyContent: 'center',
		gap: 1,
	},
	tileOff: {
		backgroundColor: APP_COLORS.dangerBg,
		borderColor: APP_COLORS.dangerBg,
	},
	tileBreak: {
		backgroundColor: TONES.sand.bg,
		borderColor: TONES.sand.bg,
	},
	tileHours: {
		backgroundColor: TONES.sky.bg,
		borderColor: TONES.sky.bg,
	},
	tilePicked: {
		backgroundColor: APP_COLORS.primary,
		borderColor: APP_COLORS.primary,
	},
	textPicked: {
		color: '#FFFFFF',
	},
	dow: {
		fontSize: 11,
		lineHeight: 14,
		fontWeight: '600',
		color: APP_COLORS.inkMuted,
	},
	num: {
		fontSize: 17,
		lineHeight: 22,
		fontWeight: '800',
		color: APP_COLORS.ink,
	},
	legend: {
		flexDirection: 'row',
		gap: 16,
	},
	legendItem: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 6,
	},
	legendDot: {
		width: 6,
		height: 6,
		borderRadius: 3,
	},
	legendText: {
		fontSize: 12,
		lineHeight: 16,
		color: APP_COLORS.inkMuted,
	},
})

export default OverrideDateStrip
