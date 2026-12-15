// src/features/dashboard/components/ServiceSection.tsx
//
// Patient Home "Find care" block ("1 · Home — new icons"): four equal columns. The "Find doctors near you" card (teal gradient,
// avatar row, in-clinic panel, "Book a visit") spans three columns and three rows; Ambulance, Blood bank and ICU care sit in the
// fourth column beside it, and Lab tests, Pharmacy, Ancillary care and Emergency are the row below. Tiles are white with a hairline
// border and a soft shadow.
import React, { useEffect, useState } from 'react'
import { AccessibilityInfo, StyleSheet, TouchableOpacity, View, useWindowDimensions } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { useNavigation, type NavigationProp } from '@react-navigation/native'

import {
	AppAvatarStack,
	AppButton,
	AppHeaderBackdrop,
	AppIconTile,
	AppPathIcon,
	AppTypography,
} from '../../../components/common'
import type { AppAvatarStackItem } from '../../../components/common'
import { APP_COLORS, HEADER_TEAL, TILE_SHADOW } from '../../../config/theme'
import { ROUTES } from '../../../navigation/routes'
import type { AppStackParamList } from '../../../navigation/types'
import { showComingSoon, showServiceComingSoon } from '../../../utils/toast'
import { getDoctors } from '../../doctor/doctorService'
import { useHomeSheets } from '../HomeSheetsContext'
import { HOME_ICONS } from '../homeTheme'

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

type Tile = { key: string; label: string; icon: string; danger?: boolean; hint?: string; onPress: () => void }

function ServicesSection({ refreshToken }: Props) {
	const navigation = useNavigation<NavigationProp<AppStackParamList>>()
	const { open } = useHomeSheets()
	const { width } = useWindowDimensions()
	const [doctors, setDoctors] = useState<AppAvatarStackItem[]>([])

	// Small square boxes (the same wide and tall). The card fills the rest of the width and spans three rows, so its gap to the side
	// boxes and to the row below is the same GAP.
	const box = BOX
	const contentWidth = width - SIDE_PADDING * 2
	const cardWidth = contentWidth - box - GAP
	const cardHeight = (box + LABEL_GAP + LABEL_HEIGHT) * 3 + GAP * 2

	useEffect(() => {
		let active = true
		const load = async () => {
			try {
				const res = await getDoctors({ page: 1, limit: 4 })
				if (!active || !res?.success || !Array.isArray(res.data)) return
				setDoctors(res.data.slice(0, 4).map((d) => ({ uri: d.avatar_s3_key, name: d.name, label: d.name })))
			} catch {
				// Decorative only: the card simply shows without the avatars.
			}
		}
		void load()
		return () => {
			active = false
		}
	}, [refreshToken])

	const openSearch = () =>
		navigation.navigate(ROUTES.MAIN.TABS, { screen: ROUTES.MAIN.SEARCH, params: { mode: 'clinic' } })

	const sideTiles: Tile[] = [
		{ key: 'ambulance', label: 'Ambulance', icon: ICONS.ambulance, onPress: showServiceComingSoon },
		{ key: 'blood', label: 'Blood bank', icon: ICONS.bloodBank, onPress: showServiceComingSoon },
		{ key: 'icu', label: 'ICU care', icon: ICONS.icu, onPress: showServiceComingSoon },
	]
	const rowTiles: Tile[] = [
		{
			key: 'lab',
			label: 'Lab tests',
			icon: ICONS.lab,
			onPress: () => navigation.navigate(ROUTES.STACK.LABORATORY_LIST),
		},
		{ key: 'pharmacy', label: 'Pharmacy', icon: ICONS.pharmacy, onPress: () => showComingSoon(MEDICINES_SOON) },
		{
			key: 'ancillary',
			label: 'Ancillary care',
			icon: ICONS.ancillary,
			hint: 'Opens ancillary care services',
			onPress: () => open('ancillary'),
		},
		{ key: 'emergency', label: 'Emergency', icon: ICONS.emergency, danger: true, onPress: showServiceComingSoon },
	]

	const renderTile = (t: Tile) => (
		<TouchableOpacity
			key={t.key}
			// the tile (box + label) is wider than the box so a long label fits; the negative margin keeps the box where it was
			style={[styles.tile, { width: box + GAP * 2, marginHorizontal: -GAP }]}
			activeOpacity={0.8}
			onPress={t.onPress}
			accessibilityRole="button"
			accessibilityLabel={t.label}
			accessibilityHint={t.hint}
		>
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
				<View style={[styles.primaryCard, { width: cardWidth, height: cardHeight }]}>
					<AppHeaderBackdrop variant="teal" />
					<View style={styles.watermark} importantForAccessibility="no-hide-descendants" pointerEvents="none">
						<AppPathIcon
							d={HOME_ICONS.stethoscope}
							size={150}
							strokeWidth={1.2}
							color="rgba(255,255,255,0.1)"
						/>
					</View>
					<View style={styles.primaryHead}>
						<AppTypography style={styles.eyebrow}>CONSULT A DOCTOR</AppTypography>
						<AppTypography style={styles.primaryTitle}>{'Find doctors\nnear you'}</AppTypography>
						<AppTypography style={styles.verifiedSub}>Verified doctors · Slots open today</AppTypography>
					</View>
					{doctors.length > 0 ? (
						<View style={styles.avatars}>
							<AppAvatarStack
								items={doctors}
								size={50}
								overlap={12}
								max={4}
								borderColor={HEADER_TEAL.mid}
							/>
						</View>
					) : (
						<View style={styles.avatarGap} />
					)}
					<AppButton
						size="md"
						radius={12}
						buttonColor={APP_COLORS.surface}
						textColor="#0F5F60"
						trailingIcon="chevron-right"
						style={styles.bookButton}
						contentStyle={styles.bookButtonContent}
						labelStyle={styles.bookButtonLabel}
						onPress={openSearch}
						accessibilityLabel="Book a visit"
					>
						Book a visit
					</AppButton>
				</View>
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
	primaryCard: {
		paddingTop: 18,
		paddingHorizontal: 16,
		paddingBottom: 16,
		borderRadius: 18,
		overflow: 'hidden',
		justifyContent: 'center',
		gap: 14,
	},
	primaryHead: {
		gap: 4,
	},
	eyebrow: {
		fontSize: 11,
		lineHeight: 14,
		fontWeight: '800',
		letterSpacing: 0.88,
		color: APP_COLORS.mintAccent,
	},
	primaryTitle: {
		fontSize: 22,
		lineHeight: 27,
		fontWeight: '800',
		color: APP_COLORS.surface,
	},
	verifiedSub: {
		fontSize: 12,
		lineHeight: 16,
		color: '#CFE7E6',
	},
	avatars: {
		flexDirection: 'row',
		alignItems: 'center',
	},
	avatarGap: {
		height: 50,
	},
	watermark: {
		position: 'absolute',
		right: -28,
		bottom: 44,
	},
	bookButton: {
		marginTop: 2,
	},
	bookButtonContent: {
		height: 42,
	},
	bookButtonLabel: {
		fontSize: 14,
		fontWeight: '800',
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
