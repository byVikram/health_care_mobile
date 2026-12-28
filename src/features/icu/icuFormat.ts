// Names, colours and short texts both sides of ICU care share.

import type { MaterialCommunityIcons } from '@expo/vector-icons'
import { APP_COLORS, TONES } from '../../config/theme'
import type { BedType, HospitalType, IcuHospital } from '../../services/icuService'

type IconName = keyof typeof MaterialCommunityIcons.glyphMap

export const BED_TYPES: BedType[] = ['general', 'cardiac', 'neonatal', 'paediatric', 'hdu', 'isolation']

export const BED_INFO: Record<BedType, { name: string; short: string; partnerHint: string; patientHint: string }> = {
	general: { name: 'General ICU', short: 'General ICU', partnerHint: 'Adult critical care', patientHint: 'Adults' },
	cardiac: { name: 'Cardiac ICU (CCU)', short: 'CCU', partnerHint: 'Heart care', patientHint: 'Heart' },
	neonatal: { name: 'Neonatal ICU (NICU)', short: 'NICU', partnerHint: 'Newborns', patientHint: 'Newborns' },
	paediatric: { name: 'Paediatric ICU (PICU)', short: 'PICU', partnerHint: 'Children', patientHint: 'Children' },
	hdu: { name: 'High dependency (HDU)', short: 'HDU', partnerHint: 'Step-down care', patientHint: 'Step-down' },
	isolation: {
		name: 'Isolation ICU',
		short: 'Isolation',
		partnerHint: 'Infectious cases',
		patientHint: 'Infections',
	},
}

export const HOSPITAL_TYPE_OPTIONS: { value: HospitalType; label: string }[] = [
	{ value: 'multispeciality', label: 'Multispeciality' },
	{ value: 'heart', label: 'Heart hospital' },
	{ value: 'children', label: "Children's hospital" },
	{ value: 'general', label: 'General hospital' },
]

export const hospitalTypeLabel = (type: HospitalType | null) =>
	HOSPITAL_TYPE_OPTIONS.find((option) => option.value === type)?.label ?? ''

export const hospitalLook = (type: HospitalType | null): { icon: IconName; tone: { bg: string; ink: string } } => {
	if (type === 'heart') return { icon: 'heart-pulse', tone: { bg: APP_COLORS.dangerBg, ink: APP_COLORS.danger } }
	if (type === 'children') return { icon: 'baby-face-outline', tone: TONES.sand }
	return { icon: 'hospital-building', tone: TONES.mint }
}

/** 3 or more free is "Available", 1–2 "Few left", none "Full". */
export const bedLevel = (free: number) => {
	if (free >= 3) return { label: 'Available', ink: APP_COLORS.success, bg: APP_COLORS.successBg }
	if (free >= 1) return { label: 'Few left', ink: APP_COLORS.warning, bg: APP_COLORS.warningBg }
	return { label: 'Full', ink: APP_COLORS.danger, bg: APP_COLORS.dangerBg }
}

/** "Updated just now", "Updated 20 min ago", "Updated 3 h ago", "Updated 2 days ago". */
export const updatedLabel = (minutes: number | null) => {
	if (minutes == null) return 'Not updated yet'
	if (minutes < 1) return 'Updated just now'
	if (minutes < 60) return `Updated ${minutes} min ago`
	const hours = Math.floor(minutes / 60)
	if (hours < 24) return `Updated ${hours} h ago`
	const days = Math.floor(hours / 24)
	return `Updated ${days} day${days > 1 ? 's' : ''} ago`
}

export const placeOf = (hospital: Pick<IcuHospital, 'area' | 'city'>) =>
	[hospital.area, hospital.city].filter(Boolean).join(', ')

export const fullAddress = (hospital: IcuHospital) =>
	[hospital.address, hospital.area, hospital.city, hospital.state].filter(Boolean).join(', ') +
	(hospital.pincode ? ` ${hospital.pincode}` : '')

/** A stored 10/11 digit number as it is read and dialled: "+91 80 4123 5678" stays in one block after the code. */
export const phoneLabel = (number: string | null) => (number ? `+91 ${number}` : '')

export const bedsFreeLabel = (count: number) => `${count} ${count === 1 ? 'bed' : 'beds'} free`
