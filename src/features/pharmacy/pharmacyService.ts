// src/features/pharmacy/pharmacyService.ts
//
// The medicine calls of the ordering flow. Everything goes through our own API (/api/pharmacy/...): the backend talks to LabStack and
// picks the pharmacy, so no pharmacy or LabStack id ever reaches the app. Payment is on delivery. Backend: app/pharmacy/.

import axios from 'axios'
import ApiService from '../../services/apiService'
import { API_ENDPOINTS } from '../../constants/apiUrls'

/** The most medicines (lines) one order holds, and the most packs of one: the API refuses more. */
export const MAX_MEDICINE_LINES = 10
export const MAX_QUANTITY = 20

export type ApiDrug = {
	id: string
	name: string
	salt: string | null
	prescription_required: boolean
	not_for_sale: boolean
	pack: string | null
	mrp: number | null
	price: number | null
	/** Can be ordered: not `not_for_sale` and at least one pharmacy lists it. `price` / `mrp` can still be null: the estimate is the price. */
	sellable: boolean
}

export type ApiEstimateLine = {
	drug_id: string
	name: string
	quantity: number
	pack: string | null
	unit_price: string | null
	line_total: string | null
	mrp: string | null
	available: boolean
	needs_prescription: boolean
}

export type ApiEstimate = {
	can_order: boolean
	items: ApiEstimateLine[]
	/** Drug ids no delivering pharmacy has. */
	unavailable: string[]
	subtotal: string | null
	delivery_fee: string | null
	/** What to send back as `expected_total`; null when `can_order` is false. */
	total: string | null
	expected_delivery_by: string | null
	prescription_required: boolean
	pay_on_delivery: boolean
	/** How it would be received: 'HOME_DELIVERY' (pick up is not built yet). */
	order_type: string
	/** The pharmacy that would fill the order (chosen by the server, never by the patient). */
	pharmacy_name: string | null
}

/** One step of the order's progress, drawn as it is. `sub` and `at` are absent when empty. */
export type ApiTimelineStep = {
	key: string
	title: string
	state: 'done' | 'current' | 'upcoming'
	sub?: string
	/** When the step was reached, Indian wall-clock time ('2026-10-26T22:04:27'). */
	at?: string
}

export type ApiOrderItem = {
	drug_id: string
	name: string
	pack: string | null
	quantity: number
	unit_price: string | null
	mrp: string | null
	line_total: string | null
	needs_prescription: boolean
}

export type ApiOrder = {
	id: string
	/** placed | confirmed | packed | out_for_delivery | delivered | needs_attention | cancelled */
	status: string
	/** 'HOME_DELIVERY' (pick up is not built yet). */
	order_type: string
	/** The progress to draw, one order only (not in the list). */
	timeline?: ApiTimelineStep[]
	patient_name: string | null
	/** The pharmacy filling the order; null for an order placed before it was kept. */
	pharmacy_name: string | null
	address_line: string | null
	city: string | null
	pincode: string | null
	subtotal: string | null
	delivery_fee: string | null
	total_amount: string | null
	payment_mode: string
	payment_status: string
	/** Indian wall-clock time ('2026-12-03T10:30:00'). */
	expected_delivery_by: string | null
	tracking_link: string | null
	notes: string | null
	cancel_reason: string | null
	items: ApiOrderItem[]
	created_at: string | null
	can_cancel: boolean
}

export type PlaceOrderInput = {
	patientId?: string
	addressId: string
	lines: { drugId: string; quantity: number }[]
	expectedTotal: string
	note?: string
	/** The doctor visit the medicines were prescribed in: the server attaches that visit's prescription page. */
	appointmentId?: string | null
}

type Envelope<T> = { success?: boolean; data: T }

// The estimate is re-run while the cart changes: a failure shows inline, not as the global error dialog.
const QUIET = { skipGlobalError: true } as const

const BASE = API_ENDPOINTS.PHARMACY

export async function fetchDrug(drugId: string): Promise<ApiDrug> {
	const res = await ApiService.get<Envelope<ApiDrug>>(BASE.DRUG(drugId), QUIET)
	return res.data.data
}

/** Prices the cart at an address (the server picks the cheapest pharmacy that has everything). 409 NOT_SERVICEABLE for a pincode nobody delivers to. */
export async function fetchEstimate(
	addressId: string,
	lines: { drugId: string; quantity: number }[]
): Promise<ApiEstimate> {
	const res = await ApiService.post<Envelope<ApiEstimate>>(
		BASE.ESTIMATE,
		{
			address_id: addressId,
			order_type: 'HOME_DELIVERY',
			items: lines.map((l) => ({ drug_id: l.drugId, quantity: l.quantity })),
		},
		QUIET
	)
	return res.data.data
}

/** Places the order, pay on delivery. The server re-prices it (409 PRICE_CHANGED / UNAVAILABLE / NOT_SERVICEABLE) and attaches the visit's prescription. */
export async function placeOrder(input: PlaceOrderInput): Promise<ApiOrder> {
	const form = new FormData()
	form.append('address_id', input.addressId)
	form.append('order_type', 'HOME_DELIVERY')
	form.append('items', JSON.stringify(input.lines.map((l) => ({ drug_id: l.drugId, quantity: l.quantity }))))
	form.append('expected_total', input.expectedTotal)
	if (input.patientId) form.append('patient_id', input.patientId)
	if (input.note?.trim()) form.append('note', input.note.trim())
	if (input.appointmentId) form.append('appointment_id', input.appointmentId)
	const res = await ApiService.post<Envelope<ApiOrder>>(BASE.ORDERS, form, {
		headers: { 'Content-Type': 'multipart/form-data' },
		...QUIET,
	})
	return res.data.data
}

export async function fetchOrder(id: string): Promise<ApiOrder> {
	const res = await ApiService.get<Envelope<ApiOrder>>(`${BASE.ORDERS}/${id}`, QUIET)
	return res.data.data
}

export async function cancelOrder(id: string, reason: string | null): Promise<ApiOrder> {
	const res = await ApiService.post<Envelope<ApiOrder>>(
		`${BASE.ORDERS}/${id}/cancel`,
		{ reason: reason || undefined },
		QUIET
	)
	return res.data.data
}

/** The API's own error code ('NOT_SERVICEABLE', 'PRICE_CHANGED', 'UNAVAILABLE', ...), when it sent one. */
export function pharmacyErrorCode(e: unknown): string | null {
	if (axios.isAxiosError(e)) {
		const code = (e.response?.data as { code?: unknown } | undefined)?.code
		if (typeof code === 'string') return code
	}
	return null
}

/** A sentence for the user from a failed medicine call (our API's message when it sent one, else a generic line). */
export function pharmacyErrorMessage(e: unknown): string {
	if (axios.isAxiosError(e)) {
		if (!e.response) return 'No connection. Check your internet and try again.'
		if (e.response.status === 503) return 'The medicine service is busy right now. Please try again in a moment.'
		const data = e.response.data as { message?: string; detail?: unknown } | undefined
		if (typeof data?.message === 'string') return data.message
		if (typeof data?.detail === 'string') return data.detail
	}
	return 'Something went wrong. Please try again.'
}
