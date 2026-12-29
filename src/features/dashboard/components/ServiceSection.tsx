// src/features/dashboard/components/ServiceSection.tsx
//
// Patient Home "Find care" block: the card carousel (HomeHeroCarousel) with Emergency, Ancillary care and Blood bank in
// a column beside it, and Appointments, Lab tests, Pharmacy, ICU care and Ambulance in the row below. Tiles carry a soft shadow.
import React, { useEffect, useState } from 'react'
import { AccessibilityInfo, StyleSheet, TouchableOpacity, View, useWindowDimensions } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { useNavigation, type NavigationProp } from '@react-navigation/native'

import { AppIconTile, AppTypography } from '../../../components/common'
import { TILE_SHADOW } from '../../../config/theme'
import { ROUTES } from '../../../navigation/routes'
import type { AppStackParamList } from '../../../navigation/types'
import { showComingSoon, showServiceComingSoon } from '../../../utils/toast'
import { useHomeSheets } from '../HomeSheetsContext'
import { FALLBACK_EMERGENCY_NUMBER, openContactUrl, telUrl, useAppConfig } from '../useHomeChromeData'
import EmergencyArt from '../../../assets/quick-services/emergency.svg'
import AmbulanceArt from '../../../assets/quick-services/ambulance.svg'
import BloodBankArt from '../../../assets/quick-services/blood-bank.svg'
import IcuArt from '../../../assets/quick-services/icu.svg'
import PharmacyArt from '../../../assets/quick-services/pharmacy.svg'
import LabArt from '../../../assets/quick-services/lab.svg'
import AncillaryArt from '../../../assets/quick-services/ancilary.svg'
import AppointmentsArt from '../../../assets/quick-services/appointments.svg'
import {
	HOME_ILLUSTRATION_BG,
	// eslint-disable-next-line @typescript-eslint/no-unused-vars
	HomeServiceIllustration,
	type HomeServiceIllustrationKey,
} from './HomeServiceIllustrations'
import HomeHeroCarousel from './HomeHeroCarousel'

type Props = {
	/** Number of specialities (null while loading or when the list failed to load). */
	specialityCount: number | null
	specialitiesLoading?: boolean
	refreshToken?: number
}

// Medicines are ordered through LabStack now and no pincode is served yet: the tile stays and says so.
const MEDICINES_SOON = 'Medicine delivery is coming soon in your area.'

const SIDE_PADDING = 16
/** The one gap between columns and between rows. */
const GAP = 12
const LABEL_HEIGHT = 16
const LABEL_GAP = 6
/** The square icon box (the same wide and tall). */
const BOX = 64
/** Five tiles share the bottom row. */
const COLUMNS = 5

// Stroke icons (24x24) from the design.
const ICONS = {
	ambulance:
		'M3 7h11v9H3zM14 10h4l3 3v3h-7M6.5 18.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM17.5 18.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM8.5 9v4M6.5 11h4',
	bloodBank: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11zM12 11v5M9.5 13.5h5',
	icu: 'M3 18V8M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5M7 11.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM14 3l1.5 2.5L17 3l1.5 2.5',
	lab: 'M9 3h6M10 3v12a2 2 0 0 0 4 0V3M10 10h4M7 21h10',
	pharmacy: 'M10.5 20.5a5 5 0 0 1-7-7l6-6a5 5 0 0 1 7 7zM8.5 8.5l7 7',
	ancillary: 'M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.6-7 10-7 10zM12 10v4M10 12h4',
	emergency: 'M7 18v-6a5 5 0 0 1 10 0v6M5 21h14M10 14h4',
} as const

/** The three rays of the siren, lit one after the other (design: 1.2s loop, one ray bright at a time). */
const SOS_RAYS = ['M3.8 5.8l1.8 1.8', 'M12 1.8v2.4', 'M20.2 5.8l-1.8 1.8'] as const

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function SosIcon({ color }: { color: string }) {
	const [lit, setLit] = useState(0)
	useEffect(() => {
		let timer: ReturnType<typeof setInterval> | undefined
		let active = true
		const start = async () => {
			let reduce = false
			try {
				reduce = await AccessibilityInfo.isReduceMotionEnabled()
			} catch {
				// Unknown: keep the animation.
			}
			if (!active) return
			if (reduce) {
				setLit(-1)
				return
			}
			timer = setInterval(() => setLit((n) => (n + 1) % SOS_RAYS.length), 400)
		}
		void start()
		return () => {
			active = false
			if (timer) clearInterval(timer)
		}
	}, [])
	return (
		<Svg width={28} height={28} viewBox="0 0 24 24">
			<Path
				d={ICONS.emergency}
				fill="none"
				stroke={color}
				strokeWidth={1.8}
				strokeLinecap="round"
				strokeLinejoin="round"
			/>
			{SOS_RAYS.map((d, i) => (
				<Path
					key={d}
					d={d}
					fill="none"
					stroke={color}
					strokeWidth={2.2}
					strokeLinecap="round"
					opacity={lit === -1 || lit === i ? 1 : 0.15}
				/>
			))}
		</Svg>
	)
}

/** The app's own artwork (src/assets/quick-services), by tile. */
const TILE_ART: Record<HomeServiceIllustrationKey, React.ComponentType<{ width: number; height: number }>> = {
	emergency: EmergencyArt,
	ancillary: AncillaryArt,
	appointments: AppointmentsArt,
	blood: BloodBankArt,
	lab: LabArt,
	pharmacy: PharmacyArt,
	icu: IcuArt,
	ambulance: AmbulanceArt,
}

type Tile = {
	key: string
	label: string
	icon: string
	art: HomeServiceIllustrationKey
	danger?: boolean
	hint?: string
	onPress: () => void
}

function ServicesSection({ refreshToken }: Props) {
	const navigation = useNavigation<NavigationProp<AppStackParamList>>()
	const { open } = useHomeSheets()
	const appConfig = useAppConfig()
	const emergencyNumber = appConfig?.emergency_number || FALLBACK_EMERGENCY_NUMBER
	const { width } = useWindowDimensions()

	// Small square boxes (the same wide and tall). The card fills the rest of the width and spans three rows, so its gap to the side
	// boxes and to the row below is the same GAP.
	const box = Math.min(BOX, Math.floor((width - SIDE_PADDING * 2 - GAP * (COLUMNS - 1)) / COLUMNS))
	const contentWidth = width - SIDE_PADDING * 2
	const cardWidth = contentWidth - box - GAP
	const cardHeight = (box + LABEL_GAP + LABEL_HEIGHT) * 3 + GAP * 2

	const openSearch = () =>
		navigation.navigate(ROUTES.MAIN.TABS, { screen: ROUTES.MAIN.SEARCH, params: { mode: 'clinic' } })

	const sideTiles: Tile[] = [
		{
			key: 'emergency',
			label: 'Emergency',
			icon: ICONS.emergency,
			art: 'emergency',
			danger: true,
			onPress: () => void openContactUrl(telUrl(emergencyNumber)),
		},
		{
			key: 'ancillary',
			label: 'Ancillary care',
			icon: ICONS.ancillary,
			art: 'ancillary',
			hint: 'Opens ancillary care services',
			onPress: () => open('ancillary'),
		},
		{
			key: 'blood',
			label: 'Blood bank',
			icon: ICONS.bloodBank,
			art: 'blood',
			onPress: showServiceComingSoon,
		},
	]
	const rowTiles: Tile[] = [
		{
			key: 'appointments',
			label: 'Appointments',
			icon: ICONS.ancillary,
			art: 'appointments',
			onPress: openSearch,
		},
		{
			key: 'lab',
			label: 'Lab tests',
			icon: ICONS.lab,
			art: 'lab',
			onPress: () => navigation.navigate(ROUTES.STACK.LABORATORY_LIST),
		},
		{
			key: 'pharmacy',
			label: 'Pharmacy',
			icon: ICONS.pharmacy,
			art: 'pharmacy',
			onPress: () => showComingSoon(MEDICINES_SOON),
		},
		{
			key: 'icu',
			label: 'ICU care',
			icon: ICONS.icu,
			art: 'icu',
			onPress: () => navigation.navigate(ROUTES.STACK.ICU_HOSPITALS),
		},
		{
			key: 'ambulance',
			label: 'Ambulance',
			icon: ICONS.ambulance,
			art: 'ambulance',
			onPress: showServiceComingSoon,
		},
	]

	const renderTile = (t: Tile) => (
		<TouchableOpacity
			key={t.key}
			// the tile (box + label) is wider than the box so a long label fits; the negative margin keeps the box where it was
			style={[styles.tile, { width: box + GAP, marginHorizontal: -GAP / 2 }]}
			activeOpacity={0.8}
			onPress={t.onPress}
			accessibilityRole="button"
			accessibilityLabel={t.label}
			accessibilityHint={t.hint}
		>
			{/* Previous look (white tile + stroke icon, animated SOS), kept for reference:
			<AppIconTile
				size={box}
				radius={16}
				backgroundColor={t.danger ? APP_COLORS.dangerBg : APP_COLORS.surface}
				borderColor={t.danger ? '#F3C5BF' : APP_COLORS.cardBorder}
				style={[TILE_SHADOW, { height: box }]}
			>
				{t.key === 'emergency' ? (
					<SosIcon color={APP_COLORS.danger} />
				) : (
					<AppPathIcon
						d={t.icon}
						size={28}
						strokeWidth={1.8}
						color={t.danger ? APP_COLORS.danger : APP_COLORS.primary}
					/>
				)}
			</AppIconTile>
			*/}
			<AppIconTile
				size={box}
				radius={16}
				backgroundColor={HOME_ILLUSTRATION_BG[t.art].bg}
				borderColor={HOME_ILLUSTRATION_BG[t.art].border}
				style={[TILE_SHADOW, { height: box }]}
			>
				{/* Hand-drawn SVG set, replaced by the app's own artwork below:
				<HomeServiceIllustration name={t.art} size={44} />
				*/}
				{React.createElement(TILE_ART[t.art], { width: 44, height: 44 })}
			</AppIconTile>
			<AppTypography
				style={[styles.tileLabel, { width: '100%' }]}
				numberOfLines={1}
				adjustsFontSizeToFit
				minimumFontScale={0.8}
			>
				{t.label}
			</AppTypography>
		</TouchableOpacity>
	)

	return (
		<View style={styles.grid} accessibilityLabel="Find care">
			<View style={styles.topRow}>
				<HomeHeroCarousel width={cardWidth} height={cardHeight} refreshToken={refreshToken} />
				<View style={[styles.sideCol, { width: box, height: cardHeight }]}>
					{sideTiles.map((t) => renderTile(t))}
				</View>
			</View>
			<View style={styles.bottomRow}>{rowTiles.map((t) => renderTile(t))}</View>
		</View>
	)
}

export default React.memo(ServicesSection)

const styles = StyleSheet.create({
	grid: {
		paddingHorizontal: SIDE_PADDING,
		gap: GAP,
	},
	topRow: {
		flexDirection: 'row',
		justifyContent: 'space-between',
	},
	sideCol: {
		justifyContent: 'space-between',
	},
	bottomRow: {
		flexDirection: 'row',
		justifyContent: 'space-between',
	},
	tile: {
		alignItems: 'center',
		gap: LABEL_GAP,
	},
	tileLabel: {
		fontSize: 12,
		lineHeight: LABEL_HEIGHT,
		fontWeight: '700',
		color: '#000000',
		textAlign: 'center',
	},
})
