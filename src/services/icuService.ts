// ICU care: the partner's own hospital (details, documents, free beds) and the hospitals patients can see.

import ApiService from './apiService'
import { API_ENDPOINTS } from '../constants/apiUrls'
import { appendFile, type PickedFile } from '../utils/pickedFile'

export type BedType = 'general' | 'cardiac' | 'neonatal' | 'paediatric' | 'hdu' | 'isolation'
export type HospitalType = 'multispeciality' | 'heart' | 'children' | 'general'

export type BedCount = { type: BedType; free: number }

export type IcuHospital = {
	id: string
	name: string
	hospital_type: HospitalType | null
	photo_url: string | null
	helpdesk_number: string | null
	alternate_number: string | null
	address: string | null
	area: string | null
	city: string | null
	state: string | null
	pincode: string | null
	latitude: number | null
	longitude: number | null
	beds: BedCount[]
	total_free: number
	ventilators_free: number
	accepting_admissions: boolean
	updated_minutes_ago: number | null
	distance_km: number | null
}

export type IcuDocumentType =
	'hospital_registration' | 'hfr_id' | 'photo_id' | 'authorisation_letter' | 'ownership_proof'

export type IcuDocument = {
	type: IcuDocumentType
	name: string
	uploaded: boolean
	status: string | null
	file_name: string | null
	url: string | null
}

export type IcuVerification = 'approved' | 'pending' | 'rejected' | 'changes_requested'

export type MyIcuHospital = IcuHospital & {
	is_complete: boolean
	verification_status: IcuVerification
	is_listed: boolean
	documents: IcuDocument[]
	bed_reminders_enabled: boolean
	registration_number: string | null
	/** YYYY-MM-DD */
	registration_expires_on: string | null
}

export type HospitalDetails = {
	name: string
	hospital_type: HospitalType
	helpdesk_number: string
	alternate_number: string | null
	address: string
	area: string
	city: string
	state: string
	pincode: string
	latitude: number
	longitude: number
}

export type AvailabilityPayload = {
	beds: Record<BedType, number>
	ventilators_free: number
	accepting_admissions: boolean
}

export type HospitalSort = 'nearest' | 'beds' | 'updated'

export type HospitalQuery = {
	search?: string
	bedTypes?: BedType[]
	ventilator?: boolean
	available?: boolean
	hospitalType?: HospitalType | null
	lat?: number | null
	lng?: number | null
	sort?: HospitalSort
	page?: number
	limit?: number
}

export type HospitalPage = { items: IcuHospital[]; total: number; pages: number }

type Envelope<T> = { data: T; meta?: { total: number; pages: number } }

export const fetchMyIcuHospital = async (): Promise<MyIcuHospital> =>
	(await ApiService.get<Envelope<MyIcuHospital>>(API_ENDPOINTS.ICU.ME, { skipGlobalError: true })).data.data

export const saveMyIcuHospital = async (details: HospitalDetails): Promise<MyIcuHospital> =>
	(
		await ApiService.put<Envelope<MyIcuHospital>>(API_ENDPOINTS.ICU.MY_HOSPITAL, details, {
			skipGlobalError: true,
		})
	).data.data

export const saveIcuAvailability = async (payload: AvailabilityPayload): Promise<MyIcuHospital> =>
	(
		await ApiService.put<Envelope<MyIcuHospital>>(API_ENDPOINTS.ICU.MY_AVAILABILITY, payload, {
			skipGlobalError: true,
		})
	).data.data

export const saveIcuRegistration = async (number: string, expiresOn: string): Promise<MyIcuHospital> =>
	(
		await ApiService.put<Envelope<MyIcuHospital>>(
			API_ENDPOINTS.ICU.MY_REGISTRATION,
			{ registration_number: number, registration_expires_on: expiresOn },
			{ skipGlobalError: true }
		)
	).data.data

export const saveIcuBedReminders = async (enabled: boolean): Promise<MyIcuHospital> =>
	(
		await ApiService.put<Envelope<MyIcuHospital>>(
			API_ENDPOINTS.ICU.MY_REMINDERS,
			{ bed_reminders_enabled: enabled },
			{ skipGlobalError: true }
		)
	).data.data

export const uploadIcuDocument = async (type: IcuDocumentType, file: PickedFile): Promise<MyIcuHospital> => {
	const form = new FormData()
	form.append('document_type', type)
	appendFile(form, 'file', file)
	const res = await ApiService.post<Envelope<MyIcuHospital>>(API_ENDPOINTS.ICU.MY_DOCUMENTS, form, {
		headers: { 'Content-Type': 'multipart/form-data' },
		skipGlobalError: true,
	})
	return res.data.data
}

export const fetchIcuHospitals = async (query: HospitalQuery): Promise<HospitalPage> => {
	const params = new URLSearchParams()
	if (query.search?.trim()) params.append('search', query.search.trim())
	query.bedTypes?.forEach((type) => params.append('bed_type', type))
	if (query.ventilator) params.append('ventilator', 'true')
	if (query.available) params.append('available', 'true')
	if (query.hospitalType) params.append('hospital_type', query.hospitalType)
	if (query.lat != null && query.lng != null) {
		params.append('lat', String(query.lat))
		params.append('lng', String(query.lng))
	}
	params.append('sort', query.sort ?? 'nearest')
	params.append('page', String(query.page ?? 1))
	params.append('limit', String(query.limit ?? 10))
	const res = await ApiService.get<Envelope<IcuHospital[]>>(`${API_ENDPOINTS.ICU.HOSPITALS}?${params.toString()}`, {
		skipGlobalError: true,
	})
	return {
		items: res.data.data,
		total: res.data.meta?.total ?? res.data.data.length,
		pages: res.data.meta?.pages ?? 1,
	}
}

export const fetchIcuHospital = async (id: string, lat?: number | null, lng?: number | null): Promise<IcuHospital> => {
	const at = lat != null && lng != null ? `?lat=${lat}&lng=${lng}` : ''
	const res = await ApiService.get<Envelope<IcuHospital>>(`${API_ENDPOINTS.ICU.HOSPITAL(id)}${at}`, {
		skipGlobalError: true,
	})
	return res.data.data
}

// The Beds screen says "Availability updated" once, after the update screen saved and went back to it.
let justSaved = false
export const markAvailabilitySaved = () => {
	justSaved = true
}
export const takeAvailabilitySaved = () => {
	const saved = justSaved
	justSaved = false
	return saved
}
