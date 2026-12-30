import React, { useEffect, useRef, useState, type ComponentRef } from 'react'
import {
	Animated,
	Pressable,
	StyleSheet,
	Text,
	View,
} from 'react-native'
import { AppScrollView as ScrollView } from '../../components/common/layout/AppScroll'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { getRoles } from '../auth/authService'
import type { AuthScreenProps } from '../../navigation/types'
import { ROUTES } from '../../navigation/routes'
import { APP_COLORS, TONES } from '../../config/theme'
import { AuthFooter, AuthHero, CtaButton, ICON_PATHS, PathIcon } from '../auth/components/AuthKit'
import AppFadeIn from '../../components/common/display/AppFadeIn'
import { PROVIDER_KINDS, roleVariant, type RoleVariant } from '../auth/roleDisplay'

type Role = {
	id: string
	label: string
}

// The API returns these three; used as the fallback if the call fails.
const DEFAULT_ROLES: Role[] = [
	{ id: 'patient', label: 'Patient' },
	{ id: 'doctor', label: 'Doctor' },
	{ id: 'ancillary', label: 'Ancillary' },
	{ id: 'icu_care_partner', label: 'ICU care partner' },
]

const ROLE_CARD: Record<
	RoleVariant,
	{ title: string; description: string; tone: { bg: string; ink: string }; icon: keyof typeof ICON_PATHS }
> = {
	patient: {
		title: 'Patient',
		description: 'Doctors, lab tests and care at home for you and family',
		tone: TONES.mint,
		icon: 'person',
	},
	doctor: {
		title: 'Doctor',
		description: 'Consult patients in your clinic or on video',
		tone: TONES.sky,
		icon: 'doctor',
	},
	provider: {
		title: 'Healthcare provider',
		description: 'Nurse, physio, care attendant or rehab · home visits',
		tone: TONES.peach,
		icon: 'home',
	},
	icu: {
		title: 'ICU care partner',
		description: 'Hospitals · share how many ICU beds are free',
		tone: TONES.lilac,
		icon: 'hospital',
	},
	generic: {
		title: '',
		description: 'Create an account for your organisation',
		tone: TONES.mint,
		icon: 'person',
	},
}

/** The tick on the chosen card: pops in with a small spring each time a card is picked. */
function SelectedTick() {
	const [scale] = useState(() => new Animated.Value(0))
	useEffect(() => {
		Animated.spring(scale, { toValue: 1, friction: 5, tension: 160, useNativeDriver: true }).start()
	}, [scale])
	return (
		<Animated.View style={[styles.selTick, { transform: [{ scale }] }]}>
			<PathIcon d={ICON_PATHS.check} size={14} color={APP_COLORS.surface} strokeWidth={3} />
		</Animated.View>
	)
}

// The cards come in one after another once the screen is up: the title text first, then each card a little later than the one above.
const CARD_STAGGER_MS = 110
const CARDS_START_MS = 140

type RoleSelectionProps = AuthScreenProps<typeof ROUTES.AUTH.ROLE_SELECTION>

export default function RoleSelectionScreen({ navigation }: RoleSelectionProps) {
	// The three cards show at once from the built-in list so the screen is not empty; the server's list (real role ids) replaces it
	// when it answers, and Continue stays off until then because registration only accepts the server's ids.
	const [roles, setRoles] = useState<Role[]>(DEFAULT_ROLES)
	const [rolesState, setRolesState] = useState<'loading' | 'ready' | 'failed'>('loading')
	const [reloadKey, setReloadKey] = useState(0)
	const [selectedId, setSelectedId] = useState<string | null>(null)
	const [kind, setKind] = useState<string | null>(null)
	// "What do you do?" sits below the role cards, off screen on most phones: scroll to it when Healthcare provider is picked, and
	// show a hint while there is more below.
	const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null)
	const scrollMetrics = useRef({ y: 0, view: 0, content: 0 })
	const scrollToKinds = useRef(false)
	const [moreBelow, setMoreBelow] = useState(false)
	const updateMoreBelow = () => {
		const m = scrollMetrics.current
		setMoreBelow(m.content - (m.y + m.view) > 24)
	}

	useEffect(() => {
		let active = true
		const fetchRoles = async () => {
			try {
				const res = await getRoles({ skipGlobalError: true })
				if (!active) return
				if (!res.success || !Array.isArray(res.data) || res.data.length === 0) {
					setRolesState('failed')
					return
				}
				const next: Role[] = res.data
				setRoles(next)
				setRolesState('ready')
				// A card picked before the answer came stays picked: the same kind of role in the new list (ids can differ).
				setSelectedId((current) => {
					if (!current) return current
					const before = DEFAULT_ROLES.find((r) => r.id === current)
					if (next.some((r) => r.id === current)) return current
					const variant = before ? roleVariant(before.id, before.label) : null
					return next.find((r) => roleVariant(r.id, r.label) === variant)?.id ?? null
				})
			} catch (error) {
				console.error('Error fetching roles:', error)
				if (active) setRolesState('failed')
			}
		}
		void fetchRoles()
		return () => {
			active = false
		}
	}, [reloadKey])

	const retryRoles = () => {
		setRolesState('loading')
		setReloadKey((k) => k + 1)
	}

	// First launch: this is the only screen in the stack, so Login goes on top of it only if there is something to go back to.
	const goToLogin = () => {
		if (navigation.canGoBack()) navigation.navigate(ROUTES.AUTH.LOGIN)
		else navigation.replace(ROUTES.AUTH.LOGIN)
	}

	const selected = roles.find((r) => r.id === selectedId)
	const isProvider = !!selected && roleVariant(selected.id, selected.label) === 'provider'
	const ready = rolesState === 'ready' && !!selected && (!isProvider || !!kind)

	const handleContinue = async () => {
		if (!selected || !ready) return
		if (isProvider && kind) {
			try {
				await AsyncStorage.setItem('user_specialty', kind)
			} catch (e) {
				console.log('[RoleSelectionScreen] Failed to save specialty:', e)
			}
		}
		navigation.navigate(ROUTES.AUTH.ONBOARDING, {
			roleLabel: selected.label,
			roleId: selected.id,
			...(isProvider && kind ? { specialty: kind } : {}),
		})
	}

	return (
		<View style={styles.container}>
			<AuthHero
				title="Create your account"
				subtitle="First, tell us how you'll use Karolahealth."
				height={220}
				onBack={goToLogin}
				backLabel="Go to login"
			/>

			<View style={styles.flex}>
				<ScrollView
					ref={scrollRef}
					style={styles.flex}
					contentContainerStyle={styles.main}
					showsVerticalScrollIndicator={false}
					scrollEventThrottle={16}
					onLayout={(e) => {
						scrollMetrics.current.view = e.nativeEvent.layout.height
						updateMoreBelow()
					}}
					onContentSizeChange={(_, height) => {
						scrollMetrics.current.content = height
						updateMoreBelow()
						if (scrollToKinds.current) {
							scrollToKinds.current = false
							scrollRef.current?.scrollToEnd({ animated: true })
						}
					}}
					onScroll={(e) => {
						scrollMetrics.current.y = e.nativeEvent.contentOffset.y
						updateMoreBelow()
					}}
				>
					<AppFadeIn distance={10} fromScale={1}>
						<Text style={styles.eyebrow}>I AM A</Text>
					</AppFadeIn>

					<View accessibilityRole="radiogroup" style={styles.cards}>
						{roles.map((role, index) => {
							const variant = roleVariant(role.id, role.label)
							const card = ROLE_CARD[variant]
							const on = role.id === selectedId
							return (
								<AppFadeIn key={index} delay={CARDS_START_MS + index * CARD_STAGGER_MS} distance={28}>
									<Pressable
										onPress={() => {
											setSelectedId(role.id)
											if (variant !== 'provider') setKind(null)
											// The kinds appear below: the next size change of the content scrolls down to them.
											else if (!isProvider) scrollToKinds.current = true
										}}
										accessibilityRole="radio"
										accessibilityState={{ checked: on }}
										style={[
											styles.card,
											{
												backgroundColor: card.tone.bg,
												borderColor: on ? APP_COLORS.primary : 'transparent',
											},
											on && styles.cardOn,
										]}
									>
										<View pointerEvents="none" style={styles.cardCircle} />
										<View style={styles.cardText}>
											<Text style={styles.cardTitle}>{card.title || role.label}</Text>
											<Text style={styles.cardDesc}>{card.description}</Text>
										</View>
										<View style={styles.iconCircle}>
											<PathIcon d={ICON_PATHS[card.icon]} size={30} color={card.tone.ink} />
										</View>
										{on ? <SelectedTick /> : null}
									</Pressable>
								</AppFadeIn>
							)
						})}
					</View>

					{isProvider ? (
						<AppFadeIn style={styles.kinds} distance={14} fromScale={1} duration={300}>
							<Text style={styles.kindsTitle}>What do you do?</Text>
							<View accessibilityRole="radiogroup" style={styles.kindsRow}>
								{PROVIDER_KINDS.map((k) => {
									const on = kind === k.key
									return (
										<Pressable
											key={k.key}
											onPress={() => setKind(k.key)}
											accessibilityRole="radio"
											accessibilityState={{ checked: on }}
											style={[
												styles.chip,
												{
													backgroundColor: on ? APP_COLORS.primary : APP_COLORS.surface,
													borderColor: on ? APP_COLORS.primary : APP_COLORS.border,
												},
											]}
										>
											<Text
												style={[
													styles.chipText,
													{ color: on ? APP_COLORS.surface : APP_COLORS.ink },
												]}
											>
												{k.label}
											</Text>
										</Pressable>
									)
								})}
							</View>
						</AppFadeIn>
					) : null}
				</ScrollView>
				{isProvider && !kind && moreBelow ? (
					<Pressable
						onPress={() => scrollRef.current?.scrollToEnd({ animated: true })}
						accessibilityRole="button"
						accessibilityLabel="More options below: choose what you do"
						style={({ pressed }) => [styles.moreHint, pressed && styles.moreHintPressed]}
					>
						<Text style={styles.moreHintText}>Choose what you do</Text>
						<PathIcon d={ICON_PATHS.chevronDown} size={16} color={APP_COLORS.surface} strokeWidth={2.6} />
					</Pressable>
				) : null}
			</View>

			<AuthFooter style={styles.footer}>
				{rolesState === 'failed' ? (
					<Text style={styles.rolesFailed} onPress={retryRoles} accessibilityRole="button">
						Could not load the options. Tap to try again.
					</Text>
				) : null}
				<CtaButton label="Continue" onPress={handleContinue} disabled={!ready} />
				<Text style={styles.login}>
					Already have an account?{' '}
					<Text style={styles.loginLink} onPress={goToLogin} accessibilityRole="link">
						Log in
					</Text>
				</Text>
			</AuthFooter>
		</View>
	)
}

const styles = StyleSheet.create({
	flex: { flex: 1 },
	container: { flex: 1, backgroundColor: APP_COLORS.surface },
	main: { padding: 16, paddingTop: 20, gap: 10 },
	eyebrow: { fontSize: 13, lineHeight: 18, fontWeight: '800', letterSpacing: 0.5, color: APP_COLORS.inkMuted },
	cards: { gap: 12 },
	card: {
		minHeight: 108,
		overflow: 'hidden',
		flexDirection: 'row',
		alignItems: 'center',
		paddingVertical: 18,
		paddingLeft: 20,
		paddingRight: 18,
		borderRadius: 18,
		borderWidth: 2,
	},
	cardOn: {
		shadowColor: APP_COLORS.primary,
		shadowOffset: { width: 0, height: 6 },
		shadowOpacity: 0.2,
		shadowRadius: 16,
		elevation: 4,
	},
	cardCircle: {
		position: 'absolute',
		right: -28,
		bottom: -36,
		width: 140,
		height: 140,
		borderRadius: 70,
		backgroundColor: APP_COLORS.surface,
		opacity: 0.55,
	},
	cardText: { flex: 1, minWidth: 0, gap: 4, paddingRight: 84 },
	cardTitle: { fontSize: 19, lineHeight: 24, fontWeight: '800', color: APP_COLORS.ink },
	cardDesc: { fontSize: 13, lineHeight: 18, color: '#3D5357' },
	iconCircle: {
		position: 'absolute',
		right: 18,
		top: '50%',
		marginTop: -32,
		width: 64,
		height: 64,
		borderRadius: 32,
		backgroundColor: APP_COLORS.surface,
		alignItems: 'center',
		justifyContent: 'center',
		shadowColor: APP_COLORS.shadow,
		shadowOffset: { width: 0, height: 4 },
		shadowOpacity: 0.08,
		shadowRadius: 12,
		elevation: 2,
	},
	selTick: {
		position: 'absolute',
		right: 12,
		top: 12,
		width: 24,
		height: 24,
		borderRadius: 12,
		backgroundColor: APP_COLORS.primary,
		alignItems: 'center',
		justifyContent: 'center',
	},
	kinds: { gap: 8, paddingHorizontal: 4, paddingTop: 6 },
	kindsTitle: { fontSize: 13, lineHeight: 18, fontWeight: '800', color: APP_COLORS.ink },
	kindsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
	chip: {
		height: 40,
		paddingHorizontal: 14,
		borderRadius: 10,
		borderWidth: 1.5,
		alignItems: 'center',
		justifyContent: 'center',
	},
	chipText: { fontSize: 14, fontWeight: '700' },
	moreHint: {
		position: 'absolute',
		bottom: 12,
		alignSelf: 'center',
		flexDirection: 'row',
		alignItems: 'center',
		gap: 6,
		height: 36,
		paddingHorizontal: 16,
		borderRadius: 18,
		backgroundColor: APP_COLORS.primary,
		shadowColor: APP_COLORS.shadow,
		shadowOffset: { width: 0, height: 4 },
		shadowOpacity: 0.25,
		shadowRadius: 10,
		elevation: 6,
	},
	moreHintPressed: { opacity: 0.85 },
	moreHintText: { fontSize: 13, lineHeight: 18, fontWeight: '800', color: APP_COLORS.surface },
	footer: { paddingHorizontal: 16, borderTopColor: APP_COLORS.divider },
	rolesFailed: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: APP_COLORS.primary, textAlign: 'center' },
	login: { fontSize: 14, lineHeight: 20, color: APP_COLORS.inkMuted, textAlign: 'center' },
	loginLink: { fontWeight: '800', color: APP_COLORS.primary },
})
