// src/context/AuthContext.tsx
import React, { createContext, useState, useEffect, useContext, useCallback, useMemo } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { Platform } from 'react-native'
import {
	setUnauthorizedHandler,
	setStatusModalHandler,
	setTokenRefreshedHandler,
	StatusModalData,
} from '../services/apiService'
import StatusModal from '../components/common/feedback/StatusModal'
import { safeJsonParse } from '../utils/jsonUtils'
import { getMigratedItem, secureStorage } from '../utils/secureStorage'
import { purgeLocalSession } from '../utils/localSession'
import { unregisterPushToken } from '../services/pushNotificationService'
import { logout as logoutRequest } from '../features/auth/authService'
import { clearSessionCaches } from '../utils/sessionCache'
import { takeFirstLaunch } from '../utils/firstLaunch'

export type UserRole = 'doctor' | 'patient' | 'ancillary' | 'nurse' | 'icu_care_partner'

// Canonical specialty IDs from lookup_ancillary_specialties.public_id
export type AncillarySpecialty =
	| 'nursing-care'
	| 'physiotherapy'
	| 'rehab-care'
	| 'home-care'
	| 'medical-equipment'
	| string

export interface AuthUser {
	id?: string
	name: string
	email?: string
	avatar?: string
	profileCompletion?: number
}

export interface LocationData {
	address: string
	latitude: number
	longitude: number
	/** Six digits, from the geocoder or typed by the user (see utils/pincode); absent when unknown. */
	pincode?: string
	/** The fuller street address when the place came from a saved address or a search result; `address` is the short label shown in the location row. */
	line?: string
	/** From the geocoder when the location was found (automatic and "Use current location"); a place picked by hand may lack them. */
	city?: string
	state?: string
	/** GPS accuracy in metres, for an 'auto' location (the booking screens only turn an accurate fix into an address). */
	accuracy?: number
	/**
	 * How the location was found (the address's `location_method`: 'auto' is 'gps'): never show a 'manual' place as the phone's GPS position.
	 * 'auto' = found by the device's GPS (kept fresh by useAutoLocation); 'manual' = picked by the patient, never replaced automatically.
	 * Absent on a location saved before this field existed: treated as manual, so it is not replaced behind the patient's back.
	 */
	source?: 'auto' | 'manual'
	/** When an 'auto' location was last checked (ms since epoch): a refresh that comes too soon is skipped. */
	detectedAt?: number
}

/**
 * What the automatic lookup is doing. 'detecting' / 'error' only matter while there is no location yet. 'denied' (permission refused)
 * and 'off' (the phone's Location switch) stay set even when the last detected location is still shown: the patient must act, and
 * the location row says so and offers Settings (components/common/location/LocationSelector).
 */
export type LocationStatus = 'idle' | 'detecting' | 'denied' | 'off' | 'error'

export interface AuthState {
	role: UserRole | null
	user: AuthUser | null
	accessToken: string | null
	refreshToken: string | null
	notificationPromptShown: boolean
	setNotificationPromptShown: (val: boolean) => Promise<void>
	isLoading: boolean
	/** True when the app has just been installed and opened for the very first time, until someone signs in: the auth stack then opens on "Create your account". */
	isFirstLaunch: boolean

	// Ancillary specialty — persisted to AsyncStorage so it survives reload/restart
	// Format: matches lookup_ancillary_specialties.public_id (e.g. "physiotherapy", "nursing-care")
	// null = not an ancillary user, or specialty not yet loaded
	ancillarySpecialty: AncillarySpecialty | null
	setAncillarySpecialty: (specialty: AncillarySpecialty | null) => Promise<void>

	selectedHospital: string | null
	setSelectedHospital: (hospital: string) => void

	selectedHospitalId: string | null
	setSelectedHospitalId: (id: string | null) => void

	currentLocation: LocationData | null
	setCurrentLocation: (loc: LocationData | null) => void
	/** Progress of the automatic lookup (see hooks/useAutoLocation); 'idle' once there is a location and nothing needs the patient. */
	locationStatus: LocationStatus
	setLocationStatus: (status: LocationStatus) => void

	setAuth: (role: UserRole, user: AuthUser, accessToken: string, refreshToken: string, notificationPromptShown?: boolean) => Promise<void>

	updateUser: (updates: Partial<AuthUser>) => Promise<void>

	clearAuth: () => Promise<void>
}

const AuthContext = createContext<AuthState>({} as AuthState)

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
	const [role, setRole] = useState<UserRole | null>(null)
	const [user, setUser] = useState<AuthUser | null>(null)
	const [accessToken, setAccessToken] = useState<string | null>(null)
	const [refreshToken, setRefreshToken] = useState<string | null>(null)
	const [notificationPromptShown, setNotificationPromptShownState] = useState<boolean>(false)
	const [isLoading, setIsLoading] = useState(true)
	const [isFirstLaunch, setIsFirstLaunch] = useState(false)
	const [ancillarySpecialty, setAncillarySpecialtyState] = useState<AncillarySpecialty | null>(null)

	const [selectedHospital, setSelectedHospitalState] = useState<string | null>(null)
	const [selectedHospitalId, setSelectedHospitalIdState] = useState<string | null>(null)
	const [currentLocation, setCurrentLocationState] = useState<LocationData | null>(null)
	const [locationStatus, setLocationStatus] = useState<LocationStatus>('idle')
	const [statusModal, setStatusModal] = useState<StatusModalData | null>(null)

	const clearAuthState = useCallback(() => {
		// In-memory per-user caches (patient summary, ...) -- see utils/sessionCache.ts
		clearSessionCaches()
		setRole(null)
		setUser(null)
		setAccessToken(null)
		setRefreshToken(null)
		setNotificationPromptShownState(false)
		setSelectedHospitalState(null)
		setSelectedHospitalIdState(null)
		setCurrentLocationState(null)
		setLocationStatus('idle')
		setAncillarySpecialtyState(null)
	}, [])

	const setSelectedHospital = useCallback((hospital: string) => {
		setSelectedHospitalState(hospital)
	}, [])

	const setSelectedHospitalId = useCallback((id: string | null) => {
		setSelectedHospitalIdState(id)
	}, [])

	const setCurrentLocation = useCallback(async (loc: LocationData | null) => {
		// The address and coordinates are personal data: keystore, not plain AsyncStorage.
		if (loc) {
			await secureStorage.setItem('current_location', JSON.stringify(loc))
		} else {
			await secureStorage.deleteItem('current_location')
		}
		setCurrentLocationState(loc)
	}, [])

	const setNotificationPromptShown = useCallback(async (val: boolean) => {
		await AsyncStorage.setItem('notification_prompt_shown', String(val))
		setNotificationPromptShownState(val)
	}, [])

	/**
	 * Persist and update ancillary specialty in both AsyncStorage and React state.
	 * This is the source of truth for the dashboard — it must be called after
	 * the provider profile is fetched at login so specialty survives app restarts.
	 */
	const setAncillarySpecialty = useCallback(async (specialty: AncillarySpecialty | null) => {
		if (specialty) {
			await AsyncStorage.setItem('user_specialty', specialty)
		} else {
			await AsyncStorage.removeItem('user_specialty')
		}
		setAncillarySpecialtyState(specialty)
	}, [])

	useEffect(() => {
		const load = async () => {
			const savedRole = await AsyncStorage.getItem('role')
			if (__DEV__) console.log('[AuthContext] active role:', savedRole)
			const savedUser = await getMigratedItem('user')
			const token = await secureStorage.getItem('access_token')
			const refresh = await secureStorage.getItem('refresh_token')
			const nps = await AsyncStorage.getItem('notification_prompt_shown')
			const savedLocation = await getMigratedItem('current_location')
			if (__DEV__) console.log(`[AuthContext] restored session: access token ${token ? 'found' : 'MISSING'}, refresh token ${refresh ? 'found' : 'MISSING'}`)
			// Load persisted specialty (survives restarts)
			const savedSpecialty = await AsyncStorage.getItem('user_specialty')
			// Asked even when signed in, so the install is marked as seen: a later logout opens the login screen.
			const firstLaunch = await takeFirstLaunch()

			setIsFirstLaunch(firstLaunch && !token)
			setRole(savedRole as UserRole)
			setUser(safeJsonParse(savedUser, null))
			setAccessToken(token)
			setRefreshToken(refresh)
			setNotificationPromptShownState(nps === 'true')
			if (savedSpecialty) {
				setAncillarySpecialtyState(savedSpecialty as AncillarySpecialty)
			}

			if (savedLocation) {
				const saved = safeJsonParse<LocationData | null>(savedLocation, null)
				// A browser build never detects a location itself, so an automatic one saved earlier is dropped; a place the patient picked stays.
				setCurrentLocationState(Platform.OS === 'web' && saved?.source === 'auto' ? null : saved)
			}

			setIsLoading(false)
		}
		load()
	}, [])

	useEffect(() => {
		setUnauthorizedHandler(clearAuthState)
		setStatusModalHandler(setStatusModal)
		// apiService silently refreshes the access token in the background on a
		// 401 -- it already persists the new tokens to secureStorage itself,
		// this just keeps in-memory React state (accessToken/refreshToken) from
		// going stale so anything reading useAuth() directly sees the new value.
		setTokenRefreshedHandler((newAccessToken, newRefreshToken) => {
			setAccessToken(newAccessToken)
			setRefreshToken(newRefreshToken)
		})
		return () => {
			setUnauthorizedHandler(null)
			setStatusModalHandler(null)
			setTokenRefreshedHandler(null)
		}
	}, [clearAuthState])

	const setAuth = useCallback(async (
		role: UserRole,
		user: AuthUser,
		accessToken: string,
		refreshToken: string,
		nps: boolean = false
	) => {
		// A new sign-in (possibly a different user, e.g. after a forced expiry) must not start from the
		// previous user's in-memory caches.
		clearSessionCaches()
		await AsyncStorage.setItem('role', role)
		await secureStorage.setItem('user', JSON.stringify(user))
		await secureStorage.setItem('access_token', accessToken)
		await secureStorage.setItem('refresh_token', refreshToken)
		await AsyncStorage.setItem('notification_prompt_shown', String(nps))

		setRole(role)
		setUser(user)
		setAccessToken(accessToken)
		setRefreshToken(refreshToken)
		setNotificationPromptShownState(nps)
		setIsFirstLaunch(false)
	}, [])

	const updateUser = useCallback(async (updates: Partial<AuthUser>) => {
		// Read the latest user inside the updater (not a render-time closure) so two quick
		// updates don't overwrite each other.
		let nextUser: AuthUser = { name: '' } as AuthUser
		setUser((prev) => {
			nextUser = { ...((prev ?? { name: '' }) as AuthUser), ...updates }
			return nextUser
		})
		await secureStorage.setItem('user', JSON.stringify(nextUser))
	}, [])

	const clearAuth = useCallback(async () => {
		const currentRefreshToken = await secureStorage.getItem('refresh_token')
		if (currentRefreshToken) {
			// Best-effort: invalidate the refresh token server-side so this
			// device's session can't be used again after logout. Never block
			// (or fail) the local logout on this -- e.g. offline, or the token
			// was already invalid -- clearing local state below is what
			// actually matters for the user in front of the app right now.
			try {
				await logoutRequest(currentRefreshToken)
			} catch {
				// ignore
			}
		}

		await unregisterPushToken()
		await purgeLocalSession()

		clearAuthState()
	}, [clearAuthState])

	const value = useMemo<AuthState>(
		() => ({
				role,
				user,
				accessToken,
				refreshToken,
				notificationPromptShown,
				setNotificationPromptShown,
				isLoading,
				isFirstLaunch,
				ancillarySpecialty,
				setAncillarySpecialty,
				selectedHospital,
				setSelectedHospital,
				selectedHospitalId,
				setSelectedHospitalId,
				currentLocation,
				setCurrentLocation,
				locationStatus,
				setLocationStatus,
				setAuth,
				updateUser,
				clearAuth,
		}),
		[
			role, user, accessToken, refreshToken, notificationPromptShown, setNotificationPromptShown, isLoading, isFirstLaunch,
			ancillarySpecialty, setAncillarySpecialty, selectedHospital, setSelectedHospital, selectedHospitalId,
			setSelectedHospitalId, currentLocation, setCurrentLocation, locationStatus, setAuth, updateUser, clearAuth,
		]
	)

	// The one app-wide modal: showStatusModal() (services/apiService) sets `statusModal` from anywhere. A tap on the
	// backdrop counts as Cancel; the modal closes first, then the caller's handler runs.
	const closeStatusModal = (handler?: () => void) => {
		setStatusModal(null)
		handler?.()
	}

	return (
		<AuthContext.Provider value={value}>
			{children}
			<StatusModal
				visible={!!statusModal}
				status={statusModal?.status}
				title={statusModal?.title ?? ''}
				description={statusModal?.description ?? ''}
				submitText={statusModal?.submitText}
				onSubmit={() => closeStatusModal(statusModal?.onSubmit)}
				cancelText={statusModal?.cancelText}
				onCancel={() => closeStatusModal(statusModal?.onCancel)}
			/>
		</AuthContext.Provider>
	)
}

export const useAuth = () => useContext(AuthContext)

/**
 * Convenience hook for ancillary staff — returns specialty-aware labels.
 * e.g. { specialtyLabel: 'Physiotherapist', specialtyPossessive: 'Physiotherapy', specialtyId: 'physiotherapy' }
 */
export const useAncillarySpecialty = () => {
	const { ancillarySpecialty } = useContext(AuthContext)

	const specialtyId = ancillarySpecialty || 'nursing-care'

	const labelMap: Record<string, { role: string; adjective: string; icon: string }> = {
		'nursing-care':      { role: 'Nurse',            adjective: 'Nursing',        icon: 'medical-bag' },
		'physiotherapy':     { role: 'Physiotherapist',  adjective: 'Physiotherapy',  icon: 'run-fast' },
		'rehab-care':        { role: 'Rehab Therapist',  adjective: 'Rehab',          icon: 'wheelchair-accessibility' },
		'home-care':         { role: 'Care Worker',      adjective: 'Home Care',      icon: 'account-heart' },
		'medical-equipment': { role: 'Technician',       adjective: 'Equipment',      icon: 'toolbox' },
	}

	const info = labelMap[specialtyId] ?? labelMap['nursing-care']

	return {
		specialtyId,
		/** e.g. "Physiotherapist" or "Nurse" */
		roleLabel: info.role,
		/** e.g. "Physiotherapy" or "Nursing" — for "X Appointments", "X Earnings" */
		adjective: info.adjective,
		/** e.g. "Physiotherapy Appointments" */
		appointments: `${info.adjective} Appointments`,
		/** e.g. "Physiotherapy Earnings" */
		earnings: `${info.adjective} Earnings`,
		/** e.g. "Physiotherapy Booking History" */
		history: `${info.adjective} Booking History`,
		/** e.g. "Physiotherapy Orders" */
		orders: `${info.adjective} Orders`,
		icon: info.icon,
		isNursing: specialtyId === 'nursing-care',
		isPhysio: specialtyId === 'physiotherapy',
	}
}
