// src/features/dashboard/components/HomeCommunitiesSection.tsx
//
// Patient Home "Communities" ("1 · Home"): three communities (44px tone tile, title, short description) with "Join",
// which opens the community's link outside the app. A row and "Explore" open the Communities screen.
import React, { useEffect, useState } from 'react'
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'

import {
	AppActionChip,
	AppIconTile,
	AppPathIcon,
	AppSection,
	AppSkeleton,
	AppTextLink,
} from '../../../components/common'
import { APP_COLORS } from '../../../config/theme'
import { ROUTES } from '../../../navigation/routes'
import type { AppStackParamList } from '../../../navigation/types'
import { listCommunityGroups, type CommunityGroup } from '../../../services/communityService'
import { communityVisual } from '../../portal/communityVisuals'
import { openCommunity } from '../../portal/openCommunity'
import { homeSectionProps } from '../homeTheme'

type NavigationProp = NativeStackNavigationProp<AppStackParamList>
type Props = {
	refreshToken?: number
}

function HomeCommunitiesSection({ refreshToken }: Props) {
	const navigation = useNavigation<NavigationProp>()
	const [groups, setGroups] = useState<CommunityGroup[]>([])
	const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')

	useEffect(() => {
		let active = true
		const load = async () => {
			try {
				const res = await listCommunityGroups()
				if (!active) return
				if (res.success && Array.isArray(res.data)) {
					setGroups(res.data.slice(0, 3))
					setStatus('ready')
				} else {
					setStatus('error')
				}
			} catch {
				if (active) setStatus('error')
			}
		}
		void load()
		return () => {
			active = false
		}
	}, [refreshToken])

	// Soft-fail: an unreachable communities API hides the section.
	if (status === 'error') return null

	const openCommunities = () => navigation.navigate(ROUTES.STACK.COMMUNITIES)

	return (
		<AppSection
			title="Communities"
			right={<AppTextLink label="Explore" onPress={openCommunities} />}
			{...homeSectionProps(8)}
		>
			<View style={styles.list}>
				{status === 'loading' &&
					[0, 1, 2].map((i) => (
						<View key={i} style={[styles.row, i < 2 && styles.rowRule]}>
							<AppSkeleton width={44} height={44} borderRadius={14} color={APP_COLORS.divider} />
							<View style={styles.skeletonCol}>
								<AppSkeleton width="60%" height={14} color={APP_COLORS.divider} />
								<AppSkeleton width="40%" height={10} color={APP_COLORS.divider} />
							</View>
						</View>
					))}

				{status === 'ready' && groups.length === 0 && (
					<Text style={styles.emptyText}>No communities to show yet.</Text>
				)}

				{status === 'ready' &&
					groups.map((g, i) => {
						const v = communityVisual(g)
						return (
							<View key={g.id} style={[styles.row, i < groups.length - 1 && styles.rowRule]}>
								<TouchableOpacity
									style={styles.rowMain}
									activeOpacity={0.8}
									onPress={openCommunities}
									accessibilityRole="button"
									accessibilityLabel={`${g.name}. ${g.description}`}
								>
									<AppIconTile size={44} radius={14} backgroundColor={v.bg}>
										<AppPathIcon d={v.icon} size={22} strokeWidth={2} color={v.ink} />
									</AppIconTile>
									<View style={styles.textCol}>
										<Text style={styles.name} numberOfLines={1}>
											{g.name}
										</Text>
										<Text style={styles.sub} numberOfLines={1}>
											{g.description}
										</Text>
									</View>
								</TouchableOpacity>
								<AppActionChip
									label="Join ↗"
									onPress={() => void openCommunity(g.link)}
									accessibilityLabel={`Join ${g.name}, opens outside the app`}
									style={styles.joinChip}
								/>
							</View>
						)
					})}
			</View>
		</AppSection>
	)
}

export default React.memo(HomeCommunitiesSection)

const styles = StyleSheet.create({
	list: {
		paddingHorizontal: 16,
	},
	row: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 12,
		paddingVertical: 10,
	},
	rowRule: {
		borderBottomWidth: 1,
		borderBottomColor: APP_COLORS.divider,
	},
	rowMain: {
		flex: 1,
		minWidth: 0,
		flexDirection: 'row',
		alignItems: 'center',
		gap: 12,
	},
	skeletonCol: {
		flex: 1,
		gap: 8,
	},
	textCol: {
		flex: 1,
		minWidth: 0,
	},
	name: {
		fontSize: 15,
		lineHeight: 20,
		fontWeight: '700',
		color: APP_COLORS.ink,
	},
	sub: {
		fontSize: 12,
		lineHeight: 16,
		color: APP_COLORS.inkMuted,
	},
	joinChip: {
		paddingHorizontal: 14,
		borderColor: APP_COLORS.primary,
		backgroundColor: APP_COLORS.surface,
	},
	emptyText: {
		paddingVertical: 16,
		fontSize: 13,
		lineHeight: 18,
		color: APP_COLORS.inkMuted,
		textAlign: 'center',
	},
})
