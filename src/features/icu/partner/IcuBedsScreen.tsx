// The ICU care partner's Home tab ("Beds"): what is free now, one row per kind of bed, and the way to update it. Until the
// hospital's details are filled in it asks for them, and it says where the admin's verification stands.

import React, { useCallback, useState } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { useFocusEffect, useNavigation, type NavigationProp } from '@react-navigation/native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AppAvatar, AppButton, AppHeaderBackdrop, AppSkeleton } from '../../../components/common'
import { useSidebarDrawer } from '../../../components/layout/SidebarLayout'
import { useAuth } from '../../../context/AuthContext'
import { useTabBarClearance } from '../../../navigation/tabBar'
import { ROUTES } from '../../../navigation/routes'
import type { AppStackParamList } from '../../../navigation/types'
import { getUnreadNotificationCount } from '../../../services/homeService'
import {
	fetchMyIcuHospital,
	icuErrorMessage,
	takeAvailabilitySaved,
	type MyIcuHospital,
} from '../../../services/icuService'
import { APP_COLORS, CARD_SHADOW, HEADER_TEAL } from '../../../config/theme'
import { BedRows } from '../components/BedRows'
import { bedsFreeLabel, placeOf, updatedLabel } from '../icuFormat'

type Notice = { icon: 'clock-outline' | 'alert-circle-outline'; title: string; text: string; danger?: boolean }

const verificationNotice = (hospital: MyIcuHospital): Notice | null => {
	const missing = hospital.documents.filter((d) => !d.uploaded || d.status === 'rejected' || d.status === 'reupload')
	if (hospital.verification_status === 'approved') return null
	if (hospital.verification_status === 'rejected') {
		return {
			icon: 'alert-circle-outline',
			title: 'Verification was not approved',
			text: 'Check your documents and hospital details, then contact Karolahealth support.',
			danger: true,
		}
	}
	if (hospital.verification_status === 'changes_requested' || missing.length) {
		return {
			icon: 'alert-circle-outline',
			title: missing.length ? 'Upload your documents' : 'Changes requested',
			text: 'We need your hospital registration and ICU licence before patients can see you.',
			danger: hospital.verification_status === 'changes_requested',
		}
	}
	return {
		icon: 'clock-outline',
		title: 'Verification pending',
		text: 'Patients will see your hospital once our team has checked your documents.',
	}
}

export default function IcuBedsScreen() {
	const navigation = useNavigation<NavigationProp<AppStackParamList>>()
	const insets = useSafeAreaInsets()
	const clearance = useTabBarClearance()
	const { user } = useAuth()
	const drawer = useSidebarDrawer()
	const [hospital, setHospital] = useState<MyIcuHospital | null>(null)
	const [error, setError] = useState<string | null>(null)
	const [refreshing, setRefreshing] = useState(false)
	const [saved, setSaved] = useState(false)
	const [unread, setUnread] = useState(0)

	const load = useCallback(async () => {
		try {
			setHospital(await fetchMyIcuHospital())
			setError(null)
		} catch (e) {
			setError(icuErrorMessage(e, 'Check your connection and try again.'))
		}
		try {
			setUnread(await getUnreadNotificationCount())
		} catch {
			// the bell just shows no dot
		}
	}, [])

	useFocusEffect(
		useCallback(() => {
			if (takeAvailabilitySaved()) setSaved(true)
			void load()
			return () => setSaved(false)
		}, [load])
	)

	const refresh = async () => {
		setRefreshing(true)
		await load()
		setRefreshing(false)
	}

	const name = hospital?.name || user?.name || 'My hospital'
	const complete = !!hospital?.is_complete
	const notice = hospital && complete ? verificationNotice(hospital) : null
	const reported = hospital?.updated_minutes_ago != null

	return (
		<View style={styles.screen}>
			<View style={[styles.header, { paddingTop: insets.top + 8 }]}>
				<AppHeaderBackdrop />
				<View style={styles.topRow}>
					<Pressable onPress={drawer.open} accessibilityRole="button" accessibilityLabel="Open menu">
						<AppAvatar
							uri={hospital?.photo_url ?? null}
							name={name}
							size={44}
							radius={10}
							borderWidth={0}
							backgroundColor={APP_COLORS.mint}
							initialsColor={APP_COLORS.primary}
						/>
					</Pressable>
					<View style={styles.nameCol}>
						<Text style={styles.name} numberOfLines={1}>
							{name}
						</Text>
						{hospital && placeOf(hospital) ? (
							<View style={styles.placePill}>
								<MaterialCommunityIcons
									name="map-marker-outline"
									size={13}
									color={APP_COLORS.surface}
								/>
								<Text style={styles.placeText} numberOfLines={1}>
									{placeOf(hospital)}
								</Text>
							</View>
						) : null}
					</View>
					<Pressable
						style={styles.bell}
						onPress={() => navigation.navigate(ROUTES.STACK.NOTIFICATION)}
						accessibilityRole="button"
						accessibilityLabel={unread ? `Notifications, ${unread} unread` : 'Notifications'}
					>
						<MaterialCommunityIcons name="bell-outline" size={22} color={APP_COLORS.surface} />
						{unread ? <View style={styles.bellDot} /> : null}
					</Pressable>
				</View>
				{hospital && complete ? (
					<View style={styles.liveRow}>
						<View style={[styles.liveDot, !hospital.is_listed && styles.liveDotOff]} />
						<Text style={styles.liveText}>
							{hospital.is_listed ? 'Listing live' : 'Not listed yet'} ·{' '}
							{updatedLabel(hospital.updated_minutes_ago)}
						</Text>
					</View>
				) : null}
			</View>

			<ScrollView
				contentContainerStyle={[styles.content, { paddingBottom: clearance }]}
				refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
			>
				{!hospital && !error ? (
					<>
						<AppSkeleton width="100%" height={188} borderRadius={16} color={APP_COLORS.mint} />
						<AppSkeleton width="100%" height={72} borderRadius={14} color={APP_COLORS.mint} />
						<AppSkeleton width="100%" height={72} borderRadius={14} color={APP_COLORS.mint} />
					</>
				) : null}

				{!hospital && error ? (
					<View style={styles.card}>
						<Text style={styles.cardTitle}>Couldn’t load your hospital</Text>
						<Text style={styles.cardText}>{error}</Text>
						<AppButton variant="outline" size="md" onPress={() => void refresh()}>
							Try again
						</AppButton>
					</View>
				) : null}

				{saved ? (
					<View style={styles.savedBanner} accessibilityLiveRegion="polite">
						<MaterialCommunityIcons name="check-circle" size={22} color={APP_COLORS.success} />
						<View style={styles.flex}>
							<Text style={styles.savedTitle}>Availability updated</Text>
							<Text style={styles.savedText}>Families now see the new numbers.</Text>
						</View>
					</View>
				) : null}

				{hospital && !complete ? (
					<View style={styles.card}>
						<Text style={styles.cardTitle}>Add your hospital details</Text>
						<Text style={styles.cardText}>
							Name, helpdesk number, address and map location. Families see these when they look for an
							ICU bed.
						</Text>
						<AppButton
							variant="primary"
							formAction
							onPress={() => navigation.navigate(ROUTES.STACK.ICU_HOSPITAL)}
						>
							Add hospital details
						</AppButton>
					</View>
				) : null}

				{notice ? (
					<Pressable
						style={[styles.notice, notice.danger && styles.noticeDanger]}
						onPress={() => navigation.navigate(ROUTES.STACK.ICU_DOCUMENTS)}
						accessibilityRole="button"
					>
						<MaterialCommunityIcons
							name={notice.icon}
							size={22}
							color={notice.danger ? APP_COLORS.danger : APP_COLORS.warning}
						/>
						<View style={styles.flex}>
							<Text style={styles.noticeTitle}>{notice.title}</Text>
							<Text style={styles.noticeText}>{notice.text}</Text>
						</View>
						<MaterialCommunityIcons name="chevron-right" size={22} color={APP_COLORS.border} />
					</Pressable>
				) : null}

				{hospital && complete ? (
					<>
						<View style={styles.card}>
							<View style={styles.stats}>
								<View style={styles.flex}>
									<Text style={styles.statLabel}>ICU BEDS FREE NOW</Text>
									<Text style={styles.statBig}>
										{reported ? bedsFreeLabel(hospital.total_free) : 'Not set'}
									</Text>
								</View>
								<View>
									<Text style={styles.statLabel}>VENTILATORS</Text>
									<Text style={styles.statSmall}>
										{reported ? `${hospital.ventilators_free} free` : '–'}
									</Text>
								</View>
							</View>
							{reported && !hospital.accepting_admissions ? (
								<Text style={styles.closed}>Not accepting new admissions</Text>
							) : null}
							<AppButton
								variant="primary"
								formAction
								onPress={() => navigation.navigate(ROUTES.STACK.ICU_AVAILABILITY)}
							>
								Update availability
							</AppButton>
							<Text style={styles.cardText}>
								Families searching for ICU care see these numbers and the time you last updated.
							</Text>
						</View>

						<Text style={styles.section} accessibilityRole="header">
							By bed type
						</Text>
						<BedRows beds={hospital.beds} audience="partner" />
					</>
				) : null}
			</ScrollView>
		</View>
	)
}

const styles = StyleSheet.create({
	screen: { flex: 1, backgroundColor: APP_COLORS.pageBg },
	flex: { flex: 1 },
	header: {
		paddingHorizontal: 16,
		paddingBottom: 16,
		gap: 12,
		borderBottomLeftRadius: 24,
		borderBottomRightRadius: 24,
		overflow: 'hidden',
		backgroundColor: HEADER_TEAL.mid,
	},
	topRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
	nameCol: { flex: 1, minWidth: 0, gap: 4 },
	name: { fontSize: 17, lineHeight: 22, fontWeight: '800', color: APP_COLORS.surface },
	placePill: {
		alignSelf: 'flex-start',
		flexDirection: 'row',
		alignItems: 'center',
		gap: 4,
		paddingHorizontal: 8,
		paddingVertical: 2,
		borderRadius: 10,
		backgroundColor: '#FFFFFF1F',
	},
	placeText: { flexShrink: 1, fontSize: 12, lineHeight: 16, fontWeight: '600', color: APP_COLORS.surface },
	bell: {
		width: 44,
		height: 44,
		borderRadius: 12,
		alignItems: 'center',
		justifyContent: 'center',
		backgroundColor: '#FFFFFF1F',
	},
	bellDot: {
		position: 'absolute',
		top: 10,
		right: 11,
		width: 8,
		height: 8,
		borderRadius: 4,
		backgroundColor: APP_COLORS.star,
	},
	liveRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
	liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: APP_COLORS.mintAccent },
	liveDotOff: { backgroundColor: APP_COLORS.star },
	liveText: { fontSize: 13, lineHeight: 18, fontWeight: '600', color: APP_COLORS.surface },
	content: { padding: 16, gap: 12 },
	card: { gap: 12, padding: 16, borderRadius: 16, backgroundColor: APP_COLORS.surface, ...CARD_SHADOW, elevation: 2 },
	cardTitle: { fontSize: 16, lineHeight: 22, fontWeight: '800', color: APP_COLORS.ink },
	cardText: { fontSize: 13, lineHeight: 18, color: APP_COLORS.inkMuted },
	stats: { flexDirection: 'row', alignItems: 'flex-end', gap: 16 },
	statLabel: { fontSize: 11, lineHeight: 16, fontWeight: '800', letterSpacing: 0.6, color: APP_COLORS.inkMuted },
	statBig: { fontSize: 28, lineHeight: 34, fontWeight: '800', color: APP_COLORS.ink },
	statSmall: { fontSize: 18, lineHeight: 26, fontWeight: '800', color: APP_COLORS.ink },
	closed: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: APP_COLORS.danger },
	section: { marginTop: 4, fontSize: 15, lineHeight: 20, fontWeight: '800', color: APP_COLORS.ink },
	savedBanner: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 10,
		padding: 12,
		borderRadius: 14,
		backgroundColor: APP_COLORS.successBg,
	},
	savedTitle: { fontSize: 14, lineHeight: 20, fontWeight: '800', color: APP_COLORS.success },
	savedText: { fontSize: 13, lineHeight: 18, color: APP_COLORS.ink },
	notice: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 10,
		padding: 12,
		borderRadius: 14,
		backgroundColor: APP_COLORS.warningBg,
	},
	noticeDanger: { backgroundColor: APP_COLORS.dangerBg },
	noticeTitle: { fontSize: 14, lineHeight: 20, fontWeight: '800', color: APP_COLORS.ink },
	noticeText: { fontSize: 12, lineHeight: 16, color: APP_COLORS.inkMuted },
})
