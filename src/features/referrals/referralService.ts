// src/features/referrals/referralService.ts
//
// React Native port of the web referralService.ts + types/referral.ts.
// Talks to the same backend endpoints (app/referrals/router.py) — no
// backend changes required.

import ApiService from '../../services/apiService'
import { API_ENDPOINTS } from '../../constants/apiUrls'

// ── Types ─────────────────────────────────────────────────────────────────

export type ReferralStatus = 'pending' | 'appointment_booked' | 'completed' | 'cancelled'

export interface ReferralDoctorBrief {
	id: string
	name: string
	avatar_s3_key?: string | null
	avatar_url?: string | null
	avatar?: string | null
	profile_picture?: string | null
	photo_url?: string | null
	image_url?: string | null
}

export interface ReferralPatientBrief {
	id: string
	name: string
	avatar_s3_key: string | null
}

export interface ReferralAppointmentBrief {
	id: string
	appointment_date: string
	start_time: string
	appointment_mode: string
	status: string
}

export interface Referral {
	id: string
	status: ReferralStatus
	notes: string | null
	created_at: string
	updated_at: string
	referring_doctor: ReferralDoctorBrief
	referred_doctor: ReferralDoctorBrief
	patient: ReferralPatientBrief
	appointment: ReferralAppointmentBrief | null
	referred_appointment: ReferralAppointmentBrief | null
}

/** An open referral of the signed-in patient or a family member (GET /api/referrals/pending): who it is for, from whom, to whom. */
export interface PendingReferral {
	id: string
	notes: string | null
	created_at: string | null
	expires_at: string
	patient: { id: string; name: string; is_family_member: boolean }
	referring_doctor: ReferralDoctorBrief
	referred_doctor: ReferralDoctorBrief
}

export interface ReferralResponse {
	success: boolean
	message: string
	data: Referral
}

export interface ReferralsListResponse {
	success: boolean
	message: string
	data: Referral[]
}

export interface CreateReferralPayload {
	appointment_id: string
	referred_doctor_id: string
	notes?: string
}

// ── Notifications ─────────────────────────────────────────────────────────

export interface AppNotification {
	id: string
	type: string
	title: string
	message: string
	reference_type: string | null
	reference_id: string | null
	redirect_type: string | null
	redirect_id: string | null
	is_read: boolean
	/** Urgent / safety alert -- pinned above its day's other notifications and always shown. */
	is_critical?: boolean
	created_at: string
}

export interface NotificationsResponse {
	success: boolean
	message: string
	data: AppNotification[]
}

export interface NotificationResponse {
	success: boolean
	message: string
	data: AppNotification
}

// ── Referral APIs ────────────────────────────────────────────────────────

export const createReferral = async (payload: CreateReferralPayload): Promise<Referral> => {
	// The refer sheet shows a failure inline, so no global error dialog on top of it.
	const res = await ApiService.post<ReferralResponse>(API_ENDPOINTS.REFERRALS.CREATE, payload, {
		skipGlobalError: true,
	})
	return res.data.data
}

/** The open referrals made for this patient and their family. A failure is not an error dialog: the callers show the rest without it. */
export const getPendingReferrals = async (): Promise<PendingReferral[]> => {
	const res = await ApiService.get<{ data: PendingReferral[] }>(API_ENDPOINTS.REFERRALS.PENDING, {
		skipGlobalError: true,
	})
	return Array.isArray(res.data?.data) ? res.data.data : []
}

/** "Dr. Meena Rao" from "Meena Rao" or "Dr. Meena Rao". */
export const drName = (name?: string | null) => {
	const trimmed = (name ?? '').trim()
	if (!trimmed) return 'your doctor'
	return /^dr\.?\s/i.test(trimmed) ? trimmed : `Dr. ${trimmed}`
}

export const getReferralsSent = async (): Promise<Referral[]> => {
	const res = await ApiService.get<ReferralsListResponse>(API_ENDPOINTS.REFERRALS.SENT)
	return res.data.data
}

export const getReferralsReceived = async (): Promise<Referral[]> => {
	const res = await ApiService.get<ReferralsListResponse>(API_ENDPOINTS.REFERRALS.RECEIVED)
	return res.data.data
}

export const getReferralDetail = async (id: string): Promise<Referral> => {
	const res = await ApiService.get<ReferralResponse>(API_ENDPOINTS.REFERRALS.DETAIL(id))
	return res.data.data
}

// ── Notification APIs ────────────────────────────────────────────────────

export const getNotifications = async (unreadOnly = false): Promise<AppNotification[]> => {
	const res = await ApiService.getWithParams<NotificationsResponse>(API_ENDPOINTS.NOTIFICATIONS.LIST, {
		unread_only: unreadOnly,
	})
	return res.data.data
}

export const markNotificationRead = async (id: string): Promise<AppNotification> => {
	const res = await ApiService.patch<NotificationResponse>(API_ENDPOINTS.NOTIFICATIONS.MARK_READ(id), {
		is_read: true,
	})
	return res.data.data
}
