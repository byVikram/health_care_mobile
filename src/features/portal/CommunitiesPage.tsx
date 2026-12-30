// src/features/portal/CommunitiesPage.tsx
//
// "6 · Communities" (Home → Communities → Explore): a header with search, then every community with its title, short
// description and "Join", which opens the community's link outside the app (GET /api/communities).
//
// Built from the shared pieces: AppScreenHeader (with AppSearchBar in its slot), AppSection, AppActionChip,
// AppInfoBanner, AppCatalogEmpty, AppIconTile and AppSkeleton.
import React, { useEffect, useMemo, useState } from 'react'
import {
	Pressable,
	RefreshControl,
	StyleSheet,
	Text,
	View,
} from 'react-native'
import { AppScrollView as ScrollView } from '../../components/common/layout/AppScroll'
import { useNavigation, type NavigationProp } from '@react-navigation/native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import {
	AppCatalogEmpty,
	AppIconTile,
	AppInfoBanner,
	AppPathIcon,
	AppScreenHeader,
	AppSearchBar,
	AppSection,
	AppSkeleton,
} from '../../components/common'
import { APP_COLORS } from '../../config/theme'
import { ROUTES } from '../../navigation/routes'
import type { AppStackParamList } from '../../navigation/types'
import { listCommunityGroups, type CommunityGroup } from '../../services/communityService'
import { homeSectionProps } from '../dashboard/homeTheme'
import { communitySearchText, communityVisual } from './communityVisuals'
import { openCommunity } from './openCommunity'

export default function CommunitiesPage() {
	const navigation = useNavigation<NavigationProp<AppStackParamList>>()
	const insets = useSafeAreaInsets()

	const [groups, setGroups] = useState<CommunityGroup[]>([])
	const [loading, setLoading] = useState(true)
	const [refreshing, setRefreshing] = useState(false)
	const [failed, setFailed] = useState(false)
	const [reloadKey, setReloadKey] = useState(0)
	const [query, setQuery] = useState('')

	useEffect(() => {
		let active = true
		const load = async () => {
			setFailed(false)
			try {
				const res = await listCommunityGroups()
				if (!active) return
				if (res.success && Array.isArray(res.data)) setGroups(res.data)
				else setFailed(true)
			} catch (error) {
				console.error('Error fetching communities:', error)
				if (active) setFailed(true)
			} finally {
				if (active) {
					setLoading(false)
					setRefreshing(false)
				}
			}
		}
		void load()
		return () => {
			active = false
		}
	}, [reloadKey])

	const handleBack = () =>
		navigation.canGoBack()
			? navigation.goBack()
			: navigation.navigate(ROUTES.MAIN.TABS, { screen: ROUTES.MAIN.HOME })

	const reload = () => {
		setLoading(true)
		setReloadKey((k) => k + 1)
	}

	const q = query.trim().toLowerCase()
	const matching = useMemo(() => (q ? groups.filter((g) => communitySearchText(g).includes(q)) : groups), [groups, q])

	return (
		<View style={styles.container}>
			<AppScreenHeader
				variant="bar"
				title="Communities"
				subtitle="Groups you can join"
				titleStyle={styles.headerTitle}
				subtitleStyle={styles.headerSubtitle}
				style={styles.header}
				onBack={handleBack}
			>
				<AppSearchBar context="communities" tone="onDark" value={query} onChangeText={setQuery} />
			</AppScreenHeader>

			<ScrollView
				style={styles.scroll}
				contentContainerStyle={[styles.content, { paddingBottom: 32 + insets.bottom }]}
				keyboardShouldPersistTaps="handled"
				showsVerticalScrollIndicator={false}
				refreshControl={
					<RefreshControl
						refreshing={refreshing}
						onRefresh={() => {
							setRefreshing(true)
							setReloadKey((k) => k + 1)
						}}
					/>
				}
			>
				{failed && !loading ? (
					<AppCatalogEmpty
						title="Couldn’t load communities"
						subtitle="Check your connection and try again."
						actionLabel="Try again"
						onAction={reload}
					/>
				) : (
					<>
						<AppSection title="All communities" {...homeSectionProps(10)}>
							{loading ? (
								<View>
									{[0, 1, 2].map((i) => (
										<View key={i} style={[styles.row, i < 2 && styles.rowRule]}>
											<AppSkeleton
												width={48}
												height={48}
												borderRadius={14}
												color={APP_COLORS.divider}
											/>
											<View style={styles.skeletonCol}>
												<AppSkeleton width="55%" height={14} color={APP_COLORS.divider} />
												<AppSkeleton width="80%" height={10} color={APP_COLORS.divider} />
											</View>
										</View>
									))}
								</View>
							) : matching.length === 0 ? (
								<AppCatalogEmpty
									title={q ? `No community matches “${query.trim()}”` : 'No communities to show yet'}
									subtitle={q ? 'Try another condition or topic.' : 'Check back soon.'}
								/>
							) : (
								<View>
									{matching.map((g, i) => {
										const v = communityVisual(g)
										return (
											<Pressable
												key={g.id}
												onPress={() => void openCommunity(g.link)}
												accessibilityRole="link"
												accessibilityLabel={`${g.name}. ${g.description}. Opens outside the app`}
												style={({ pressed }) => [
													styles.row,
													i < matching.length - 1 && styles.rowRule,
													pressed && styles.rowPressed,
												]}
											>
												<View style={styles.rowMain}>
													<AppIconTile size={48} radius={14} backgroundColor={v.bg}>
														<AppPathIcon
															d={v.icon}
															size={24}
															strokeWidth={2}
															color={v.ink}
														/>
													</AppIconTile>
													<View style={styles.textCol}>
														<Text style={styles.name} numberOfLines={1}>
															{g.name}
														</Text>
														{!!g.description && (
															<Text style={styles.desc} numberOfLines={2}>
																{g.description}
															</Text>
														)}
													</View>
												</View>
												<View style={styles.linkButton}>
													<AppPathIcon
														d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3"
														size={20}
														strokeWidth={2}
														color={APP_COLORS.primary}
													/>
												</View>
											</Pressable>
										)
									})}
								</View>
							)}
						</AppSection>

						{/* NOTE */}
						<AppInfoBanner
							title="Communities open outside KarolaHealth."
							icon={null}
							subtitle="The group’s own rules apply there. Advice there doesn’t replace a consultation."
							style={styles.note}
						/>
					</>
				)}
			</ScrollView>
		</View>
	)
}

const styles = StyleSheet.create({
	container: { flex: 1, backgroundColor: APP_COLORS.pageBg },

	// header: the shared bar, with the design's 20/26 800 title, mint-accent subtitle and rounded bottom corners
	header: { borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
	headerTitle: { fontSize: 20, lineHeight: 26, fontWeight: '800' },
	headerSubtitle: { color: APP_COLORS.mintAccent },

	scroll: { flex: 1 },
	content: { paddingTop: 16, gap: 20, flexGrow: 1 },

	row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 12, paddingHorizontal: 16 },
	rowPressed: { opacity: 0.6 },
	rowRule: { borderBottomWidth: 1, borderBottomColor: APP_COLORS.divider },
	rowMain: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
	skeletonCol: { flex: 1, gap: 8 },
	textCol: { flex: 1, minWidth: 0, gap: 2 },
	name: { fontSize: 15, lineHeight: 20, fontWeight: '800', color: APP_COLORS.ink },
	desc: { fontSize: 13, lineHeight: 18, color: APP_COLORS.inkMuted },
	linkButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', marginTop: 6 },

	note: { marginHorizontal: 16 },
})
