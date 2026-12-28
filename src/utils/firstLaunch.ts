import AsyncStorage from '@react-native-async-storage/async-storage'

// Set the first time the app opens and never removed: it is NOT in LOCAL_SESSION_ASYNC_KEYS (utils/localSession.ts), so logging
// out does not clear it. Only uninstalling the app does.
const SEEN_KEY = 'auth_entry_seen'

/**
 * Whether this is the very first time the app has opened on this phone (a new install). Asking marks the install as seen, so only the
 * first call, ever, returns true: the app opens on "Create your account" then, and on the login screen from then on.
 */
export async function takeFirstLaunch(): Promise<boolean> {
	try {
		if (await AsyncStorage.getItem(SEEN_KEY)) return false
		await AsyncStorage.setItem(SEEN_KEY, 'true')
		return true
	} catch {
		return false
	}
}
