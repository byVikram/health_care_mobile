// Loads the partner's own hospital once for a form screen (with a retry).

import { useCallback, useEffect, useState } from 'react'
import { fetchMyIcuHospital, type MyIcuHospital } from '../../../services/icuService'
import { sheetErrorMessage } from '../../../components/common'

export function useMyHospital() {
	const [hospital, setHospital] = useState<MyIcuHospital | null>(null)
	const [loading, setLoading] = useState(true)
	const [loadError, setLoadError] = useState<string | null>(null)
	const [attempt, setAttempt] = useState(0)

	useEffect(() => {
		let active = true
		const load = async () => {
			try {
				const data = await fetchMyIcuHospital()
				if (active) setHospital(data)
			} catch (e) {
				if (active) setLoadError(sheetErrorMessage(e, 'Check your connection and try again.'))
			} finally {
				if (active) setLoading(false)
			}
		}
		void load()
		return () => {
			active = false
		}
	}, [attempt])

	const retry = useCallback(() => {
		setLoading(true)
		setLoadError(null)
		setAttempt((n) => n + 1)
	}, [])

	return { hospital, setHospital, loading, loadError, retry }
}
