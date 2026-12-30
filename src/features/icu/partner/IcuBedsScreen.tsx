// The ICU care partner's Home tab ("Beds"): what is free now, one row per kind of bed, and the way to update it. Until the
// hospital's details are filled in it asks for them, and it says where the admin's verification stands.

import React, { useCallback, useState } from 'react'
import {
	Pressable,
	RefreshControl,
	StyleSheet,
	Text,
	View,
} from 'react-native'
import { AppScrollView as ScrollView } from '../../../components/common/layout/AppScroll'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { useFocusEffect, useNavigation, type NavigationProp } from '@react-navigation/native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AppAvatar, AppButton, AppHeaderBackdrop, sheetErrorMessage } from '../../../components/common'
import { useSidebarDrawer } from '../../../components/layout/SidebarLayout'
import { useAuth } from '../../../context/AuthContext'
import { useTabBarClearance } from '../../../navigation/tabBar'
import { ROUTES } from '../../../navigation/routes'
import type { AppStackParamList } from '../../../navigation/types'
import { getUnreadNotificationCount } from '../../../services/homeService'
import { fetchMyIcuHospital, takeAvailabilitySaved, type MyIcuHospital } from '../../../services/icuService'
import { APP_COLORS, CARD_SHADOW, HEADER_TEAL } from '../../../config/theme'
import { BedRows } from '../components/BedRows'
import { BedsDashboardSkeleton } from '../components/IcuSkeletons'
import { bedsFreeLabel, placeOf, updatedLabel } from '../icuFormat'

/** Numbers older than this are flagged: families see the age next to the beds. */
const STALE_AFTER_MINUTES = 240

/** "20 minutes ago", "6 hours ago", "2 days ago". */
const agoLabel = (minutes: number) => {
	const unit = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'} ago`
	if (minutes < 60) return unit(Math.max(minutes, 1), 'minute')
	if (minutes < 1440) return unit(Math.floor(minutes / 60), 'hour')
	return unit(Math.floor(minutes / 1440), 'day')
}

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
			text: 'We need your registration details and documents before patients can see you.',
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
			setError(sheetErrorMessage(e, 'Check your connection and try again.'))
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
	const stale = reported && (hospital?.updated_minutes_ago ?? 0) >= STALE_AFTER_MINUTES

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
				{!hospital && !error ? <BedsDashboardSkeleton /> : null}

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

				{hospital && complete && stale ? (
					<View style={styles.stale}>
						<View style={styles.flex}>
							<Text style={styles.staleTitle}>
								Last updated {agoLabel(hospital.updated_minutes_ago ?? 0)}
							</Text>
							<Text style={styles.staleText}>
								Families see this time next to your beds. Update so they get the right picture.
							</Text>
						</View>
						<Pressable
							style={styles.staleButton}
							onPress={() => navigation.navigate(ROUTES.STACK.ICU_AVAILABILITY)}
							accessibilityRole="button"
							accessibilityLabel="Update availability"
						>
							<Text style={styles.staleButtonText}>Update</Text>
						</Pressable>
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
										{reported ? hospital.ventilators_free : '–'}
										{reported ? <Text style={styles.statUnit}> free</Text> : null}
									</Text>
								</View>
							</View>
							{reported && !hospital.accepting_admissions ? (
								<Text style={styles.closed}>Not accepting new admissions</Text>
							) : null}
							{reported && hospital.total_free === 0 ? (
								<View style={styles.full}>
									<Text style={styles.fullTitle}>All ICU beds are full</Text>
									<Text style={styles.fullText}>
										Families see “Currently full” and aren’t sent to you. Update as soon as a bed
										frees up.
									</Text>
								</View>
							) : null}
							<AppButton
								variant="primary"
								formAction
								style={styles.fullButton}
								contentStyle={styles.fullButtonContent}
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
		backgroundColor: APP_COLORS.headerTile,
	},
	placeText: { flexShrink: 1, fontSize: 12, lineHeight: 16, fontWeight: '600', color: APP_COLORS.surface },
	bell: {
		width: 44,
		height: 44,
		borderRadius: 12,
		alignItems: 'center',
		justifyContent: 'center',
		backgroundColor: APP_COLORS.headerTile,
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
	statSmall: { fontSize: 22, lineHeight: 30, fontWeight: '800', color: APP_COLORS.ink },
	statUnit: { fontSize: 13, fontWeight: '600', color: APP_COLORS.inkMuted },
	stale: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 12,
		padding: 12,
		borderRadius: 14,
		backgroundColor: APP_COLORS.warningBg,
	},
	staleTitle: { fontSize: 14, lineHeight: 20, fontWeight: '800', color: APP_COLORS.ink },
	staleText: { fontSize: 12, lineHeight: 16, color: APP_COLORS.inkMuted },
	staleButton: {
		minHeight: 36,
		paddingHorizontal: 16,
		borderRadius: 10,
		alignItems: 'center',
		justifyContent: 'center',
		backgroundColor: APP_COLORS.primary,
	},
	staleButtonText: { fontSize: 13, fontWeight: '800', color: APP_COLORS.surface },
	full: { gap: 2, padding: 12, borderRadius: 12, backgroundColor: APP_COLORS.dangerBg },
	fullTitle: { fontSize: 14, lineHeight: 20, fontWeight: '800', color: APP_COLORS.danger },
	fullText: { fontSize: 12, lineHeight: 16, color: APP_COLORS.inkMuted },
	fullButton: { alignSelf: 'stretch', marginTop: 0, borderRadius: 12 },
	fullButtonContent: { minHeight: 52 },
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
