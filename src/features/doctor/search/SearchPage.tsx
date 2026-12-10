import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
	TextInputInstance,
	Animated,
	NativeScrollEvent,
	NativeSyntheticEvent,
	StyleSheet,
	TextInput,
	TouchableOpacity,
	useWindowDimensions,
	View,
} from 'react-native'
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
	AppHeaderBackdrop,
	AppSegmentedControl,
	AppAvatar,
	AppIconTile,
	AppNavRow,
	AppTypography,
	AppIcon,
	AppPathIcon,
	AppSearchBar,
	AppSkeleton,
	LocationSelector,
} from '../../../components/common'
import { useAuth } from '../../../context/AuthContext'
import { getDoctors, getSpecialities, getSymptoms } from '../doctorService'
import { openSymptomDoctors } from '../symptoms/openSymptomDoctors'
import { symptomMeta, symptomSearchText } from '../../dashboard/symptomCardMeta'
import type { SymptomItem } from '../../../types/speciality'
import type { DoctorSearchItem } from '../../../types/doctor-search'
import { initialsOf } from '../../../utils/formatters'
import { ROUTES } from '../../../navigation/routes'
import { APP_COLORS, SOFT_CARD_SHADOW, TILE_SHADOW } from '../../../config/theme'
import { specialityVisual } from './components/specialityMeta'
import type { NavigationProp, RouteProp } from '@react-navigation/native'
import type { AppStackParamList, MainTabParamList } from '../../../navigation/types'

const GRID_COL_GAP = 8
const GRID_ROW_GAP = 16
const SIDE_PADDING = 16
/** Placeholder cards shown while the specialities load (3 rows of 3). */
const SKELETON_COUNT = 9
/** Doctors shown under the search box before "See all". */
const DOCTOR_PREVIEW = 3
/** Symptom matches shown while searching. */
const SYMPTOM_PREVIEW = 8

type Speciality = {
	id: string
	label: string
	icon: string
	hint: string
	/** Lower-cased label + hint + tags, used for local filtering. */
	haystack: string
}

// ─── Speciality Grid Item ─────────────────────────────────────────────────────
function SpecialityGridItem({ spec, width, onPress }: { spec: Speciality; width: number; onPress: () => void }) {
	return (
		<TouchableOpacity style={[styles.specItem, { width }]} onPress={onPress} activeOpacity={0.75}>
			<AppIconTile
				size={70}
				radius={16}
				backgroundColor={APP_COLORS.surface}
				borderColor={APP_COLORS.cardBorder}
				style={styles.specTile}
			>
				<AppPathIcon d={spec.icon} size={30} color={APP_COLORS.primary} />
			</AppIconTile>
			<View style={styles.specTextCol}>
				<AppTypography style={styles.specLabel} numberOfLines={2}>
					{spec.label}
				</AppTypography>
			</View>
		</TouchableOpacity>
	)
}

// ─── Symptom Grid Item (round tile, as on Home) ───────────────────────────────
function SymptomGridItem({
	label,
	icon,
	width,
	onPress,
}: {
	label: string
	icon: string
	width: number
	onPress: () => void
}) {
	return (
		<TouchableOpacity
			style={[styles.specItem, { width }]}
			onPress={onPress}
			activeOpacity={0.8}
			accessibilityRole="button"
			accessibilityLabel={label}
		>
			<AppIconTile
				size={64}
				circle
				backgroundColor={APP_COLORS.surface}
				borderColor={APP_COLORS.cardBorder}
				style={TILE_SHADOW}
			>
				<AppPathIcon d={icon} size={28} strokeWidth={2} color={APP_COLORS.primary} />
			</AppIconTile>
			<AppTypography style={styles.specLabel} numberOfLines={2}>
				{label}
			</AppTypography>
		</TouchableOpacity>
	)
}

// ─── Speciality Grid Skeleton ─────────────────────────────────────────────────
// Same footprint as SpecialityGridItem (68px tile + one label line) so nothing jumps when the data lands.
function SpecialityGridSkeleton({ width }: { width: number }) {
	return (
		<View style={[styles.specItem, { width }]}>
			<AppSkeleton width={68} height={68} borderRadius={16} color={APP_COLORS.divider} />
			<AppSkeleton width={56} height={12} borderRadius={4} color={APP_COLORS.divider} />
		</View>
	)
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function SearchPage() {
	const navigation = useNavigation<NavigationProp<AppStackParamList>>()
	const { user } = useAuth()
	const insets = useSafeAreaInsets()
	const { width } = useWindowDimensions()

	const [specialities, setSpecialities] = useState<Speciality[]>([])
	const [loadingSpecs, setLoadingSpecs] = useState(true)
	const [query, setQuery] = useState('')
	const [tab, setTab] = useState<'specialities' | 'symptoms'>('specialities')
	const [symptoms, setSymptoms] = useState<SymptomItem[]>([])
	const [loadingSymptoms, setLoadingSymptoms] = useState(true)
	// Doctors matching the search box (the first few; `doctorTotal` is how many the server found).
	const [doctorMatches, setDoctorMatches] = useState<DoctorSearchItem[]>([])
	const [doctorTotal, setDoctorTotal] = useState(0)
	const [doctorsSettled, setDoctorsSettled] = useState(true)

	// Coming from the Home search bar: open the keyboard straight away. The flag is used once and cleared, so a tap on the
	// Search tab itself does not pop the keyboard.
	const tabNavigation = useNavigation<NavigationProp<MainTabParamList>>()
	const route = useRoute<RouteProp<MainTabParamList, typeof ROUTES.MAIN.SEARCH>>()
	const searchInputRef = useRef<TextInputInstance>(null)
	const focusSearch = route.params?.focusSearch
	// The Home mic: listen as soon as this tab is focused. Used once and cleared (a repeat visit does not listen again).
	const startVoice = route.params?.startVoice
	// Which toggle the tab opens on: Home's symptoms "View all" asks for Symptoms once (`tab` param, cleared here);
	// every other arrival (bottom tab, Home search bar or mic, "Browse") lands on Specialities.
	const requestedTab = route.params?.tab
	const pendingTabRef = useRef<'specialities' | 'symptoms' | undefined>(undefined)
	useEffect(() => {
		if (!requestedTab) return
		pendingTabRef.current = requestedTab
		setTab(requestedTab)
		tabNavigation.setParams({ tab: undefined })
	}, [requestedTab, tabNavigation])
	useFocusEffect(
		useCallback(() => {
			setTab(pendingTabRef.current ?? 'specialities')
			pendingTabRef.current = undefined
		}, [])
	)
	const clearStartVoice = useCallback(() => tabNavigation.setParams({ startVoice: undefined }), [tabNavigation])
	useFocusEffect(
		useCallback(() => {
			if (!focusSearch) return
			const task = requestIdleCallback(() => {
				searchInputRef.current?.focus()
				tabNavigation.setParams({ focusSearch: undefined })
			})
			return () => cancelIdleCallback(task)
		}, [focusSearch, tabNavigation])
	)

	// Collapsing header: `compact` flips with hysteresis (on > 24, off <= 4,
	// same as the design) and `progress` animates 0 → 1 between the states.
	const [compact, setCompact] = useState(false)
	const compactRef = useRef(false)
	const progress = useRef(new Animated.Value(0)).current

	useEffect(() => {
		Animated.timing(progress, {
			toValue: compact ? 1 : 0,
			duration: 220,
			useNativeDriver: false,
		}).start()
	}, [compact, progress])

	const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
		const y = e.nativeEvent.contentOffset.y
		const on = compactRef.current ? y > 4 : y > 24
		if (on !== compactRef.current) {
			compactRef.current = on
			setCompact(on)
		}
	}

	useEffect(() => {
		const loadSpecialities = async () => {
			try {
				const res = await getSpecialities()
				if (res.success && res.data) {
					const specMap: Speciality[] = res.data.map((s) => {
						const visual = specialityVisual(s.label)
						return {
							id: s.id,
							label: s.label,
							icon: visual.icon,
							hint: visual.hint,
							haystack: `${s.label} ${visual.hint} ${visual.tags}`.toLowerCase(),
						}
					})
					setSpecialities(specMap)
				}
			} catch (error) {
				console.error('Error fetching specialities:', error)
			} finally {
				setLoadingSpecs(false)
			}
		}
		loadSpecialities()
	}, [])

	useEffect(() => {
		let active = true
		const loadSymptoms = async () => {
			try {
				const res = await getSymptoms()
				if (active && res?.success && Array.isArray(res.data)) setSymptoms(res.data)
			} catch (error) {
				console.error('Error fetching symptoms:', error)
			} finally {
				if (active) setLoadingSymptoms(false)
			}
		}
		void loadSymptoms()
		return () => {
			active = false
		}
	}, [])

	// Search box: doctors by name, speciality or clinic, asked of the server once typing pauses.
	const doctorQuery = query.trim()
	useEffect(() => {
		if (doctorQuery.length < 2) {
			setDoctorMatches([])
			setDoctorTotal(0)
			setDoctorsSettled(true)
			return
		}
		let active = true
		setDoctorsSettled(false)
		const timer = setTimeout(() => {
			const searchDoctors = async () => {
				try {
					const res = await getDoctors({ search: doctorQuery, limit: DOCTOR_PREVIEW, page: 1 })
					if (!active) return
					const rows = res?.success && Array.isArray(res.data) ? res.data : []
					setDoctorMatches(rows.slice(0, DOCTOR_PREVIEW))
					setDoctorTotal(typeof res?.total === 'number' ? res.total : rows.length)
				} catch (error) {
					if (!active) return
					console.error('Error searching doctors:', error)
					setDoctorMatches([])
					setDoctorTotal(0)
				} finally {
					if (active) setDoctorsSettled(true)
				}
			}
			void searchDoctors()
		}, 350)
		return () => {
			active = false
			clearTimeout(timer)
		}
	}, [doctorQuery])

	const firstName = useMemo(() => {
		const name = user?.name?.trim()
		if (!name) return ''
		return name.split(/\s+/)[0].toUpperCase()
	}, [user?.name])

	const q = query.trim().toLowerCase()
	const filtered = useMemo(() => specialities.filter((spec) => !q || spec.haystack.includes(q)), [specialities, q])

	const matchedSymptoms = useMemo(
		() => (q ? symptoms.filter((s) => symptomSearchText(s).includes(q)) : []),
		[symptoms, q]
	)

	const itemWidth = Math.floor((width - SIDE_PADDING * 2 - GRID_COL_GAP * 2) / 3)

	const handleSpecialityPress = (spec: Speciality) => {
		navigation.navigate(ROUTES.STACK.DOCTOR_SEARCH, {
			query: '',
			specialityId: spec.id,
			specialityName: spec.label,
		})
	}

	const handleSymptomTilePress = (symptom: SymptomItem) => void openSymptomDoctors(navigation, symptom)

	// Symptoms are round tiles like Home's "Not feeling well?", three to a row.
	const renderSymptomTiles = (items: SymptomItem[], loading = false) => (
		<View style={styles.specGrid}>
			{loading
				? Array.from({ length: SKELETON_COUNT }, (_, index) => (
						<View key={`symptom-skeleton-${index}`} style={[styles.specItem, { width: itemWidth }]}>
							<AppSkeleton width={64} height={64} borderRadius={32} color={APP_COLORS.divider} />
							<AppSkeleton width={56} height={12} borderRadius={4} color={APP_COLORS.divider} />
						</View>
					))
				: items.map((s) => {
						const meta = symptomMeta(s)
						return (
							<SymptomGridItem
								key={String(s.id)}
								label={meta.label}
								icon={meta.icon}
								width={itemWidth}
								onPress={() => handleSymptomTilePress(s)}
							/>
						)
					})}
		</View>
	)

	const handleDoctorPress = (doctor: DoctorSearchItem) =>
		navigation.navigate(ROUTES.STACK.DOCTOR_DETAIL, { id: doctor.id })

	const handleSeeAllMatches = () => navigation.navigate(ROUTES.STACK.DOCTOR_SEARCH, { query: query.trim() })

	const handleSeeAllDoctors = () => {
		navigation.navigate(ROUTES.STACK.DOCTOR_SEARCH as any)
	}

	// Animated header values (design: expanded → compact)
	const headerPadBottom = progress.interpolate({ inputRange: [0, 1], outputRange: [20, 12] })
	const topRowHeight = progress.interpolate({ inputRange: [0, 1], outputRange: [6, 52] })
	const headGap = progress.interpolate({ inputRange: [0, 1], outputRange: [12, 4] })
	const introMax = progress.interpolate({ inputRange: [0, 1], outputRange: [88, 0] })
	const introOpacity = progress.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 0, 0] })
	const miniOpacity = progress
	const miniShift = progress.interpolate({ inputRange: [0, 1], outputRange: [8, 0] })
	const shadowOpacity = progress.interpolate({ inputRange: [0, 1], outputRange: [0, 0.16] })
	const elevation = progress.interpolate({ inputRange: [0, 1], outputRange: [0, 4] })

	const searching = !!q

	return (
		<View style={styles.container}>
			{/* HEADER (collapses on scroll) */}
			<Animated.View style={[styles.headerShadow, { shadowOpacity, elevation }]}>
				<Animated.View style={[styles.hero, { paddingTop: insets.top + 4, paddingBottom: headerPadBottom }]}>
					<AppHeaderBackdrop />

					<Animated.View style={[styles.heroTopRow, { height: topRowHeight }]}>
						<Animated.View
							style={{ opacity: miniOpacity, transform: [{ translateY: miniShift }] }}
							accessibilityElementsHidden={!compact}
							importantForAccessibility={compact ? 'auto' : 'no-hide-descendants'}
						>
							<AppTypography style={styles.miniTitle}>Consult a doctor</AppTypography>
							{compact && (
								<View style={styles.miniLocation}>
									<LocationSelector
										color={APP_COLORS.mint}
										iconSize={14}
										textStyle={styles.miniLocationText}
									/>
								</View>
							)}
						</Animated.View>
					</Animated.View>

					<Animated.View
						style={[styles.heroIntro, { marginTop: headGap, maxHeight: introMax, opacity: introOpacity }]}
						pointerEvents={compact ? 'none' : 'auto'}
						accessibilityElementsHidden={compact}
						importantForAccessibility={compact ? 'no-hide-descendants' : 'auto'}
					>
						{!!firstName && <AppTypography style={styles.heroEyebrow}>HI {firstName}</AppTypography>}
						<AppTypography style={styles.heroTitle}>Consult a doctor</AppTypography>
						<View style={styles.heroLocation}>
							<LocationSelector
								color={APP_COLORS.mint}
								iconSize={16}
								textStyle={styles.heroLocationText}
							/>
						</View>
					</Animated.View>

					<Animated.View style={{ marginTop: headGap }}>
						<AppSearchBar
							context="doctorSearch"
							tone="onDark"
							value={query}
							onChangeText={setQuery}
							inputRef={searchInputRef}
							autoStartVoice={startVoice}
							onVoiceAutoStarted={clearStartVoice}
						/>
					</Animated.View>
				</Animated.View>
			</Animated.View>

			<Animated.ScrollView
				showsVerticalScrollIndicator={false}
				contentContainerStyle={styles.scrollContent}
				keyboardShouldPersistTaps="handled"
				onScroll={handleScroll}
				scrollEventThrottle={16}
			>
				<View style={styles.toggleWrap}>
					{!searching && (
						<AppSegmentedControl
							shape="rounded"
							tone="mint"
							tabs
							accessibilityLabel="Browse by"
							options={[
								{ value: 'specialities', label: 'Specialities' },
								{ value: 'symptoms', label: 'Symptoms' },
							]}
							value={tab}
							onChange={setTab}
						/>
					)}
				</View>

				{/* SYMPTOMS TAB */}
				{!searching && tab === 'symptoms' && (
					<View style={styles.specSection}>
						<View style={styles.sectionHeaderRow}>
							<AppTypography style={styles.sectionTitle}>All symptoms</AppTypography>
						</View>
						{renderSymptomTiles(symptoms, loadingSymptoms)}
					</View>
				)}

				{/* DOCTORS FOUND BY THE SEARCH */}
				{searching && doctorMatches.length > 0 && (
					<View style={styles.specSection}>
						<View style={styles.sectionHeaderRow}>
							<AppTypography style={styles.sectionTitle}>Doctors</AppTypography>
							<AppTypography style={styles.sectionCount}>
								{`${doctorTotal} ${doctorTotal === 1 ? 'match' : 'matches'}`}
							</AppTypography>
						</View>
						<View>
							{doctorMatches.map((doctor) => (
								<TouchableOpacity
									key={doctor.id}
									style={styles.doctorRow}
									onPress={() => handleDoctorPress(doctor)}
									activeOpacity={0.75}
									accessibilityRole="button"
									accessibilityLabel={`${doctor.name}, ${doctor.specialities?.[0] ?? 'doctor'}`}
								>
									<AppAvatar
										uri={doctor.avatar_s3_key}
										name={initialsOf(doctor.name)}
										size={52}
										radius={14}
										backgroundColor={APP_COLORS.neutralBg}
										initialsColor={APP_COLORS.primary}
									/>
									<View style={styles.doctorTextCol}>
										<AppTypography style={styles.doctorName} numberOfLines={1}>
											{doctor.name}
										</AppTypography>
										<AppTypography style={styles.doctorMeta} numberOfLines={1}>
											{[doctor.specialities?.[0], doctor.hospital?.name]
												.filter(Boolean)
												.join(' · ')}
										</AppTypography>
										{!!doctor.available_today && (
											<AppTypography style={styles.doctorToday}>Available today</AppTypography>
										)}
									</View>
									<AppIcon name="chevronRight" size={18} color={APP_COLORS.inkMuted} />
								</TouchableOpacity>
							))}
						</View>
						{doctorTotal > doctorMatches.length && (
							<TouchableOpacity
								onPress={handleSeeAllMatches}
								activeOpacity={0.75}
								accessibilityRole="button"
							>
								<AppTypography style={styles.seeAllMatches}>
									{`See all ${doctorTotal} doctors for \u201C${query.trim()}\u201D`}
								</AppTypography>
							</TouchableOpacity>
						)}
					</View>
				)}

				{/* ALL / MATCHING SPECIALITIES */}
				{(searching ? loadingSpecs || filtered.length > 0 : tab === 'specialities') && (
					<View style={styles.specSection}>
						<View style={styles.sectionHeaderRow}>
							<AppTypography style={styles.sectionTitle}>
								{searching ? 'Matching specialities' : 'All specialities'}
							</AppTypography>
						</View>

						{loadingSpecs ? (
							<View style={styles.specGrid} accessibilityLabel="Loading specialities">
								{Array.from({ length: SKELETON_COUNT }, (_, index) => (
									<SpecialityGridSkeleton key={`spec-skeleton-${index}`} width={itemWidth} />
								))}
							</View>
						) : (
							<View style={styles.specGrid}>
								{filtered.map((spec) => (
									<SpecialityGridItem
										key={spec.id}
										spec={spec}
										width={itemWidth}
										onPress={() => handleSpecialityPress(spec)}
									/>
								))}
							</View>
						)}
					</View>
				)}

				{/* SYMPTOMS FOUND BY THE SEARCH */}
				{searching && matchedSymptoms.length > 0 && (
					<View style={styles.specSection}>
						<View style={styles.sectionHeaderRow}>
							<AppTypography style={styles.sectionTitle}>Symptoms</AppTypography>
							<AppTypography style={styles.sectionCount}>
								{`${matchedSymptoms.length} ${matchedSymptoms.length === 1 ? 'match' : 'matches'}`}
							</AppTypography>
						</View>
						{renderSymptomTiles(matchedSymptoms.slice(0, SYMPTOM_PREVIEW))}
					</View>
				)}

				{/* NOTHING FOUND */}
				{searching &&
					!loadingSpecs &&
					doctorsSettled &&
					filtered.length === 0 &&
					matchedSymptoms.length === 0 &&
					doctorMatches.length === 0 && (
						<View style={styles.noMatchSection}>
							<AppTypography style={styles.noMatchTitle}>
								{`No doctor or speciality matches \u201C${query.trim()}\u201D`}
							</AppTypography>
							<AppTypography style={styles.noMatchText}>
								Check the spelling, or try a symptom like &ldquo;fever&rdquo; or &ldquo;back
								pain&rdquo;.
							</AppTypography>
							<TouchableOpacity
								style={styles.noMatchButton}
								onPress={handleSeeAllDoctors}
								activeOpacity={0.85}
								accessibilityRole="button"
							>
								<AppTypography style={styles.noMatchButtonText}>Browse all doctors</AppTypography>
							</TouchableOpacity>
						</View>
					)}

				{/* SEE ALL DOCTORS */}
				<AppNavRow
					title="See all doctors"
					subtitle="Browse every doctor near you"
					onPress={handleSeeAllDoctors}
					leading={
						<AppIconTile size={40} radius={12} backgroundColor={APP_COLORS.neutralBg}>
							<AppIcon name="video" size={20} color={APP_COLORS.primary} />
						</AppIconTile>
					}
					trailing={<AppIcon name="chevronRight" size={20} color={APP_COLORS.inkMuted} />}
					style={styles.seeAllRow}
					titleStyle={styles.seeAllTitle}
				/>
			</Animated.ScrollView>
		</View>
	)
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
	container: { flex: 1, backgroundColor: APP_COLORS.pageBg },

	// Header — outer view carries the (animated) shadow, inner view clips the circles.
	headerShadow: {
		zIndex: 2,
		backgroundColor: APP_COLORS.ink,
		shadowColor: APP_COLORS.shadow,
		shadowOffset: { width: 0, height: 2 },
		shadowRadius: 8,
	},
	hero: {
		backgroundColor: APP_COLORS.ink,
		paddingHorizontal: 16,
		overflow: 'hidden',
	},
	// Only the collapsed header shows the small title, so the row is short while the big intro is showing (height
	// is animated, see topRowHeight).
	heroTopRow: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 4,
		overflow: 'hidden',
	},
	miniTitle: {
		fontSize: 18,
		lineHeight: 26,
		fontWeight: '700',
		color: APP_COLORS.surface,
	},
	miniLocation: {
		marginTop: -2,
		alignItems: 'flex-start',
	},
	miniLocationText: {
		fontSize: 12,
		fontWeight: '500',
	},
	heroLocation: {
		marginTop: 2,
		alignItems: 'flex-start',
	},
	heroLocationText: {
		fontSize: 13,
		fontWeight: '600',
	},
	heroIntro: {
		gap: 4,
		overflow: 'hidden',
	},
	heroEyebrow: {
		fontSize: 12,
		lineHeight: 16,
		fontWeight: '700',
		letterSpacing: 0.72,
		color: APP_COLORS.mintAccent,
	},
	heroTitle: {
		fontSize: 26,
		lineHeight: 32,
		fontWeight: '700',
		letterSpacing: -0.26,
		color: APP_COLORS.surface,
	},

	// Scroll content (design <main>: gap 8, padding-bottom 8)
	scrollContent: { paddingBottom: 8, gap: 8 },
	specSection: {
		backgroundColor: APP_COLORS.surface,
		padding: 16,
		gap: 12,
	},
	sectionHeaderRow: {
		flexDirection: 'row',
		alignItems: 'baseline',
		justifyContent: 'space-between',
	},
	toggleWrap: {
		paddingHorizontal: 16,
		paddingTop: 12,
		paddingBottom: 4,
	},
	sectionCount: {
		fontSize: 12,
		lineHeight: 16,
		color: APP_COLORS.inkMuted,
	},
	sectionTitle: {
		fontSize: 18,
		lineHeight: 26,
		fontWeight: '700',
		color: APP_COLORS.ink,
	},

	// Speciality grid (3 cols, 16px row gap, 8px column gap)
	specGrid: {
		flexDirection: 'row',
		flexWrap: 'wrap',
		rowGap: GRID_ROW_GAP,
		columnGap: GRID_COL_GAP,
	},
	specItem: {
		alignItems: 'center',
		gap: 8,
	},
	specTile: {
		...SOFT_CARD_SHADOW,
	},
	specTextCol: {
		alignItems: 'center',
	},
	specLabel: {
		fontSize: 13,
		lineHeight: 18,
		fontWeight: '700',
		color: APP_COLORS.ink,
		textAlign: 'center',
	},
	// Doctors found by the search
	doctorRow: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 12,
		paddingVertical: 12,
		borderBottomWidth: 1,
		borderBottomColor: APP_COLORS.neutralBg,
	},
	doctorTextCol: {
		flex: 1,
		minWidth: 0,
		gap: 1,
	},
	doctorName: {
		fontSize: 15,
		lineHeight: 20,
		fontWeight: '700',
		color: APP_COLORS.ink,
	},
	doctorMeta: {
		fontSize: 13,
		lineHeight: 18,
		color: APP_COLORS.inkMuted,
	},
	doctorToday: {
		fontSize: 12,
		lineHeight: 16,
		fontWeight: '700',
		color: APP_COLORS.success,
	},
	seeAllMatches: {
		paddingTop: 2,
		fontSize: 14,
		lineHeight: 20,
		fontWeight: '700',
		color: APP_COLORS.primary,
	},
	// Nothing matched
	noMatchSection: {
		backgroundColor: APP_COLORS.surface,
		paddingVertical: 28,
		paddingHorizontal: 16,
		alignItems: 'center',
		gap: 6,
	},
	noMatchTitle: {
		fontSize: 16,
		lineHeight: 22,
		fontWeight: '700',
		color: APP_COLORS.ink,
		textAlign: 'center',
	},
	noMatchText: {
		fontSize: 14,
		lineHeight: 20,
		color: APP_COLORS.inkMuted,
		textAlign: 'center',
	},
	noMatchButton: {
		marginTop: 8,
		height: 44,
		paddingHorizontal: 18,
		borderRadius: 10,
		backgroundColor: APP_COLORS.primary,
		alignItems: 'center',
		justifyContent: 'center',
	},
	noMatchButtonText: {
		fontSize: 15,
		fontWeight: '700',
		color: APP_COLORS.surface,
	},
	noResults: {
		paddingVertical: 16,
		textAlign: 'center',
		fontSize: 14,
		lineHeight: 20,
		color: APP_COLORS.inkMuted,
	},

	// See all doctors row
	// AppNavRow (gap 12, 15/600 ink title) as a padded white page row; the design's title is 15/22
	seeAllRow: {
		padding: 16,
		backgroundColor: APP_COLORS.surface,
	},
	seeAllTitle: {
		lineHeight: 22,
	},
})
