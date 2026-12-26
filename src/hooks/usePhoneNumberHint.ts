import { useEffect, useRef } from 'react'
import { NativeModules, Platform } from 'react-native'
import { useAppReady } from '../context/AppReadyContext'

type PhoneHintModule = { request: () => Promise<string | null> }

/** "+91 98765-43210" -> "9876543210" (the app's mobile fields hold the 10 national digits). */
const toTenDigits = (raw: string) => raw.replace(/\D/g, '').slice(-10)

/**
 * Android's Phone Number Hint: once, when the screen opens, a system sheet offers the numbers on the device. Picking one calls
 * `onPick` with the 10 digits; dismissing it, no SIM, or no Play Services does nothing (the user types the number as before).
 * Needs the native module from plugins/withPhoneHint.js, so it is a no-op on iOS and in a build made without it.
 */
export function usePhoneNumberHint(onPick: (mobile: string) => void, enabled = true) {
	const onPickRef = useRef(onPick)
	// eslint-disable-next-line react-hooks/refs
	onPickRef.current = onPick

	// Screens mount behind the splash: asking then would show the sheet over the splash, not over the form
	const appReady = useAppReady()

	useEffect(() => {
		const native = NativeModules.PhoneHint as PhoneHintModule | undefined
		if (!enabled || !appReady || Platform.OS !== 'android' || !native) return
		let active = true
		const ask = async () => {
			try {
				const raw = await native.request()
				const mobile = raw ? toTenDigits(raw) : ''
				if (active && mobile.length === 10) onPickRef.current(mobile)
			} catch {
				// no hint available: the user types the number
			}
		}
		void ask()
		return () => {
			active = false
		}
	}, [enabled, appReady])
}
