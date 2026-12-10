// src/features/consultation/usePrescriptionLook.ts
//
// The configurable look of the prescription card (two colours, the footer text, the validity) as the backend's settings have it
// (GET /api/lookup/app-config -> `prescription`), so the doctor's preview and the page the doctor writes on look like the saved page.
// Until the config has answered (or when it cannot) the defaults in config/prescription.ts are used: the card never waits for it.

import { useMemo } from 'react'
import { prescriptionLookFrom, type PrescriptionLook } from '../../config/prescription'
import { useAppConfig } from '../dashboard/useHomeChromeData'

export function usePrescriptionLook(): PrescriptionLook {
	const config = useAppConfig()
	return useMemo(() => prescriptionLookFrom(config?.prescription), [config?.prescription])
}
