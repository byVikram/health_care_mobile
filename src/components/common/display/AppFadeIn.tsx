import React, { useEffect, useState } from 'react'
import { AccessibilityInfo, Animated, Easing, type StyleProp, type ViewStyle } from 'react-native'

export interface AppFadeInProps {
	children: React.ReactNode
	/** Wait before it starts (ms). Give each item of a list a bigger one to make them come in one after another. */
	delay?: number
	/** Length of the move (ms). */
	duration?: number
	/** How far below its place it starts (px). */
	distance?: number
	/** Size it starts at (1 = no grow). */
	fromScale?: number
	style?: StyleProp<ViewStyle>
}

/**
 * Brings its content in once, when it first shows: fades in while sliding up a little and settling to full size. Runs on the native
 * driver, and does nothing but show the content when the phone's "reduce motion" setting is on.
 */
export default function AppFadeIn({
	children,
	delay = 0,
	duration = 420,
	distance = 24,
	fromScale = 0.97,
	style,
}: AppFadeInProps) {
	const [progress] = useState(() => new Animated.Value(0))

	useEffect(() => {
		let active = true
		// Starts at once, so the content never waits on the accessibility lookup; if "reduce motion" turns out to be on, it jumps to the end.
		const animation = Animated.timing(progress, {
			toValue: 1,
			duration,
			delay,
			easing: Easing.out(Easing.cubic),
			useNativeDriver: true,
		})
		animation.start()
		const skipIfReducedMotion = async () => {
			try {
				if ((await AccessibilityInfo.isReduceMotionEnabled()) && active) {
					animation.stop()
					progress.setValue(1)
				}
			} catch {
				// not known: keep animating
			}
		}
		void skipIfReducedMotion()
		return () => {
			active = false
			animation.stop()
		}
	}, [delay, duration, progress])

	return (
		<Animated.View
			style={[
				style,
				{
					opacity: progress,
					transform: [
						{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) },
						{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [fromScale, 1] }) },
					],
				},
			]}
		>
			{children}
		</Animated.View>
	)
}
