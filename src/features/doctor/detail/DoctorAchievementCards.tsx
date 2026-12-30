// src/features/doctor/detail/DoctorAchievementCards.tsx
//
// "Achievements & recognition" on the doctor profile: a swipeable row of cards (the next one peeks in). Each card has a tinted
// hero (type chip, year chip, a large icon), then a YEAR tile, the title, the organisation and the description. Only what the
// doctor's record carries is drawn: a missing organisation / description / date leaves its line out.

import React from 'react'
import {
	StyleSheet,
	Text,
	useWindowDimensions,
	View,
} from 'react-native'
import { AppScrollView as ScrollView } from '../../../components/common/layout/AppScroll'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { APP_COLORS, TONES, toneForString } from '../../../config/theme'
import type { DoctorAchievementItem } from '../../../types/doctor-detail'

const SIDE = 16
const GAP = 12
const HERO_HEIGHT = 112

type Look = { tone: { bg: string; ink: string }; icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'] }

// Award = sand / trophy, Fellowship = lilac / school; any other type keeps its own stable tone.
const lookOf = (type: string): Look => {
	const t = type.toLowerCase()
	if (t.includes('award')) return { tone: TONES.sand as { bg: string; ink: string }, icon: 'trophy-outline' }
	if (t.includes('fellow')) return { tone: TONES.lilac, icon: 'school-outline' }
	if (t.includes('publication') || t.includes('research'))
		return { tone: TONES.sky, icon: 'book-open-page-variant-outline' }
	if (t.includes('conference') || t.includes('talk')) return { tone: TONES.peach, icon: 'microphone-outline' }
	return { tone: toneForString(type || 'other'), icon: 'medal-outline' }
}

const yearOf = (date?: string | null): string => {
	if (!date) return ''
	const parsed = new Date(date)
	return isNaN(parsed.getTime()) ? '' : String(parsed.getFullYear())
}

const titleCase = (s: string) => s.replace(/[_-]+/g, ' ').trim()

export function DoctorAchievementCards({ items }: { items: DoctorAchievementItem[] }) {
	const { width } = useWindowDimensions()
	// One card plus a sliver of the next, so it reads as swipeable.
	const cardWidth = Math.min(width - 88, 300)

	return (
		<ScrollView
			horizontal
			nestedScrollEnabled
			showsHorizontalScrollIndicator={false}
			snapToInterval={cardWidth + GAP}
			decelerationRate="fast"
			contentContainerStyle={styles.row}
		>
			{items.map((item) => {
				const type = titleCase(item.achievement_type ?? '')
				const { tone, icon } = lookOf(type)
				const year = yearOf(item.achievement_date)
				const cardStyle = [styles.card, { width: cardWidth }]
				return (
					<View key={item.id} style={cardStyle}>
						<View style={[styles.hero, { backgroundColor: tone.bg }]}>
							<View style={[styles.blobLeft, { backgroundColor: `${APP_COLORS.surface}99` }]} />
							<View style={[styles.blobRight, { backgroundColor: `${APP_COLORS.surface}80` }]} />
							{!!type && (
								<View style={styles.typeChip}>
									<Text style={[styles.typeChipText, { color: tone.ink }]} numberOfLines={1}>
										{type.toUpperCase()}
									</Text>
								</View>
							)}
							{!!year && (
								<View style={styles.yearChip}>
									<Text style={styles.yearChipText}>{year}</Text>
								</View>
							)}
							<MaterialCommunityIcons name={icon} size={44} color={tone.ink} />
						</View>
						<View style={styles.body}>
							{!!year && (
								<View style={[styles.yearTile, { backgroundColor: tone.bg }]}>
									<Text style={[styles.yearLabel, { color: tone.ink }]}>YEAR</Text>
									<Text style={[styles.yearShort, { color: tone.ink }]}>{year.slice(-2)}</Text>
								</View>
							)}
							<View style={styles.text}>
								<Text style={styles.title} numberOfLines={2}>
									{item.title}
								</Text>
								{!!item.organization && (
									<View style={styles.orgRow}>
										<MaterialCommunityIcons name="ribbon" size={16} color={APP_COLORS.inkMuted} />
										<Text style={styles.org} numberOfLines={1}>
											{item.organization}
										</Text>
									</View>
								)}
								{!!item.description && (
									<Text style={styles.desc} numberOfLines={1}>
										{item.description}
									</Text>
								)}
							</View>
						</View>
					</View>
				)
			})}
		</ScrollView>
	)
}

const styles = StyleSheet.create({
	row: { gap: GAP, paddingHorizontal: SIDE },
	card: {
		borderRadius: 16,
		borderWidth: 1,
		borderColor: APP_COLORS.divider,
		backgroundColor: APP_COLORS.surface,
		overflow: 'hidden',
	},
	hero: { height: HERO_HEIGHT, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
	blobLeft: { position: 'absolute', left: -30, bottom: -50, width: 110, height: 110, borderRadius: 55 },
	blobRight: { position: 'absolute', right: -40, bottom: -70, width: 170, height: 170, borderRadius: 85 },
	typeChip: {
		position: 'absolute',
		left: 12,
		top: 12,
		maxWidth: '60%',
		paddingHorizontal: 10,
		height: 24,
		borderRadius: 12,
		backgroundColor: APP_COLORS.surface,
		justifyContent: 'center',
	},
	typeChipText: { fontSize: 11, lineHeight: 14, fontWeight: '800', letterSpacing: 0.4 },
	yearChip: {
		position: 'absolute',
		right: 12,
		top: 12,
		paddingHorizontal: 10,
		height: 24,
		borderRadius: 8,
		backgroundColor: APP_COLORS.ink,
		justifyContent: 'center',
	},
	yearChipText: { fontSize: 12, lineHeight: 16, fontWeight: '800', color: APP_COLORS.surface },
	body: { flexDirection: 'row', gap: 12, padding: 14, alignItems: 'flex-start' },
	yearTile: { width: 58, height: 58, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
	yearLabel: { fontSize: 10, lineHeight: 12, fontWeight: '800', letterSpacing: 0.5 },
	yearShort: { fontSize: 22, lineHeight: 26, fontWeight: '800' },
	text: { flex: 1, minWidth: 0, gap: 4 },
	title: { fontSize: 16, lineHeight: 21, fontWeight: '800', color: APP_COLORS.ink },
	orgRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
	org: { flexShrink: 1, fontSize: 13, lineHeight: 18, color: APP_COLORS.inkMuted },
	desc: { fontSize: 13, lineHeight: 18, color: APP_COLORS.inkMuted },
})
