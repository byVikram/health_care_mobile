// src/features/pharmacy/medicineBookingStore.ts
//
// Shared state for ordering medicines from a prescription (Bookings > Needs your action -> cart -> review -> success -> order). The screens are
// separate routes, so the order in progress lives in a small module-level store (the same pattern as laboratory/labBookingStore.ts) instead of
// travelling through route params. In-memory only: reset when the flow finishes and when the app restarts.
//
// The estimate (what the server priced the cart at, for this address) depends on the cart and the address: changing either clears it
// (see `set`), so Review never shows a price the cart no longer matches.

import { useSyncExternalStore } from 'react'
import { registerSessionCache } from '../../utils/sessionCache'
import { MAX_MEDICINE_LINES, MAX_QUANTITY, type ApiEstimate, type ApiOrder } from './pharmacyService'

export type MedicineLine = {
	drugId: string
	name: string
	/** "strip of 10": how it is packed, when known. */
	pack: string | null
	quantity: number
}

/** How the order is received: at the door, or collected at a pharmacy (not built yet: the cart says so and cannot continue). */
export type PharmacyWhere = 'delivery' | 'pickup'

export type MedicineBookingState = {
	/** Home delivery (the default) or pick up. */
	where: PharmacyWhere
	lines: MedicineLine[]
	/** The doctor visit these medicines were prescribed in: the server attaches that visit's prescription page. */
	appointmentId: string | null
	/** Who wrote that prescription and when, for the "Prescription attached" card: "Dr. Ananya Rao", "on 8 Dec". */
	doctorName: string | null
	prescribedLabel: string
	/** The server holds that visit's prescription page (so "attached" is true); false for a visit the doctor saved no page for. */
	prescriptionPage: boolean
	/** 'self' or a family member's public id (a prescription is for one person). */
	patientKey: string
	patientName: string
	patientRelation: string
	/** The patient's saved address (public id) the estimate is checked against. */
	addressId: string | null
	addressTag: string
	addressLine: string
	note: string
	/** What the server priced the cart at for this address; null until it has answered. */
	estimate: ApiEstimate | null
	/** Bumped to make the cart screen ask for a fresh estimate (the price moved while ordering). */
	estimateVersion: number
	/** The order just placed (what the success screen shows). */
	order: ApiOrder | null
}

const initial = (): MedicineBookingState => ({
	where: 'delivery',
	lines: [],
	appointmentId: null,
	doctorName: null,
	prescribedLabel: '',
	prescriptionPage: false,
	patientKey: 'self',
	patientName: '',
	patientRelation: 'Self',
	addressId: null,
	addressTag: '',
	addressLine: '',
	note: '',
	estimate: null,
	estimateVersion: 0,
	order: null,
})

let state: MedicineBookingState = initial()
const listeners = new Set<() => void>()

const emit = () => listeners.forEach((l) => l())

const subscribe = (l: () => void) => {
	listeners.add(l)
	return () => {
		listeners.delete(l)
	}
}

const getState = () => state

export const clampQuantity = (n: number) => Math.min(MAX_QUANTITY, Math.max(1, Math.round(n) || 1))

export const medicineBooking = {
	get: getState,
	set(patch: Partial<MedicineBookingState>) {
		const invalidates =
			(patch.lines !== undefined && patch.lines !== state.lines) ||
			(patch.addressId !== undefined && patch.addressId !== state.addressId)
		state = { ...state, ...(invalidates ? { estimate: null } : {}), ...patch }
		emit()
	},
	/** Back to an empty cart. */
	reset() {
		state = initial()
		emit()
	},
	/** The cart for one prescription: replaces whatever was in it. Who it is for and where is kept (the address) or set (the patient). */
	fill(input: {
		appointmentId: string
		patientKey: string
		lines: MedicineLine[]
		doctorName?: string | null
		prescribedLabel?: string
		prescriptionPage?: boolean
	}) {
		const { addressId, addressTag, addressLine } = state
		const samePatient = state.patientKey === input.patientKey
		state = {
			...initial(),
			addressId,
			addressTag,
			addressLine,
			appointmentId: input.appointmentId,
			doctorName: input.doctorName ?? null,
			prescribedLabel: input.prescribedLabel ?? '',
			prescriptionPage: input.prescriptionPage ?? false,
			patientKey: input.patientKey,
			...(samePatient ? { patientName: state.patientName, patientRelation: state.patientRelation } : {}),
			lines: input.lines.slice(0, MAX_MEDICINE_LINES),
		}
		emit()
	},
	setQuantity(drugId: string, quantity: number) {
		if (quantity <= 0) {
			medicineBooking.removeLine(drugId)
			return
		}
		medicineBooking.set({
			lines: state.lines.map((l) => (l.drugId === drugId ? { ...l, quantity: clampQuantity(quantity) } : l)),
		})
	},
	removeLine(drugId: string) {
		medicineBooking.set({ lines: state.lines.filter((l) => l.drugId !== drugId) })
	},
	/** The price moved or a medicine went while ordering: ask for a new estimate. */
	refreshEstimate() {
		state = { ...state, estimate: null, estimateVersion: state.estimateVersion + 1 }
		emit()
	},
}

// The order holds the patient's name, address and medicines: clear it on logout like the other per-user caches.
registerSessionCache(() => medicineBooking.reset())

export function useMedicineBooking() {
	return useSyncExternalStore(subscribe, getState, getState)
}
