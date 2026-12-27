// One advertisement: its picture, or its colour, with the title, description and button on top. Drawn the same way as
// on the website and in the admin preview.
import React, { useId } from 'react'
import { Image, StyleSheet, Text, TouchableOpacity, View, type StyleProp, type ViewStyle } from 'react-native'
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg'

import { APP_COLORS } from '../../../config/theme'

/** The server's six ad colours, light (behind the words) to deeper. */
export const AD_TONES = {
	mint: ['#9FD3D1', '#2B6F71'],
	sky: ['#C3DBF5', '#2463A8'],
	lilac: ['#D9CCF5', '#6A4BB5'],
	peach: ['#FBD2BC', '#B4532A'],
	sand: ['#F6DFAE', '#8A5300'],
	ink: ['#E3F2F1', '#9FD3D1'],
} as const

export type AdTone = keyof typeof AD_TONES

export type AppAdBannerProps = {
	title: string
	description?: string | null
	cta?: string | null
	tag?: string | null
	tone?: AdTone | null
	imageUrl?: string | null
	height?: number
	onPress?: () => void
	accessibilityLabel?: string
	style?: StyleProp<ViewStyle>
}

export function AppAdBanner({
	title,
	description,
	cta,
	tag,
	tone,
	imageUrl,
	height = 124,
	onPress,
	accessibilityLabel,
	style,
}: AppAdBannerProps) {
	// Gradient ids are shared across the screen, so each banner needs its own.
	const id = useId().replace(/:/g, '')
	const [from, to] = AD_TONES[tone ?? 'ink'] ?? AD_TONES.ink
	return (
		<TouchableOpacity
			activeOpacity={0.92}
			onPress={onPress}
			disabled={!onPress}
			accessibilityRole="button"
			accessibilityLabel={accessibilityLabel ?? [tag, title, description].filter(Boolean).join('. ')}
			accessibilityHint={cta ?? undefined}
			style={[styles.card, { height, backgroundColor: from }, style]}
		>
			{imageUrl ? <Image source={{ uri: imageUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
			<View style={StyleSheet.absoluteFill} importantForAccessibility="no-hide-descendants">
				<Svg width="100%" height="100%">
					<Defs>
						{imageUrl ? (
							// a light wash on the left keeps the words readable on any picture
							<LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
								<Stop offset="0" stopColor={APP_COLORS.surface} stopOpacity={0.92} />
								<Stop offset="0.6" stopColor={APP_COLORS.surface} stopOpacity={0.55} />
								<Stop offset="1" stopColor={APP_COLORS.surface} stopOpacity={0} />
							</LinearGradient>
						) : (
							<LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
								<Stop offset="0" stopColor={from} />
								<Stop offset="1" stopColor={to} />
							</LinearGradient>
						)}
					</Defs>
					<Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
					{!imageUrl && <Circle cx="96%" cy="6%" r="70" fill={APP_COLORS.surface} fillOpacity={0.35} />}
				</Svg>
			</View>
			<View style={styles.text}>
				{!!tag && (
					<Text style={styles.tag} numberOfLines={1}>
						{tag.toUpperCase()}
					</Text>
				)}
				<Text style={styles.title} numberOfLines={1}>
					{title}
				</Text>
				{!!description && (
					<Text style={styles.description} numberOfLines={1}>
						{description}
					</Text>
				)}
				{!!cta && (
					<View style={styles.cta}>
						<Text style={styles.ctaText} numberOfLines={1}>
							{cta}
						</Text>
					</View>
				)}
			</View>
		</TouchableOpacity>
	)
}

export default AppAdBanner

const styles = StyleSheet.create({
	card: { borderRadius: 12, overflow: 'hidden', justifyContent: 'center' },
	text: { width: '76%', paddingHorizontal: 16, alignItems: 'flex-start', gap: 2 },
	tag: { fontSize: 11, lineHeight: 14, fontWeight: '800', letterSpacing: 0.66, color: APP_COLORS.ink },
	title: { fontSize: 17, lineHeight: 22, fontWeight: '800', color: APP_COLORS.ink },
	description: { fontSize: 12, lineHeight: 16, color: APP_COLORS.ink },
	cta: {
		marginTop: 4,
		height: 30,
		paddingHorizontal: 14,
		borderRadius: 999,
		justifyContent: 'center',
		backgroundColor: APP_COLORS.ink,
	},
	ctaText: { fontSize: 12, fontWeight: '800', color: APP_COLORS.surface },
})
