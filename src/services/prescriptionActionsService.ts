// src/services/prescriptionActionsService.ts
//
// "Needs your action" on the Bookings tab: what a doctor prescribed (lab tests / packages and medicines) that the patient has not
// ordered yet. GET /api/patients/me/prescription-actions is the list (one row per doctor visit); the same shape for ONE booking
// comes from /me/prescription-actions/{appointment_id}, which is what a tap puts in the cart. Backend: app/patients/prescription_actions.py.
import ApiService from './apiService'
import { API_ENDPOINTS } from '../constants/apiUrls'

type Envelope<T> = { success: boolean; message?: string; data: T }

/** A prescribed test or package that is in our lab catalogue: `lab_catalogue_item_id` + `kind` open its catalogue entry. */
export interface PrescribedLabItem {
	item_name: string
	lab_catalogue_item_id: string
	kind: 'test' | 'package'
}

/** A prescribed medicine with a LabStack drug id. Doses are numbers per time of day (halves allowed); `duration_days` null = ongoing. */
export interface PrescribedMedicine {
	medicine_name: string
	labstack_drug_id: string
	dose_morning: number
	dose_afternoon: number
	dose_night: number
	food_timing: 'BEFORE_FOOD' | 'AFTER_FOOD'
	duration_days: number | null
}

export interface PrescriptionAction {
	/** The doctor visit (appointment public id): also what "View Rx" opens. */
	appointment_id: string
	doctor_name: string | null
	/** Follows "Prescribed by Dr. X ": "today" | "yesterday" | "on 5 Sep". */
	prescribed_label: string
	/** False when the doctor saved no page image: the medicines cannot be ordered from the visit (nothing to attach). */
	has_prescription_page: boolean
	/** Set only for a family member's visit. */
	patient: { public_id: string; name: string; relation?: string | null } | null
	/** What is NOT ordered yet and can go in the cart; `not_available` are names that cannot (typed by the doctor, or no longer listed). */
	lab: { items: PrescribedLabItem[]; not_available: string[] }
	medicines: { items: PrescribedMedicine[]; not_available: string[] }
}

/** The visits with something prescribed and not ordered yet, newest first. */
export const getPrescriptionActions = async (): Promise<PrescriptionAction[]> => {
	const res = await ApiService.get<Envelope<{ items: PrescriptionAction[] }>>(
		API_ENDPOINTS.PATIENT.PRESCRIPTION_ACTIONS,
		{
			// A failed list just leaves the section out: the bookings below it still load.
			skipGlobalError: true,
		}
	)
	return res.data.data.items ?? []
}

/** One booking's prescription (what is left to order), also when everything was ordered since (the lists are then empty). */
export const getPrescriptionAction = async (appointmentId: string): Promise<PrescriptionAction> => {
	const res = await ApiService.get<Envelope<PrescriptionAction>>(
		API_ENDPOINTS.PATIENT.PRESCRIPTION_ACTION(appointmentId),
		{
			skipGlobalError: true,
		}
	)
	return res.data.data
}
