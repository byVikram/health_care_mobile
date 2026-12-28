// "Real-time" bed numbers: fetched when the screen is opened and again every 30 seconds while it stays in front.

import { useCallback } from 'react'
import { AppState } from 'react-native'
import { useFocusEffect } from '@react-navigation/native'

const REFRESH_MS = 30_000

/** `load` must be stable (useCallback): it runs again whenever it changes. */
export function useLiveRefresh(load: () => Promise<void>) {
	useFocusEffect(
		useCallback(() => {
			void load()
			const timer = setInterval(() => {
				if (AppState.currentState === 'active') void load()
			}, REFRESH_MS)
			return () => clearInterval(timer)
		}, [load])
	)
}
