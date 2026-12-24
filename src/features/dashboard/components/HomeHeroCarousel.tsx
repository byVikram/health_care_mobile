// src/features/dashboard/components/HomeHeroCarousel.tsx
//
// The big card of the patient Home "Find care" block: four slides (find a doctor, care at home, full body checkup, video
// consult) in the shared AppCarousel, which gives the looping swipe, the 4.5s auto-play and the page dots.

import React, { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useNavigation, type NavigationProp } from '@react-navigation/native'

import {
	AppAvatarStack,
	AppButton,
	AppCarousel,
	AppHeaderBackdrop,
	AppPathIcon,
	AppTypography,
} from '../../../components/common'
import type { AppAvatarStackItem } from '../../../components/common'
import { APP_COLORS, HEADER_TEAL, TONES } from '../../../config/theme'
import { ROUTES } from '../../../navigation/routes'
import type { AppStackParamList } from '../../../navigation/types'
import { getDoctors } from '../../doctor/doctorService'
import { useHomeSheets } from '../HomeSheetsContext'
import { HOME_ICONS } from '../homeTheme'

/** The dots and their space under the card (AppCarousel). */
const DOTS_HEIGHT = 26

const SYRINGE = 'M18 2l4 4M17 7l3-3M19 9l-9.5 9.5a2 2 0 0 1-2.8 0l-1.2-1.2a2 2 0 0 1 0-2.8L15 5M9 11l4 4M6 18l-4 4'

type Slide = {
	key: 'doctor' | 'homeCare' | 'checkup' | 'video'
	/** Small caps line above the title; `badge` shows it as a filled offer tag instead. */
	eyebrow: string
	badge?: boolean
	title: string
	subtitle: string
	chips?: string[]
	cta: string
	watermark: string
	/** Soft card colours; the doctor slide has none (teal gradient). */
	tone?: { bg: string; ink: string }
}

// The prices, discount, test count and "Online now" are the design's copy: no API serves them yet.
const SLIDES: Slide[] = [
	{
		key: 'doctor',
		eyebrow: 'CONSULT A DOCTOR',
		title: 'Find doctors\nnear you',
		subtitle: 'Verified doctors · Slots open today',
		cta: 'Book a visit',
		watermark: HOME_ICONS.stethoscope,
	},
	{
		key: 'homeCare',
		eyebrow: 'CARE AT HOME',
		title: 'A nurse at\nyour doorstep',
		subtitle: 'Visits at home · From ₹199',
		chips: ['Injections', 'Dressing', 'IV drip'],
		cta: 'Explore',
		watermark: SYRINGE,
		tone: TONES.peach,
	},
	{
		key: 'checkup',
		eyebrow: 'UP TO 32% OFF',
		badge: true,
		title: 'Full body\ncheckup at home',
		subtitle: '62+ tests · Reports in 24 hrs',
		chips: ['Sugar', 'Thyroid', 'Lipids', 'Liver'],
		cta: 'Book now',
		watermark: HOME_ICONS.clipboard,
		tone: TONES.mint,
	},
	{
		key: 'video',
		eyebrow: 'VIDEO CONSULT',
		title: 'Talk to a\ndoctor now',
		subtitle: 'From ₹600 · No waiting room',
		cta: 'Start consult',
		watermark: HOME_ICONS.video,
		tone: TONES.sky,
	},
]

type Props = {
	width: number
	/** The whole block, dots included. */
	height: number
	refreshToken?: number
}

function HomeHeroCarousel({ width, height, refreshToken }: Props) {
	const navigation = useNavigation<NavigationProp<AppStackParamList>>()
	const { open } = useHomeSheets()
	const [doctors, setDoctors] = useState<AppAvatarStackItem[]>([])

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

	const openSearch = (mode: 'clinic' | 'video') =>
		navigation.navigate(ROUTES.MAIN.TABS, { screen: ROUTES.MAIN.SEARCH, params: { mode } })

	const actions: Record<Slide['key'], () => void> = {
		doctor: () => openSearch('clinic'),
		homeCare: () => open('ancillary'),
		checkup: () => navigation.navigate(ROUTES.STACK.LABORATORY_LIST),
		video: () => openSearch('video'),
	}

	const renderSlide = (slide: Slide) => {
		const { tone } = slide
		return (
			<View style={[styles.card, { height: height - DOTS_HEIGHT }, tone && { backgroundColor: tone.bg }]}>
				{tone ? <View style={styles.circle} pointerEvents="none" /> : <AppHeaderBackdrop variant="teal" />}
				<View style={styles.watermark} importantForAccessibility="no-hide-descendants" pointerEvents="none">
					<AppPathIcon
						d={slide.watermark}
						size={140}
						strokeWidth={1.2}
						color={tone ? tone.ink : APP_COLORS.surface}
					/>
				</View>

				<View style={styles.head}>
					{slide.badge ? (
						<View style={styles.badge}>
							<AppTypography style={styles.badgeText}>{slide.eyebrow}</AppTypography>
						</View>
					) : (
						<AppTypography style={[styles.eyebrow, tone && { color: tone.ink }]}>
							{slide.eyebrow}
						</AppTypography>
					)}
					<AppTypography style={[styles.title, tone && styles.titleInk]}>{slide.title}</AppTypography>
					<AppTypography style={[styles.subtitle, tone && styles.subtitleInk]}>
						{slide.subtitle}
					</AppTypography>
				</View>

				{slide.key === 'doctor' ? (
					<View style={styles.people}>
						{doctors.length > 0 ? (
							<AppAvatarStack
								items={doctors}
								size={50}
								overlap={12}
								max={4}
								borderColor={HEADER_TEAL.mid}
							/>
						) : null}
					</View>
				) : null}

				{slide.key === 'video' ? (
					<View style={styles.people}>
						{doctors.length > 0 ? (
							<AppAvatarStack
								items={doctors.slice(0, 3)}
								size={36}
								overlap={10}
								max={3}
								borderColor={TONES.sky.bg}
							/>
						) : null}
						<View style={styles.online}>
							<View style={styles.onlineDot} />
							<AppTypography style={styles.onlineText}>Online now</AppTypography>
						</View>
					</View>
				) : null}

				{slide.chips ? (
					<View style={styles.chips}>
						{slide.chips.map((chip) => (
							<View key={chip} style={styles.chip}>
								<AppTypography style={[styles.chipText, tone && { color: tone.ink }]}>
									{chip}
								</AppTypography>
							</View>
						))}
					</View>
				) : null}

				<AppButton
					size="md"
					radius={12}
					buttonColor={tone ? APP_COLORS.primary : APP_COLORS.surface}
					textColor={tone ? APP_COLORS.surface : '#0F5F60'}
					trailingIcon="chevron-right"
					contentStyle={styles.buttonContent}
					labelStyle={styles.buttonLabel}
					onPress={actions[slide.key]}
					accessibilityLabel={slide.cta}
				>
					{slide.cta}
				</AppButton>
			</View>
		)
	}

	return (
		<View style={{ width, height }}>
			<AppCarousel
				data={SLIDES}
				keyExtractor={(slide) => slide.key}
				renderItem={({ item }) => renderSlide(item)}
				itemWidth={width}
				autoPlay
				accessibilityLabel="Care options"
			/>
		</View>
	)
}

export default React.memo(HomeHeroCarousel)

const styles = StyleSheet.create({
	card: {
		padding: 16,
		borderRadius: 18,
		overflow: 'hidden',
		justifyContent: 'center',
		gap: 14,
	},
	circle: {
		position: 'absolute',
		top: -50,
		right: -40,
		width: 140,
		height: 140,
		borderRadius: 70,
		backgroundColor: 'rgba(255,255,255,0.55)',
	},
	watermark: {
		position: 'absolute',
		right: -28,
		bottom: 36,
		opacity: 0.1,
	},
	head: {
		gap: 4,
	},
	eyebrow: {
		fontSize: 11,
		lineHeight: 14,
		fontWeight: '800',
		letterSpacing: 0.88,
		color: APP_COLORS.mintAccent,
	},
	badge: {
		alignSelf: 'flex-start',
		paddingHorizontal: 8,
		paddingVertical: 2,
		borderRadius: 5,
		backgroundColor: APP_COLORS.danger,
	},
	badgeText: {
		fontSize: 10,
		lineHeight: 14,
		fontWeight: '800',
		color: APP_COLORS.surface,
	},
	title: {
		fontSize: 22,
		lineHeight: 27,
		fontWeight: '800',
		color: APP_COLORS.surface,
	},
	titleInk: {
		color: APP_COLORS.ink,
	},
	subtitle: {
		fontSize: 12,
		lineHeight: 16,
		color: '#CFE7E6',
	},
	subtitleInk: {
		color: APP_COLORS.inkMuted,
	},
	people: {
		height: 50,
		flexDirection: 'row',
		alignItems: 'center',
		gap: 8,
	},
	online: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 6,
		paddingHorizontal: 10,
		paddingVertical: 5,
		borderRadius: 9999,
		backgroundColor: APP_COLORS.successBg,
	},
	onlineDot: {
		width: 7,
		height: 7,
		borderRadius: 4,
		backgroundColor: APP_COLORS.success,
	},
	onlineText: {
		fontSize: 11,
		lineHeight: 14,
		fontWeight: '800',
		color: APP_COLORS.success,
	},
	chips: {
		flexDirection: 'row',
		flexWrap: 'wrap',
		gap: 5,
	},
	chip: {
		paddingHorizontal: 8,
		paddingVertical: 5,
		borderRadius: 9999,
		backgroundColor: APP_COLORS.surface,
	},
	chipText: {
		fontSize: 11,
		lineHeight: 14,
		fontWeight: '700',
	},
	buttonContent: {
		height: 42,
	},
	buttonLabel: {
		fontSize: 14,
		fontWeight: '800',
	},
})
