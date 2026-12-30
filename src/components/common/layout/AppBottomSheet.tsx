import React, { useEffect, useRef, useState } from 'react'
import {
	Animated,
	Easing,
	Keyboard,
	KeyboardEvent,
	LayoutChangeEvent,
	Modal,
	NativeScrollEvent,
	NativeSyntheticEvent,
	PanResponder,
	Platform,
	Pressable,
	StyleSheet,
	TouchableOpacity,
	useWindowDimensions,
	View,
} from 'react-native'
import { AppScrollView as ScrollView } from './AppScroll'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { AppTypography } from '../display/AppTypography'
import { APP_COLORS, CARD_SHADOW } from '../../../config/theme'

export type AppBottomSheetProps = {
	visible: boolean
	title: string
	onClose: () => void
	children: React.ReactNode
	maxHeightRatio?: number
	/**
	 * When false the sheet's own ScrollView is replaced with a plain View,
	 * allowing the child to own all scrolling behaviour independently.
	 * Defaults to true.
	 */
	scrollEnabled?: boolean
	footer?: React.ReactNode
	/** Optional 13/18 muted line under the title. */
	subtitle?: string
	/** Optional node in the header, just before the close button (e.g. a "Clear all" text button). */
	headerRight?: React.ReactNode
	/** When set, shows a chevron-left button before the title (e.g. step back inside the sheet). */
	onBack?: () => void
	/** Accessibility label for the back button. Defaults to "Back". */
	backAccessibilityLabel?: string
	/** Bottom border under the header. Defaults to true (existing behaviour); design sheets use false. */
	showHeaderDivider?: boolean
	/**
	 * 'default' keeps the existing chrome. 'modern' applies the KarolaHealth design: APP_COLORS.scrim
	 * backdrop, 40x4 APP_COLORS.divider handle, 18/26 700 APP_COLORS.ink title, APP_COLORS.ink close icon, APP_COLORS shadow.
	 */
	appearance?: 'default' | 'modern'
	/**
	 * When false the user can't dismiss the sheet (backdrop tap, drag, Android back, close button),
	 * e.g. while a submit is in flight. The parent can still close it via `visible`. Defaults to true.
	 */
	dismissible?: boolean
	/** Hides the X in the header, for sheets that carry their own Done button. Defaults to true. */
	showCloseButton?: boolean
	/**
	 * Lazy loading: called once each time the content is scrolled to within a screenful of its bottom (again after it grows or after the
	 * user scrolls away and back), and when it is too short to scroll at all, so a list that does not fill the sheet keeps loading. The
	 * caller still guards ("already loading", "nothing more"): this only stops it being asked on every scroll event.
	 */
	onScrollNearEnd?: () => void
}

// Releasing after dragging this far down (or flicking faster than this) closes the sheet.
const DISMISS_DRAG_DISTANCE = 40
const DISMISS_DRAG_VELOCITY = 0.3
// How close to the bottom (px) the content counts as "at the end" for `onScrollNearEnd`.
const NEAR_END_DISTANCE = 240
// The least height the footer is assumed to have when the sheet sizes the content above it (one button).
const FOOTER_MIN_HEIGHT = 64
// Vertical movement before a drag is recognised, so taps on buttons inside the sheet still work.
const DRAG_START_THRESHOLD = 6
const MAX_HEIGHT_RATIO = 0.8
const OPEN_BACKDROP_MS = 220
// iOS: pulling scrollable content this far past the top (rubber-band) also closes the sheet.
const PULL_TO_DISMISS = 60
const CLOSE_MS = 200
// Keyboard lift animation. iOS passes the keyboard's own duration; Android has no "will" events.
const KEYBOARD_ANDROID_MS = 180
const KEYBOARD_FALLBACK_MS = 250
// Gap kept between the top of a keyboard-lifted sheet and the status bar.
const KEYBOARD_TOP_GAP = 8

export function AppBottomSheet({
	visible,
	title,
	onClose,
	children,
	maxHeightRatio = MAX_HEIGHT_RATIO,
	scrollEnabled = true,
	footer,
	subtitle,
	headerRight,
	onBack,
	backAccessibilityLabel = 'Back',
	showHeaderDivider = true,
	appearance = 'default',
	dismissible = true,
	showCloseButton = true,
	onScrollNearEnd,
}: AppBottomSheetProps) {
	const isModern = appearance === 'modern'
	const insets = useSafeAreaInsets()
	const { width, height } = useWindowDimensions()
	const isTablet = width >= 768
	const closedOffset = height

	// Keyboard avoidance: while the keyboard is up, a spacer under the sheet grows by `keyboardLift`
	// (animated), and the sheet's max height shrinks so it still fits between the keyboard and the
	// status bar; the content ScrollView then becomes scrollable if it no longer fits.
	// Full keyboard height while it's up (0 when hidden), for the sheet's max height.
	const [keyboardSpace, setKeyboardSpace] = useState(0)
	const keyboardLift = useRef(new Animated.Value(0)).current
	const keyboardLiftRef = useRef(0)
	const keyboardHeightRef = useRef(0)
	// Android may also resize the modal window for the keyboard; the overlay height it had with the
	// keyboard hidden lets us subtract that shrink so the sheet isn't lifted twice.
	const overlayBaseHeightRef = useRef(0)
	const overlayHeightRef = useRef(0)

	const maxSheetHeight =
		keyboardSpace > 0
			? Math.min(height * maxHeightRatio, height - keyboardSpace - insets.top - KEYBOARD_TOP_GAP)
			: height * maxHeightRatio

	const headerAndHandleHeight = 74 + (subtitle ? 18 : 0)
	// The footer's own height, measured (a banner or a second button makes it taller than one button), never less than one button.
	const [footerContentHeight, setFooterContentHeight] = useState(0)
	const footerHeight = footer ? Math.max(FOOTER_MIN_HEIGHT, footerContentHeight) : 0
	const maxScrollHeight = Math.max(
		120,
		maxSheetHeight - headerAndHandleHeight - footerHeight - insets.bottom,
	)

	const [modalVisible, setModalVisible] = useState(visible)

	const sheetTranslateY = useRef(new Animated.Value(closedOffset)).current
	const backdropOpacity = useRef(new Animated.Value(0)).current

	// Latest values for the gesture handler, which is created once.
	const sheetHeightRef = useRef(closedOffset)
	const scrollYRef = useRef(0)
	const closingRef = useRef(false)
	const onCloseRef = useRef(onClose)
	const dismissibleRef = useRef(dismissible)
	const scrollEnabledRef = useRef(scrollEnabled)
	onCloseRef.current = onClose
	dismissibleRef.current = dismissible
	scrollEnabledRef.current = scrollEnabled

	const getHiddenOffset = () => sheetHeightRef.current + insets.bottom + 24 + keyboardLiftRef.current

	const setKeyboardLift = (lift: number, duration: number) => {
		setKeyboardSpace(keyboardHeightRef.current)
		if (lift === keyboardLiftRef.current) return
		keyboardLiftRef.current = lift
		keyboardLift.stopAnimation()
		if (duration <= 0) {
			keyboardLift.setValue(lift)
			return
		}
		Animated.timing(keyboardLift, {
			toValue: lift,
			duration,
			easing: Easing.out(Easing.cubic),
			// Animates a layout height (the spacer), so it can't run on the native driver.
			useNativeDriver: false,
		}).start()
	}

	/** Keyboard height minus whatever the OS already took off the modal window (Android adjustResize). */
	const computeKeyboardLift = () => {
		const keyboardHeight = keyboardHeightRef.current
		if (keyboardHeight <= 0) return 0
		const shrink = Math.max(0, overlayBaseHeightRef.current - overlayHeightRef.current)
		return Math.max(0, Math.round(keyboardHeight - shrink))
	}

	const handleOverlayLayout = (e: LayoutChangeEvent) => {
		const overlayHeight = e.nativeEvent.layout.height
		overlayHeightRef.current = overlayHeight
		if (keyboardHeightRef.current <= 0) {
			// Max, not latest: on Android the window can shrink a moment before keyboardDidShow arrives.
			overlayBaseHeightRef.current = Math.max(overlayBaseHeightRef.current, overlayHeight)
			return
		}
		// Window resized while the keyboard is up: re-balance the lift.
		setKeyboardLift(computeKeyboardLift(), Platform.OS === 'ios' ? 0 : KEYBOARD_ANDROID_MS)
	}

	const animateSheetOpen = () => {
		closingRef.current = false
		sheetTranslateY.setValue(getHiddenOffset())
		backdropOpacity.setValue(0)

		Animated.parallel([
			Animated.spring(sheetTranslateY, {
				toValue: 0,
				useNativeDriver: true,
				damping: 22,
				stiffness: 220,
				mass: 1,
			}),
			Animated.timing(backdropOpacity, {
				toValue: 1,
				duration: OPEN_BACKDROP_MS,
				easing: Easing.out(Easing.quad),
				useNativeDriver: true,
			}),
		]).start()
	}

	/** Slide down + fade out, then unmount the modal and optionally notify the parent. */
	const closeSheet = (notifyParent: boolean) => {
		if (closingRef.current) return
		closingRef.current = true
		Keyboard.dismiss()

		Animated.parallel([
			Animated.timing(sheetTranslateY, {
				toValue: getHiddenOffset(),
				duration: CLOSE_MS,
				easing: Easing.in(Easing.quad),
				useNativeDriver: true,
			}),
			Animated.timing(backdropOpacity, {
				toValue: 0,
				duration: CLOSE_MS,
				easing: Easing.in(Easing.quad),
				useNativeDriver: true,
			}),
		]).start(({ finished }) => {
			if (!finished) return
			setModalVisible(false)
			if (notifyParent) onCloseRef.current()
		})
	}

	const requestClose = () => {
		if (!dismissibleRef.current) return
		closeSheet(true)
	}

	const resetSheetPosition = () => {
		Animated.parallel([
			Animated.spring(sheetTranslateY, {
				toValue: 0,
				useNativeDriver: true,
				damping: 22,
				stiffness: 260,
			}),
			Animated.timing(backdropOpacity, {
				toValue: 1,
				duration: 150,
				useNativeDriver: true,
			}),
		]).start()
	}

	const isDownwardDrag = (dx: number, dy: number) =>
		dy > DRAG_START_THRESHOLD && Math.abs(dy) > Math.abs(dx) * 1.2

	// Shared drag behaviour for both responders below.
	const dragHandlers = {
		onPanResponderGrant: () => {
			sheetTranslateY.stopAnimation()
			backdropOpacity.stopAnimation()
		},

		onPanResponderMove: (_: unknown, g: { dy: number }) => {
			const dy = Math.max(0, g.dy)
			sheetTranslateY.setValue(dy)
			backdropOpacity.setValue(Math.max(0, 1 - dy / Math.max(1, sheetHeightRef.current)))
		},

		onPanResponderRelease: (_: unknown, g: { dy: number; vy: number }) => {
			if (g.dy > DISMISS_DRAG_DISTANCE || g.vy > DISMISS_DRAG_VELOCITY) {
				requestClose()
			} else {
				resetSheetPosition()
			}
		},

		onPanResponderTerminate: resetSheetPosition,
		// Keep the gesture once the sheet is being dragged.
		onPanResponderTerminationRequest: () => false,
	}

	/**
	 * Handle + header: claim the touch as soon as it starts, so the drag doesn't depend on move-phase
	 * negotiation (which doesn't reliably reach the sheet on Android when nothing owns the touch yet).
	 * The back / close buttons inside the header are deeper in the tree, so they still get taps first.
	 */
	const headerPanResponder = useRef(
		PanResponder.create({
			onStartShouldSetPanResponder: () => dismissibleRef.current && !closingRef.current,
			...dragHandlers,
		}),
	).current

	/**
	 * Content: the sheet takes a downward drag away from whatever is under the finger (rows, chips,
	 * buttons) in the capture phase, while the content is scrolled to the top. With
	 * scrollEnabled={false} the child owns scrolling, so content drags are left to it.
	 */
	const contentPanResponder = useRef(
		PanResponder.create({
			onStartShouldSetPanResponder: () => false,
			onMoveShouldSetPanResponder: (_, g) =>
				dismissibleRef.current && !closingRef.current && isDownwardDrag(g.dx, g.dy),
			onMoveShouldSetPanResponderCapture: (_, g) =>
				dismissibleRef.current &&
				!closingRef.current &&
				scrollEnabledRef.current &&
				scrollYRef.current <= 0 &&
				isDownwardDrag(g.dx, g.dy),
			...dragHandlers,
		}),
	).current

	// The native ScrollView grabs vertical touches (iOS always bounces, Android intercepts whenever it
	// can scroll) and that cancels the JS drag. So the ScrollView only scrolls when the content actually
	// overflows; when it fits, the whole sheet body is free to drag.
	const [viewportHeight, setViewportHeight] = useState(0)
	const [contentHeight, setContentHeight] = useState(0)
	const contentScrollable = contentHeight > viewportHeight + 1

	// True once `onScrollNearEnd` has been called for this stretch of scrolling: it is called again when the content grows or after the
	// user has scrolled out of the end zone and back.
	const nearEndSent = useRef(false)

	const handleContentScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
		scrollYRef.current = e.nativeEvent.contentOffset.y
		if (!onScrollNearEnd) return
		const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent
		const near = contentSize.height - (contentOffset.y + layoutMeasurement.height) < NEAR_END_DISTANCE
		if (!near) nearEndSent.current = false
		else if (!nearEndSent.current) {
			nearEndSent.current = true
			onScrollNearEnd()
		}
	}

	// Scrollable content on iOS: a rubber-band pull past the top closes the sheet too.
	const handleScrollEndDrag = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
		if (Platform.OS === 'ios' && e.nativeEvent.contentOffset.y < -PULL_TO_DISMISS) {
			requestClose()
		}
	}

	useEffect(() => {
		if (visible) {
			scrollYRef.current = 0
			if (modalVisible) {
				// Still mounted (reopened mid-close): onShow won't fire again, so animate from here.
				sheetTranslateY.stopAnimation()
				backdropOpacity.stopAnimation()
				animateSheetOpen()
			} else {
				// The open animation starts from Modal's onShow, once the sheet is actually on screen.
				setModalVisible(true)
			}
			return
		}

		// Parent closed the sheet directly: animate out without calling onClose back.
		if (modalVisible) {
			closeSheet(false)
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [visible])

	// Keyboard avoidance (both platforms). Listeners live only while the modal is mounted.
	useEffect(() => {
		if (!modalVisible) {
			keyboardHeightRef.current = 0
			overlayBaseHeightRef.current = 0
			setKeyboardLift(0, 0)
			return
		}

		const handleShow = (e: KeyboardEvent) => {
			keyboardHeightRef.current = e.endCoordinates.height
			const duration = Platform.OS === 'ios' ? e.duration || KEYBOARD_FALLBACK_MS : KEYBOARD_ANDROID_MS
			setKeyboardLift(computeKeyboardLift(), duration)
		}
		const handleHide = (e?: KeyboardEvent) => {
			keyboardHeightRef.current = 0
			const duration = Platform.OS === 'ios' ? e?.duration || KEYBOARD_FALLBACK_MS : KEYBOARD_ANDROID_MS
			setKeyboardLift(0, duration)
		}

		const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow'
		const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide'
		const showSub = Keyboard.addListener(showEvent, handleShow)
		const hideSub = Keyboard.addListener(hideEvent, handleHide)

		// Keyboard already up when the sheet opens (e.g. a field on the screen behind was focused).
		const metrics = Keyboard.isVisible() ? Keyboard.metrics() : undefined
		if (metrics && metrics.height > 0) {
			keyboardHeightRef.current = metrics.height
			setKeyboardLift(computeKeyboardLift(), 0)
		}

		return () => {
			showSub.remove()
			hideSub.remove()
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [modalVisible])

	// Rotation / window resize with the keyboard hidden: re-measure the overlay's base height.
	useEffect(() => {
		if (keyboardHeightRef.current <= 0) overlayBaseHeightRef.current = 0
	}, [width, height])

	return (
		<Modal
			visible={modalVisible}
			transparent
			animationType="none"
			statusBarTranslucent
			onShow={animateSheetOpen}
			onRequestClose={requestClose}
		>
			<View
				style={[
					styles.sheetOverlay,
					isTablet && styles.sheetOverlayTablet,
				]}
				onLayout={handleOverlayLayout}
			>
				{/* Backdrop: fades with the sheet (and while dragging); tap to dismiss */}
				<Animated.View
					style={[
						StyleSheet.absoluteFill,
						styles.backdrop,
						isModern && styles.backdropModern,
						{ opacity: backdropOpacity },
					]}
				>
					<Pressable
						style={StyleSheet.absoluteFill}
						onPress={requestClose}
						accessibilityRole="button"
						accessibilityLabel="Close"
					/>
				</Animated.View>

				<Animated.View
					style={[
						styles.sheet,
						isModern && styles.sheetKh,
						isTablet && styles.sheetTablet,
						{
							maxHeight: maxSheetHeight,
							transform: [{ translateY: sheetTranslateY }],
						},
					]}
					onLayout={(e) => {
						sheetHeightRef.current = e.nativeEvent.layout.height
					}}
					{...contentPanResponder.panHandlers}
				>
					<View style={[styles.sheetBody, { maxHeight: maxSheetHeight }]}>
						{/* Drag Handle Area */}
						<View style={styles.sheetHandleHitArea} collapsable={false} {...headerPanResponder.panHandlers}>
							<View style={[styles.sheetHandle, isModern && styles.sheetHandleKh]} />
						</View>

						{/* Header Area */}
						<View
							style={[
								styles.sheetHeader,
								!showHeaderDivider && styles.sheetHeaderNoDivider,
								isModern && styles.sheetHeaderKh,
							]}
							collapsable={false}
							{...headerPanResponder.panHandlers}
						>
							{onBack && (
								<TouchableOpacity
									style={styles.sheetBackButton}
									onPress={onBack}
									activeOpacity={0.82}
									accessibilityRole="button"
									accessibilityLabel={backAccessibilityLabel}
								>
									<MaterialCommunityIcons
										name="chevron-left"
										size={24}
										color={isModern ? APP_COLORS.ink : '#64707d'}
									/>
								</TouchableOpacity>
							)}

							{subtitle ? (
								<View style={styles.sheetTitleCol}>
									<AppTypography
										variant="h4"
										style={[styles.sheetTitle, styles.sheetTitleInCol, isModern && styles.sheetTitleKh]}
										accessibilityRole="header"
									>
										{title}
									</AppTypography>
									<AppTypography style={styles.sheetSubtitle}>{subtitle}</AppTypography>
								</View>
							) : (
								<AppTypography
									variant="h4"
									style={[styles.sheetTitle, isModern && styles.sheetTitleKh]}
									accessibilityRole="header"
								>
									{title}
								</AppTypography>
							)}

							{headerRight}

							{showCloseButton && (
								<TouchableOpacity
									style={[
										styles.sheetCloseButton,
										isModern && styles.sheetCloseButtonKh,
										!dismissible && styles.sheetCloseButtonDisabled,
									]}
									onPress={requestClose}
									disabled={!dismissible}
									activeOpacity={0.82}
									accessibilityRole="button"
									accessibilityLabel="Close"
								>
									<MaterialCommunityIcons
										name="close"
										size={22}
										color={isModern ? APP_COLORS.ink : '#64707d'}
									/>
								</TouchableOpacity>
							)}
						</View>

						{/* Scrollable Content or Custom View */}
						{scrollEnabled ? (
							<ScrollView
								style={[styles.sheetScroll, { maxHeight: maxScrollHeight }]}
								showsVerticalScrollIndicator={false}
								keyboardShouldPersistTaps="handled"
								scrollEventThrottle={16}
								onScroll={handleContentScroll}
								onScrollEndDrag={handleScrollEndDrag}
								onLayout={(e) => setViewportHeight(e.nativeEvent.layout.height)}
								onContentSizeChange={(_, h) => {
									setContentHeight(h)
									// New content: the end is further away again, so the next approach asks for more.
									nearEndSent.current = false
									// Too short to scroll: the user can never reach the end, so ask for more now.
									if (
										onScrollNearEnd &&
										viewportHeight > 0 &&
										h < viewportHeight + NEAR_END_DISTANCE
									) {
										onScrollNearEnd()
									}
								}}
								scrollEnabled={contentScrollable}
								bounces={contentScrollable}
								alwaysBounceVertical={false}
								overScrollMode={contentScrollable ? 'always' : 'never'}
								contentContainerStyle={[
									styles.sheetContent,
									{
										paddingBottom: footer
											? 16
											: Math.max(insets.bottom + 16, 24),
									},
								]}
							>
								{children}
							</ScrollView>
						) : (
							<View
								style={[
									styles.sheetScroll,
									styles.sheetContent,
									{
										maxHeight: maxScrollHeight,
										paddingBottom: footer
											? 16
											: Math.max(insets.bottom + 16, 24),
									},
								]}
							>
								{children}
							</View>
						)}

						{/* Footer Area */}
						{footer && (
							<View
								style={[
									styles.sheetFooterContainer,
									isModern && styles.sheetFooterContainerKh,
									{ paddingBottom: isModern ? 20 + insets.bottom : Math.max(insets.bottom, 12) },
								]}
							>
								<View onLayout={(e) => setFooterContentHeight(Math.ceil(e.nativeEvent.layout.height))}>
									{footer}
								</View>
							</View>
						)}
					</View>
				</Animated.View>

				{/* Keyboard spacer: lifts the sheet (and its footer) above the keyboard */}
				<Animated.View style={{ height: keyboardLift }} pointerEvents="none" />
			</View>
		</Modal>
	)
}

export default AppBottomSheet

const styles = StyleSheet.create({
	sheetOverlay: {
		flex: 1,
		justifyContent: 'flex-end',
		alignItems: 'center',
	},

	backdrop: {
		backgroundColor: 'rgba(18, 28, 33, 0.38)',
	},

	backdropModern: {
		backgroundColor: APP_COLORS.scrim,
	},

	sheetOverlayTablet: {
		paddingHorizontal: 24,
		paddingBottom: 24,
	},

	sheet: {
		width: '100%',
		maxWidth: 540,
		backgroundColor: '#ffffff',
		borderTopLeftRadius: 20,
		borderTopRightRadius: 20,
		overflow: 'hidden',
		shadowColor: '#000000',
		shadowOffset: { width: 0, height: -4 },
		shadowOpacity: 0.12,
		shadowRadius: 16,
		elevation: 10,
		zIndex: 10,
		flexShrink: 1,
	},

	sheetTablet: {
		borderRadius: 22,
		maxWidth: 540,
	},

	sheetBody: {
		width: '100%',
		flexShrink: 1,
	},

	sheetHandle: {
		width: 42,
		height: 4,
		borderRadius: 2,
		backgroundColor: '#d5e4e6',
		alignSelf: 'center',
	},

	sheetHandleHitArea: {
		paddingTop: 10,
		paddingBottom: 8,
		marginBottom: 4,
	},

	sheetHeader: {
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-between',
		paddingHorizontal: 16,
		paddingBottom: 14,
		borderBottomWidth: 1,
		borderBottomColor: '#eef4f5',
	},

	sheetTitle: {
		flex: 1,
		minWidth: 0,
		color: '#172838',
		fontWeight: '700',
	},

	sheetCloseButton: {
		width: 36,
		height: 36,
		borderRadius: 18,
		alignItems: 'center',
		justifyContent: 'center',
		marginLeft: 12,
	},

	sheetKh: {
		...CARD_SHADOW,
		shadowOffset: { width: 0, height: -8 },
	},

	sheetHandleKh: {
		width: 40,
		backgroundColor: APP_COLORS.divider,
	},

	sheetHeaderNoDivider: {
		borderBottomWidth: 0,
	},

	sheetHeaderKh: {
		gap: 8,
		paddingBottom: 8,
	},

	sheetBackButton: {
		width: 44,
		height: 44,
		marginLeft: -10,
		alignItems: 'center',
		justifyContent: 'center',
	},

	sheetTitleCol: {
		flex: 1,
		minWidth: 0,
	},

	sheetTitleInCol: {
		flex: 0,
	},

	sheetTitleKh: {
		fontSize: 18,
		lineHeight: 26,
		fontWeight: '700',
		color: APP_COLORS.ink,
	},

	sheetSubtitle: {
		fontSize: 13,
		lineHeight: 18,
		color: APP_COLORS.inkMuted,
	},

	sheetCloseButtonKh: {
		width: 44,
		height: 44,
		borderRadius: 22,
		marginRight: -10,
		marginLeft: 0,
	},

	sheetCloseButtonDisabled: {
		opacity: 0.4,
	},

	sheetFooterContainerKh: {
		borderTopColor: APP_COLORS.divider,
	},

	sheetScroll: {
		flexShrink: 1,
	},

	sheetContent: {
		paddingTop: 12,
		paddingHorizontal: 16,
	},

	sheetFooterContainer: {
		paddingHorizontal: 16,
		paddingTop: 12,
		paddingBottom: 12,
		borderTopWidth: 1,
		borderTopColor: '#eef4f5',
		backgroundColor: '#ffffff',
	},
})
