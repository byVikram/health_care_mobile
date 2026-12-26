import type { NavigatorScreenParams } from '@react-navigation/native'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs'
import { ROUTES } from './routes'

import type { DoctorDetailData } from '../types/doctor-detail'
import type { GlanceClinic } from '../features/profile/availability/components/WeekAtAGlance'
import type { CareAiLaunch } from '../features/care-ai/careAiTypes'
import type { PendingReferral } from '../features/referrals/referralService'

export type RoleParams = {
	roleId: string
	roleLabel: string
	specialty?: string
}

export type LegalParams = { tab?: 'Terms' | 'Privacy' } | undefined

export type AuthStackParamList = {
	[ROUTES.AUTH.LOGIN]: undefined
	[ROUTES.AUTH.ROLE_SELECTION]: undefined
	[ROUTES.AUTH.ONBOARDING]: RoleParams | undefined
	[ROUTES.AUTH.REGISTER]: RoleParams | undefined
	[ROUTES.AUTH.LEGAL]: LegalParams
}

export type BookingsFilterKey = 'doctor' | 'ancillary' | 'lab' | 'medicine' | 'radiology'

export type MainTabParamList = {
	[ROUTES.MAIN.HOME]: undefined
	[ROUTES.MAIN.SEARCH]:
		| {
				mode?: 'clinic' | 'video'
				/** Which list the Search tab opens on (used once and cleared). */
				tab?: 'specialities' | 'symptoms'
				/** Set by the Home search bar: open the keyboard on arrival (the Search tab clears it). */
				focusSearch?: boolean
				/** Set by the Home search bar's mic: start listening on arrival (the Search tab clears it). */
				startVoice?: boolean
		  }
		| undefined
	[ROUTES.MAIN.PORTAL]: { filter?: BookingsFilterKey } | undefined
	[ROUTES.MAIN.PROFILE]: undefined
	[ROUTES.MAIN.EARNINGS]: undefined
	[ROUTES.MAIN.ANCILLARY]: undefined
	// `mode` only applies to segment 'all': Upcoming ('up', default) or Past ('past').
	[ROUTES.MAIN.SCHEDULE]: { segment?: 'today' | 'req' | 'all'; mode?: 'up' | 'past' } | undefined
	// Engage is Q&A only now (Requests moved to Schedule's own "req" tab) -- no segment param needed.
	[ROUTES.MAIN.ENGAGE]: undefined
}

export type VerifyAccessParams = {
	appointmentId?: string
	patientId?: string
	patientName?: string
	patientMeta?: string
	slotTime?: string
	token?: string
}

export type ConsultationParams = {
	appointmentId?: string
	appointment_id?: string
	id?: string
	patientId?: string
	patient_id?: string
	doctorID?: string
	doctor_id?: string
	patient?: Record<string, unknown>
	doctor?: Record<string, unknown>
	appointment?: Record<string, unknown>
}

export type PatientPaymentParams = {
	doctor: DoctorDetailData
	hospitalId: string
	hospitalName: string
	appointmentDate: string
	appointmentDateDisplay: string
	startTime: string
	startTimeDisplay: string
	appointmentMode: 'offline' | 'online'
	consultationTypeLabel: string
	fee: number
	/** The booking page found this visit to be a free follow-up (fee is 0): the server decides again when it is booked. */
	freeFollowup?: boolean
	referralId?: string
	consentVersionId: string
	/** Family member (patient public id) the appointment is booked for; omitted = self */
	patientId?: string
	patientName?: string
	patientRelation?: string
	/** Optional "Reason for visit" typed on the slot step; prefills pre-intake symptoms */
	reasonForVisit?: string
}

export type DoctorBookSlotParams = {
	doctor: DoctorDetailData
	hospitalId?: string
	/** The patient already picked this clinic (a "Practices at" card, next available, video) -- skip "Choose a clinic". */
	hospitalSelected?: boolean
	mode?: 'clinic' | 'video'
	referralId?: string
	/** The open referrals made to this doctor for the patient or a family member: which one the booking fulfils follows who it is for. */
	referrals?: PendingReferral[]
}

export type AppointmentConfirmedParams = {
	appointmentId: string
	doctorName: string
	doctorAvatar?: string | null
	doctorSpecialty?: string
	appointmentMode: 'clinic_visit' | 'video_call'
	dateDisplay: string
	timeDisplay: string
	/** Raw booking date / times (YYYY-MM-DD, HH:MM[:SS]) -- what "Add to calendar" builds the event from. */
	appointmentDate: string
	startTime: string
	endTime?: string | null
	hospitalName: string
	hospitalAddress?: string
	/** Clinic map position, for the Directions button (omitted/null -> address search). */
	hospitalLatitude?: number | null
	hospitalLongitude?: number | null
	patientName: string
	fee: number
	/** A free follow-up: nothing to pay (fee is 0). */
	freeFollowup?: boolean
	paymentMethodLabel: string
}

/** A service in the home-care cart (procedure or package), as shown on the booking screens. */
export type AncillaryCartItem = {
	id: string // procedure public id, or package public id when kind === 'package'
	kind: 'procedure' | 'package'
	name: string
	price: number
	mrp?: number | null
	durationMinutes?: number | null
	/** A package only: how many visits its price covers (`price` is for all of them; one visit costs price / visitCount). */
	visitCount?: number | null
}

/** Catalog -> Schedule a visit / Book now review: what is being booked (one home-care speciality at a time). */
export type AncillaryBookVisitParams = {
	serviceKey: string // speciality key, e.g. 'nursing-care'
	serviceLabel: string // e.g. 'Nursing care'
	/** Either one package, or one or more procedures -- never both (backend rule). */
	items: AncillaryCartItem[]
	/** Keep the days picked before (e.g. coming back from Review & pay or after no nurse accepted). */
	initialDates?: string[]
}

/** Schedule a visit -> Review & pay. One time for every visit, and no provider (assigned per visit later). */
export type AncillaryReviewPayParams = AncillaryBookVisitParams & {
	visits: { date: string; start_time: string; end_time: string }[]
}

/** Review & pay (Book now) -> Finding a nurse, plus what the "schedule instead" fallback needs. */
export type AncillaryServiceMatchingParams = {
	bookingId?: string
	serviceName?: string
	addressText?: string
	patientName?: string
	/** Present when opened from the Book now flow; lets the no-one-accepted state offer to schedule instead. */
	booking?: AncillaryBookVisitParams
}

export type AppStackParamList = {
	[ROUTES.STACK.LEGAL]: LegalParams
	[ROUTES.STACK.PROFILE_PERSONAL]: undefined
	[ROUTES.STACK.PROFILE_SETTINGS]: undefined
	[ROUTES.STACK.PROFILE_SECURITY]: undefined
	/** From "Your week at a glance": "Fix in weekly hours" opens that day (of that place) on the weekly tab. */
	[ROUTES.STACK.PROFILE_AVAILABILITY]: { focusDay?: number; focusPlace?: string; focusKey?: number } | undefined
	/** The clinics' weekly hours as the Availability screen holds them now (unsaved edits included). */
	[ROUTES.STACK.PROFILE_AVAILABILITY_GLANCE]: { clinics: GlanceClinic[]; unsaved?: boolean }
	[ROUTES.STACK.GO_ONLINE_PERMISSIONS]: undefined
	[ROUTES.STACK.PATIENT_HEALTH]: undefined
	[ROUTES.STACK.PATIENT_LIFESTYLE]: undefined
	[ROUTES.STACK.PATIENT_FAMILY]: undefined
	/** No memberId = add a new member. */
	[ROUTES.STACK.PATIENT_FAMILY_MEMBER]: { memberId?: string } | undefined
	[ROUTES.STACK.PATIENT_ADDRESSES]: undefined
	/** No addressId = add a new address. */
	[ROUTES.STACK.PATIENT_ADDRESS_FORM]: { addressId?: string } | undefined
	[ROUTES.STACK.DOCTOR_PROFESSIONAL]: undefined
	[ROUTES.STACK.DOCTOR_HOSPITALS]: undefined
	[ROUTES.STACK.DOCTOR_ACHIEVEMENTS]: undefined
	[ROUTES.STACK.DOCTOR_FAVOURITES]: undefined
	[ROUTES.STACK.PROVIDER_WORK]: undefined
	/** No params = the welcome screen; `scenario` opens straight into the chat summary / in-chat booking. */
	[ROUTES.STACK.CARE_AI]: CareAiLaunch | undefined
	[ROUTES.STACK.MEDICAL_RECORDS]: undefined
	[ROUTES.MAIN.TABS]: NavigatorScreenParams<MainTabParamList> | undefined
	[ROUTES.STACK.SEARCH]: undefined
	/** Every symptom (A-Z) with search: from Home's "All symptoms". A card opens doctor search for its speciality. */
	[ROUTES.STACK.DOCTOR_SEARCH]:
		| {
				query?: string
				specialityId?: string
				specialityName?: string
				mode?: 'all' | 'video' | 'clinic'
				sort?: 'rel' | 'near' | 'fee' | 'exp'
				/** Opened from Care AI: shows the "Filters set by Care AI" banner with a way back to the chat. */
				fromAi?: boolean
		  }
		| undefined
	[ROUTES.STACK.DOCTOR_DETAIL]: {
		id: string
		referralId?: string
		/** Open the booking step as soon as the doctor and the patient's referrals are loaded (a referral notification or row was tapped). */
		bookNow?: boolean
	}
	[ROUTES.STACK.DOCTOR_BOOK_SLOT]: DoctorBookSlotParams
	[ROUTES.STACK.FAVOURITE_DOCTOR]: undefined
	[ROUTES.STACK.NOTIFICATION]: undefined
	[ROUTES.STACK.CONSULTATION]: ConsultationParams | undefined
	[ROUTES.STACK.HEALTH_PROFILE]: undefined
	[ROUTES.STACK.SETTINGS]: undefined
	[ROUTES.STACK.DOCTOR_WELCOME]: undefined
	[ROUTES.STACK.WELCOME]: undefined
	[ROUTES.STACK.ACCOUNT]: undefined
	[ROUTES.STACK.RESCHEDULE_APPOINTMENT]: { appointmentId: string }
	[ROUTES.STACK.CANCEL_APPOINTMENT]: { appointmentId: string }
	[ROUTES.STACK.VISIT_SUMMARY]: { appointmentId: string }
	[ROUTES.STACK.APPOINTMENT_CONFIRMED]: AppointmentConfirmedParams
	[ROUTES.STACK.APPOINTMENT_DETAILS]: { appointmentId: string }
	[ROUTES.STACK.DOCTOR_PAST_VISIT]: {
		appointmentId: string
		kind: 'noshow' | 'referred' | 'cancelled' | 'other'
		referralId?: string
		token?: string
	}
	[ROUTES.STACK.CONSENT_FORM]: { paymentParams: Omit<PatientPaymentParams, 'consentVersionId'> }
	[ROUTES.STACK.VERIFY_ACCESS]: VerifyAccessParams | undefined
	[ROUTES.STACK.PLACE_RADIOLOGY_ORDER]: {
		radiologyId: string
		centerName?: string
		centerAddress?: string
		centerCity?: string
		centerPhone?: string
	}
	// The Lab Tests Ordering flow keeps its booking in labBookingStore (features/laboratory), not in route params.
	[ROUTES.STACK.LABORATORY_LIST]: undefined
	// fromPrescription: opened by a "Needs your action" row on Bookings, so "Add more" must open the catalogue, not go back to Bookings.
	[ROUTES.STACK.LABORATORY_SAMPLE_COLLECTION]: { fromPrescription?: boolean } | undefined
	[ROUTES.STACK.LABORATORY_BOOKING_SUMMARY]: undefined
	[ROUTES.STACK.LABORATORY_PAYMENT_SUCCESS]: undefined
	// orderId: opened from the Bookings tab (a placed order is otherwise read from labBookingStore)
	[ROUTES.STACK.LABORATORY_BOOKING_TRACKING]: { orderId?: string } | undefined
	[ROUTES.STACK.LABORATORY_REPORT]: undefined
	// The medicine order keeps its cart in medicineBookingStore (features/pharmacy), not in route params.
	[ROUTES.STACK.PHARMACY_CART]: undefined
	[ROUTES.STACK.PHARMACY_REVIEW]: undefined
	[ROUTES.STACK.PHARMACY_SUCCESS]: undefined
	// orderId: opened from the Bookings tab (a just-placed order is otherwise read from the store)
	[ROUTES.STACK.PHARMACY_ORDER]: { orderId?: string } | undefined
	//  Updated: now receives booking data
	[ROUTES.STACK.PATIENT_PAYMENT]: PatientPaymentParams | undefined
	[ROUTES.STACK.PATIENT_QUESTIONS_LIST]: { openAskModal?: boolean } | undefined
	[ROUTES.STACK.PATIENT_QUESTION_DETAIL]: { questionId?: string; question?: any } | undefined
	[ROUTES.STACK.PATIENT_MY_QUESTIONS]: undefined
	[ROUTES.STACK.PATIENT_MY_QUESTION_DETAIL]: { questionId: string; question?: any }
	[ROUTES.STACK.DOCTOR_MY_ANSWERS]: undefined
	[ROUTES.STACK.DOCTOR_MY_ANSWER_DETAIL]: { questionId: string; question?: any }
	[ROUTES.STACK.RADIOLOGY_LIST]: { scanTypeId?: number; scanTypeName?: string } | undefined
	[ROUTES.STACK.RADIOLOGY_ORDERS]: undefined
	[ROUTES.STACK.RADIOLOGY_ORDER_DETAIL]: { publicId: string; booking?: any }
	[ROUTES.STACK.RADIOLOGY_SCAN_TYPES]: undefined
	/** "6 · Communities": your groups, then every group to discover and join (Home → Communities → Explore). */
	[ROUTES.STACK.COMMUNITIES]: undefined
	[ROUTES.STACK.COMMUNITY_FORUM]: undefined
	[ROUTES.STACK.COMMUNITY_THREAD]: { threadId: string }
	[ROUTES.STACK.BLOG_LIST]: undefined
	[ROUTES.STACK.BLOG_ARTICLE]: { slug: string }
	[ROUTES.STACK.ALL_EVENTS]: undefined
	[ROUTES.STACK.EVENT_DETAILS]: { eventId: string }
	[ROUTES.STACK.PROVIDER_VISIT_DETAILS]: { visitId: string }
	[ROUTES.STACK.PROVIDER_VISIT_IN_PROGRESS]: { visitId: string }
	[ROUTES.STACK.PROVIDER_VISIT_COMPLETE]: { visitId: string }
	[ROUTES.STACK.NURSE_EARNINGS]: undefined
	[ROUTES.STACK.ANCILLARY_SERVICES]: { serviceKey: string; serviceLabel: string; updatedCart?: any[] }
	[ROUTES.STACK.ANCILLARY_BOOK_VISIT]: AncillaryBookVisitParams
	[ROUTES.STACK.ANCILLARY_REVIEW_PAY]: AncillaryReviewPayParams
	[ROUTES.STACK.ANCILLARY_BOOK_NOW_REVIEW]: AncillaryBookVisitParams
	[ROUTES.STACK.ANCILLARY_SERVICE_MATCHING]: AncillaryServiceMatchingParams
	/** Booking details for a scheduled order. */
	[ROUTES.STACK.ANCILLARY_SCHEDULED_DETAILS]: { requestId: string }
	[ROUTES.STACK.ANCILLARY_PROVIDERS]: { serviceKey: string; serviceLabel: string; procedureName?: string }
	[ROUTES.STACK.ANCILLARY_BOOKING_CART]:
		| {
				services?: any[]
		  }
		| undefined
	[ROUTES.STACK.ANCILLARY_BOOKING_SUMMARY]:
		| {
				services?: any[]
		  }
		| undefined
	[ROUTES.STACK.ANCILLARY_BOOKING_DETAILS]:
		| {
				serviceId?: string
				serviceName?: string
				description?: string
				image?: string
				price?: string
				duration?: string
				services?: any[]
		  }
		| undefined
	[ROUTES.STACK.ANCILLARY_PAYMENT]:
		| {
				bookingPayload?: any
		  }
		| undefined
	[ROUTES.STACK.ANCILLARY_PRICING_REVIEW]:
		| {
				bookingPayload?: any
		  }
		| undefined
	[ROUTES.STACK.ANCILLARY_CONFIRMATION]:
		| {
				bookingId?: string
				bookingPayload?: any
		  }
		| undefined
	[ROUTES.STACK.ANCILLARY_BOOKING_STATUS]:
		| {
				bookingId?: string
				bookingData?: any
		  }
		| undefined
	[ROUTES.STACK.ANCILLARY_TRACK_APPOINTMENT]:
		| {
				bookingId?: string
				bookingData?: any
				/** Scheduled orders: the visit (visit_public_id) to show instead of the next one. */
				visitId?: string
		  }
		| undefined
	[ROUTES.STACK.ANCILLARY_MY_BOOKINGS]: undefined
	[ROUTES.STACK.HOME_CARE_CATALOG]: { updatedCart?: any[] } | undefined
	[ROUTES.STACK.CAREGIVER_SERVICES]: undefined
	[ROUTES.STACK.CAREGIVER_TIME_CONFIG]: {
		careType: 'DAY_CARE' | 'NIGHT_CARE' | 'FULL_DAY_CARE' | 'HOURLY_CARE'
	}
	[ROUTES.STACK.LOCATION_SELECT]: undefined
}

export type RootStackParamList = AuthStackParamList & AppStackParamList
export type AppNavigationParamList = RootStackParamList & MainTabParamList

export type AuthScreenProps<T extends keyof AuthStackParamList> = NativeStackScreenProps<AuthStackParamList, T>
export type AppStackScreenProps<T extends keyof AppStackParamList> = NativeStackScreenProps<AppStackParamList, T>
export type MainTabScreenProps<T extends keyof MainTabParamList> = BottomTabScreenProps<MainTabParamList, T>
