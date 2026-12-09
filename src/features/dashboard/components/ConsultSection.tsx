// src/features/dashboard/components/ConsultSection.tsx
//
// Patient Home "Book by speciality" ("1 · Home"): a rail of the first eight specialities from the specialities list (icon tile + name)
// ending with a "View all" tile that says how many more there are. A tap opens doctor search for that speciality.
import React from 'react'
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'

import { AppIconTile, AppPathIcon, AppSection, AppSkeleton, AppTypography } from '../../../components/common'
import { APP_COLORS, TILE_SHADOW } from '../../../config/theme'
import { ROUTES } from '../../../navigation/routes'
import type { AppStackParamList } from '../../../navigation/types'
import type { SpecialityItem } from '../../../types/speciality'
import { specialityVisual } from '../../doctor/search/components/specialityMeta'
import { HOME_ICONS, homeSectionProps } from '../homeTheme'

type NavigationProp = NativeStackNavigationProp<AppStackParamList>

const SHOWN = 8
const SKELETON_COUNT = 5

type Props = {
	/** Specialities fetched once by the Home page. */
	specialities?: SpecialityItem[]
	loading?: boolean
}

function ConsultSection({ specialities = [], loading = false }: Props) {
	const navigation = useNavigation<NavigationProp>()
	const openAll = () => navigation.navigate(ROUTES.MAIN.TABS, { screen: ROUTES.MAIN.SEARCH })

	if (!loading && specialities.length === 0) return null

	return (
		<AppSection title="Book by speciality" {...homeSectionProps(12)}>
			<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
				{loading
					? Array.from({ length: SKELETON_COUNT }, (_, i) => (
							<View key={i} style={styles.item}>
								<AppSkeleton width={62} height={62} borderRadius={18} color={APP_COLORS.divider} />
								<AppSkeleton width={48} height={12} color={APP_COLORS.divider} />
							</View>
						))
					: specialities.slice(0, SHOWN).map((s) => (
							<TouchableOpacity
								key={s.id}
								style={styles.item}
								activeOpacity={0.8}
								accessibilityRole="button"
								accessibilityLabel={s.label}
								accessibilityHint="Find doctors for this speciality"
								onPress={() =>
									navigation.navigate(ROUTES.STACK.DOCTOR_SEARCH, {
										specialityId: String(s.id),
										specialityName: s.label,
									})
								}
							>
								<AppIconTile
									size={62}
									radius={18}
									backgroundColor={APP_COLORS.surface}
									borderColor={APP_COLORS.cardBorder}
									style={TILE_SHADOW}
								>
									<AppPathIcon
										d={specialityVisual(s.label).icon}
										size={26}
										color={APP_COLORS.primary}
									/>
								</AppIconTile>
								<AppTypography
									style={styles.label}
									numberOfLines={1}
									adjustsFontSizeToFit
									minimumFontScale={0.8}
								>
									{s.label}
								</AppTypography>
							</TouchableOpacity>
						))}
				{!loading ? (
					<TouchableOpacity
						style={styles.item}
						activeOpacity={0.8}
						onPress={openAll}
						accessibilityRole="button"
						accessibilityLabel="View all specialities"
					>
						<AppIconTile
							size={62}
							radius={18}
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
							{specialities.length > SHOWN ? (
								<Text style={styles.moreText}>{`${specialities.length - SHOWN} more`}</Text>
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
	rail: { paddingHorizontal: 16, paddingTop: 2, paddingBottom: 4, gap: 10 },
	item: { width: 78, alignItems: 'center', gap: 8 },
	viewAllTile: { flexDirection: 'column', gap: 2 },
	moreText: { fontSize: 10, lineHeight: 12, fontWeight: '700', color: APP_COLORS.primary },
	label: { fontSize: 11.5, lineHeight: 15, fontWeight: '700', color: APP_COLORS.ink, textAlign: 'center' },
})

export default React.memo(ConsultSection)
