// src/components/common/inputs/AppSlidingTabs.tsx
//
// The tab toggle of a swipeable pager (Doctor search: Specialities / Symptoms, Health reads: Articles / Blogs). Drawn like
// AppSegmentedControl (mint rounded track, white raised segment), but the white pill and the label colours are driven by the pager's
// scroll offset (`scrollX`), so they follow the finger while the pages are swiped; dragging the bar itself scrubs the pages.
// Everything animated is transform / opacity, so it runs on the native driver.
//
// The caller owns the pager (a horizontal, paging Animated.ScrollView of `pageWidth`-wide pages whose onScroll writes `scrollX`).

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Animated, PanResponder, StyleSheet, TouchableOpacity, View } from 'react-native'
import { AppTypography } from '../display/AppTypography'
import { APP_COLORS } from '../../../config/theme'

const TRACK_PAD = 4
const GAP_PILL = 4

export interface AppSlidingTab<T extends string = string> {
	value: T
	label: string
}

export interface AppSlidingTabsProps<T extends string = string> {
	options: readonly AppSlidingTab<T>[]
	value: T | null
	scrollX: Animated.Value
	pageWidth: number
	onChange: (value: T) => void
	/** Pager offset (px) when a drag on the bar starts. */
	getStartOffset: () => number
	/** Move the pager to this offset (px) with no animation, while the bar is being dragged. */
	onScrub: (x: number) => void
	/** The drag ended: settle on this page index. */
	onSettle: (index: number) => void
	accessibilityLabel?: string
	/** 'pill' (default): mint track with a white raised segment. 'underline': text tabs on a hairline with a sliding bar. */
	variant?: 'pill' | 'underline'
}

export function AppSlidingTabs<T extends string = string>({
	options,
	value,
	scrollX,
	pageWidth,
	onChange,
	getStartOffset,
	onScrub,
	onSettle,
	accessibilityLabel,
	variant = 'pill',
}: AppSlidingTabsProps<T>) {
	const underline = variant === 'underline'
	const pad = underline ? 0 : TRACK_PAD
	const GAP = underline ? 0 : GAP_PILL
	const count = options.length
	const [trackW, setTrackW] = useState(0)
	const segW = Math.max(0, (trackW - pad * 2 - GAP * (count - 1)) / count)

	// Dragging the bar slides the pill, and the pages with it; letting go snaps to the nearest page (a flick carries on).
	// A tap never moves, so it still reaches the segments; only a clearly horizontal drag is claimed.
	const live = useRef({ segW, pageWidth, count, getStartOffset, onScrub, onSettle })
	useEffect(() => {
		live.current = { segW, pageWidth, count, getStartOffset, onScrub, onSettle }
	})
	const drag = useRef({ start: 0, target: 0 })
	const responder = useMemo(() => {
		const finish = (vx: number) => {
			const l = live.current
			const ratio = l.pageWidth / (l.segW + GAP)
			const projected = drag.current.target + vx * ratio * 150
			l.onSettle(Math.max(0, Math.min(l.count - 1, Math.round(projected / l.pageWidth))))
		}
		const horizontal = (_e: unknown, g: { dx: number; dy: number }) =>
			Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy)
		// eslint-disable-next-line react-hooks/refs -- the refs are only read inside touch handlers, never while rendering
		return PanResponder.create({
			onMoveShouldSetPanResponder: horizontal,
			onMoveShouldSetPanResponderCapture: horizontal,
			onPanResponderTerminationRequest: () => false,
			onPanResponderGrant: () => {
				drag.current.start = live.current.getStartOffset()
				drag.current.target = drag.current.start
			},
			onPanResponderMove: (_e, g) => {
				const l = live.current
				const ratio = l.pageWidth / (l.segW + GAP)
				const max = l.pageWidth * (l.count - 1)
				const target = Math.max(0, Math.min(max, drag.current.start + g.dx * ratio))
				drag.current.target = target
				l.onScrub(target)
			},
			onPanResponderRelease: (_e, g) => finish(g.vx),
			onPanResponderTerminate: (_e, g) => finish(g.vx),
		})
	}, [GAP])

	const translateX = scrollX.interpolate({
		inputRange: [0, pageWidth],
		outputRange: [0, segW + GAP],
		extrapolate: 'extend',
	})
	return (
		<View
			style={underline ? styles.uTrack : styles.track}
			{...responder.panHandlers}
			onLayout={(e) => setTrackW(Math.round(e.nativeEvent.layout.width))}
			accessibilityRole="tablist"
			accessibilityLabel={accessibilityLabel}
		>
			{segW > 0 && !underline && (
				<Animated.View style={[styles.pill, { width: segW, transform: [{ translateX }] }]} />
			)}
			{segW > 0 && underline && (
				<Animated.View style={[styles.uBarSlot, { width: segW, transform: [{ translateX }] }]}>
					<View style={styles.uBar} />
				</Animated.View>
			)}
			{options.map((option, index) => {
				const on = option.value === value
				// Ink label fades in as this page comes into view; the muted one fades out beneath it.
				const inkOpacity = scrollX.interpolate({
					inputRange: [(index - 1) * pageWidth, index * pageWidth, (index + 1) * pageWidth],
					outputRange: [0, 1, 0],
					extrapolate: 'clamp',
				})
				return (
					<TouchableOpacity
						key={option.value}
						style={underline ? styles.uSegment : styles.segment}
						activeOpacity={0.7}
						onPress={() => onChange(option.value)}
						accessibilityRole="tab"
						accessibilityState={{ selected: on }}
					>
						<AppTypography
							style={[underline ? styles.uText : styles.text, { color: APP_COLORS.inkMuted }]}
							numberOfLines={1}
						>
							{option.label}
						</AppTypography>
						<Animated.View style={[styles.ink, { opacity: inkOpacity }]} pointerEvents="none">
							<AppTypography
								style={[
									underline ? styles.uTextOn : styles.text,
									{ color: underline ? APP_COLORS.primary : APP_COLORS.ink },
								]}
								numberOfLines={1}
							>
								{option.label}
							</AppTypography>
						</Animated.View>
					</TouchableOpacity>
				)
			})}
		</View>
	)
}

const styles = StyleSheet.create({
	track: {
		flexDirection: 'row',
		gap: GAP_PILL,
		padding: TRACK_PAD,
		borderRadius: 12,
		backgroundColor: APP_COLORS.mint,
	},
	pill: {
		position: 'absolute',
		top: TRACK_PAD,
		left: TRACK_PAD,
		height: 40,
		borderRadius: 9,
		backgroundColor: '#FFFFFF',
		shadowColor: APP_COLORS.shadow,
		shadowOffset: { width: 0, height: 1 },
		shadowOpacity: 0.1,
		shadowRadius: 3,
		elevation: 1,
	},
	segment: { flex: 1, height: 40, alignItems: 'center', justifyContent: 'center' },
	ink: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
	text: { fontSize: 14, lineHeight: 20, fontWeight: '600' },

	// underline variant
	uTrack: {
		flexDirection: 'row',
		backgroundColor: APP_COLORS.pageBg,
		borderBottomWidth: 1,
		borderBottomColor: APP_COLORS.divider,
	},
	uBarSlot: { position: 'absolute', left: 0, bottom: -1, height: 3, paddingHorizontal: 14 },
	uBar: { flex: 1, borderTopLeftRadius: 3, borderTopRightRadius: 3, backgroundColor: APP_COLORS.primary },
	uSegment: { flex: 1, minWidth: 0, height: 48, alignItems: 'center', justifyContent: 'center' },
	uText: { fontSize: 14, fontWeight: '600', flexShrink: 0 },
	uTextOn: { fontSize: 14, fontWeight: '800', flexShrink: 0 },
})
