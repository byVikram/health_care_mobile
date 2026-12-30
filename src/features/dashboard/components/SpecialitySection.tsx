// src/features/dashboard/components/SpecialitySection.tsx
//
// Patient Home "Not feeling well?" ("1 · Home"): a rail of round symptom tiles (the first nine symptoms from the API) ending with a
// "View all" tile that opens the Search tab on its Symptoms toggle. A tap resolves the symptom to its speciality and opens doctor search. Falls back to a
// built-in symptom list when the symptoms API is empty or fails.
import React, { useEffect, useState } from 'react'
import { useNavigation, type NavigationProp } from '@react-navigation/native'

import {
	StyleSheet,
	Text,
	TouchableOpacity,
	View,
} from 'react-native'
import { AppScrollView as ScrollView } from '../../../components/common/layout/AppScroll'
import { AppIconTile, AppPathIcon, AppSection, AppSkeleton, AppTypography } from '../../../components/common'
import { APP_COLORS, TILE_SHADOW } from '../../../config/theme'
import { ROUTES } from '../../../navigation/routes'
import type { AppStackParamList } from '../../../navigation/types'
import type { SpecialityItem, SymptomItem } from '../../../types/speciality'
import { getSpecialities, getSymptoms } from '../../doctor/doctorService'
import { HOME_ICONS, homeSectionProps } from '../homeTheme'
import { symptomMeta } from '../symptomCardMeta'

// Home shows the first nine symptoms; the rest are behind "View all" (the Search tab).
const SHOWN = 9
/** Longest name (characters) that fits under a Home tile without being cut; longer ones are only in "View all". */
const MAX_LABEL = 13

// Fallback symptoms when the symptoms API is empty or offline (design order first).
const DEFAULT_SYMPTOMS: SymptomItem[] = [
	{
		id: 'sym-acne',
		label: 'Acne, pimple or Skin Issues',
		icon_key: 'acne',
		speciality_id: null,
		speciality_label: 'Dermatology',
	},
	{
		id: 'sym-child',
		label: 'Child not feeling well',
		icon_key: 'child',
		speciality_id: null,
		speciality_label: 'Pediatrics',
	},
	{
		id: 'sym-cough',
		label: 'Cold, cough or fever',
		icon_key: 'cough',
		speciality_id: null,
		speciality_label: 'General Medicine',
	},
	{
		id: 'sym-depression',
		label: 'Depression or anxiety',
		icon_key: 'depression',
		speciality_id: null,
		speciality_label: 'Psychiatry',
	},
	{
		id: 'sym-pregnancy',
		label: 'Pregnancy or Period doubts',
		icon_key: 'pregnancy',
		speciality_id: null,
		speciality_label: 'Gynecology',
	},
	{
		id: 'sym-performance',
		label: 'Performance issues in bed',
		icon_key: 'performance',
		speciality_id: null,
		speciality_label: 'Urology',
	},
]

export function resolveSpecialityForSymptom(
	symptom: SymptomItem,
	specialities: SpecialityItem[]
): SpecialityItem | undefined {
	if (!specialities || specialities.length === 0) return undefined

	// 1. Check if symptom has a speciality_id that matches
	if (symptom.speciality_id) {
		const matchById = specialities.find((s) => String(s.id) === String(symptom.speciality_id))
		if (matchById) return matchById
	}

	// 2. Check if symptom.speciality_label matches a specialty label
	if (symptom.speciality_label) {
		const specLabelLower = symptom.speciality_label.toLowerCase().trim()
		const matchBySpecLabel = specialities.find(
			(s) =>
				s.label.toLowerCase().trim() === specLabelLower ||
				s.label.toLowerCase().includes(specLabelLower) ||
				specLabelLower.includes(s.label.toLowerCase())
		)
		if (matchBySpecLabel) return matchBySpecLabel
	}

	// 3. Keyword matching based on symptom label & icon_key against known specialty domains
	const symptomText = `${symptom.icon_key ?? ''} ${symptom.label ?? ''}`.toLowerCase()

	const patternMap: { keywords: string[]; specMatch: (s: SpecialityItem) => boolean }[] = [
		{
			keywords: ['pregnancy', 'period', 'pregnant', 'gynec', 'gynaec'],
			specMatch: (s) => /gyn|women|obstetric/i.test(s.label) || /gyn/i.test(s.icon_key),
		},
		{
			keywords: ['acne', 'pimple', 'skin', 'derma'],
			specMatch: (s) => /derma|skin/i.test(s.label) || /skin|derma/i.test(s.icon_key),
		},
		{
			keywords: ['performance', 'bed', 'urolog', 'sex'],
			specMatch: (s) => /uro|sex/i.test(s.label) || /uro/i.test(s.icon_key),
		},
		{
			keywords: ['cough', 'cold', 'fever', 'general', 'physician', 'medicine'],
			specMatch: (s) =>
				/general|physician|internal|medicine/i.test(s.label) || /stethoscope|general/i.test(s.icon_key),
		},
		{
			keywords: ['child', 'pediatr', 'paediatr', 'kids', 'baby'],
			specMatch: (s) => /pedia|paedia|child/i.test(s.label) || /pedia|child/i.test(s.icon_key),
		},
		{
			keywords: ['depression', 'anxiety', 'psychiatr', 'mental'],
			specMatch: (s) => /psych|mental/i.test(s.label) || /psych/i.test(s.icon_key),
		},
	]

	for (const pattern of patternMap) {
		if (pattern.keywords.some((kw) => symptomText.includes(kw))) {
			const match = specialities.find(pattern.specMatch)
			if (match) return match
		}
	}

	// 4. Fallback search: match specialty label substring within symptom text
	return specialities.find((s) => s.label.length > 3 && symptomText.includes(s.label.toLowerCase()))
}

type Props = {
	/** Specialities fetched once by the Home page (used to resolve a symptom's speciality). */
	specialities?: SpecialityItem[]
	refreshToken?: number
}

function SpecialitySection({ specialities = [], refreshToken }: Props) {
	const navigation = useNavigation<NavigationProp<AppStackParamList>>()
	const [symptoms, setSymptoms] = useState<SymptomItem[]>([])
	const [loading, setLoading] = useState(true)

	useEffect(() => {
		let active = true
		const load = async () => {
			try {
				const res = await getSymptoms()
				if (!active) return
				if (res?.success && res.data && res.data.length > 0) {
					setSymptoms(res.data)
				} else {
					setSymptoms(DEFAULT_SYMPTOMS)
				}
			} catch {
				if (active) setSymptoms(DEFAULT_SYMPTOMS)
			} finally {
				if (active) setLoading(false)
			}
		}
		void load()
		return () => {
			active = false
		}
	}, [refreshToken])

	const handleConsult = async (symptom: SymptomItem) => {
		let currentSpecs = specialities
		if (!currentSpecs || currentSpecs.length === 0) {
			try {
				const res = await getSpecialities()
				if (res.success && res.data) currentSpecs = res.data
			} catch {
				currentSpecs = []
			}
		}

		const resolvedSpec = resolveSpecialityForSymptom(symptom, currentSpecs)
		if (resolvedSpec) {
			navigation.navigate(ROUTES.STACK.DOCTOR_SEARCH, {
				specialityId: String(resolvedSpec.id),
				specialityName: resolvedSpec.label,
			})
			return
		}

		navigation.navigate(ROUTES.STACK.DOCTOR_SEARCH, {
			specialityName: symptom.speciality_label ?? undefined,
		})
	}

	const openAll = () =>
		navigation.navigate(ROUTES.MAIN.TABS, { screen: ROUTES.MAIN.SEARCH, params: { tab: 'symptoms' } })

	// Home shows the first few names that fit whole; the rest (long names too) are in "View all".
	const shown = symptoms.filter((s) => symptomMeta(s).label.length <= MAX_LABEL).slice(0, SHOWN)

	return (
		<AppSection title="Book by symptoms" {...homeSectionProps(12)}>
			<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
				{loading
					? Array.from({ length: 5 }, (_, i) => (
							<View key={i} style={styles.item}>
								<AppSkeleton width={64} height={64} borderRadius={32} color={APP_COLORS.divider} />
								<AppSkeleton width={48} height={12} color={APP_COLORS.divider} />
							</View>
						))
					: shown.map((s) => {
							const meta = symptomMeta(s)
							return (
								<TouchableOpacity
									key={s.id}
									style={styles.item}
									activeOpacity={0.8}
									accessibilityRole="button"
									accessibilityLabel={meta.label}
									accessibilityHint="Find doctors for this symptom"
									onPress={() => void handleConsult(s)}
								>
									<AppIconTile
										size={64}
										circle
										backgroundColor={APP_COLORS.surface}
										borderColor={APP_COLORS.cardBorder}
										style={TILE_SHADOW}
									>
										<AppPathIcon
											d={meta.icon}
											size={28}
											strokeWidth={2}
											color={APP_COLORS.primary}
										/>
									</AppIconTile>
									<AppTypography
										style={styles.label}
										numberOfLines={1}
										adjustsFontSizeToFit
										minimumFontScale={0.8}
									>
										{meta.label}
									</AppTypography>
								</TouchableOpacity>
							)
						})}
				{!loading ? (
					<TouchableOpacity
						style={styles.item}
						activeOpacity={0.8}
						onPress={openAll}
						accessibilityRole="button"
						accessibilityLabel="View all symptoms"
					>
						<AppIconTile
							size={64}
							circle
							backgroundColor="#F0F7F7"
							borderColor="#CFE3E3"
							style={styles.viewAllTile}
						>
							<AppIconTile size={30} circle backgroundColor={APP_COLORS.ink}>
								<AppPathIcon
									d={HOME_ICONS.plus}
									size={16}
									strokeWidth={2.6}
									color={APP_COLORS.surface}
								/>
							</AppIconTile>
							{symptoms.length > shown.length ? (
								<Text style={styles.moreText}>{`${symptoms.length - shown.length} more`}</Text>
							) : null}
						</AppIconTile>
						<AppTypography style={styles.label} numberOfLines={1}>
							View all
						</AppTypography>
					</TouchableOpacity>
				) : null}
			</ScrollView>
		</AppSection>
	)
}

const styles = StyleSheet.create({
	rail: { paddingHorizontal: 16, paddingBottom: 2, gap: 10 },
	item: { width: 76, alignItems: 'center', gap: 6 },
	viewAllTile: { flexDirection: 'column', gap: 2 },
	moreText: { fontSize: 10, lineHeight: 12, fontWeight: '700', color: APP_COLORS.primary },
	label: { fontSize: 12, lineHeight: 16, fontWeight: '700', color: '#000000', textAlign: 'center' },
})
export default React.memo(SpecialitySection)
