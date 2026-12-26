// src/features/onboarding/welcomeContent.ts
//
// What the Welcome screen says to a NEW account, by role (the "Welcome" design: 6.1 Patient, 6.2 Doctor, 6.3 Healthcare provider):
// the greeting in the header, then "Set up your profile" with the steps the Profile tab will ask for. Pure data and two small
// helpers, so the screen itself only draws.

import type { ComponentProps } from 'react'
import type { MaterialCommunityIcons } from '@expo/vector-icons'
import type { UserRole } from '../../context/AuthContext'

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name']

export type WelcomeVariant = 'patient' | 'doctor' | 'provider' | 'other'

export type WelcomeItem = { icon: IconName; title: string; text: string }

export type WelcomeContent = {
	variant: WelcomeVariant
	greeting: string
	subtitle: string
	/** The line under "Set up your profile". */
	intro: string
	/** The profile steps; empty for a role without a design (the list is then left out). */
	items: WelcomeItem[]
	/** "Takes about 5 minutes" line under the list; empty for none. */
	duration: string
	/** Only a patient may skip: a doctor or provider cannot take bookings or requests without a profile. */
	canSkip: boolean
}

const PATIENT_ITEMS: WelcomeItem[] = [
	{ icon: 'account-outline', title: 'Personal details', text: 'Name, date of birth and gender' },
	{ icon: 'heart-outline', title: 'Health details', text: 'Allergies, conditions and medicines' },
	{ icon: 'account-multiple-outline', title: 'Family members', text: 'Book for parents or kids in a tap' },
]

const DOCTOR_ITEMS: WelcomeItem[] = [
	{ icon: 'account-outline', title: 'Personal details', text: 'Name, photo and contact' },
	{
		icon: 'file-document-outline',
		title: 'Professional details',
		text: 'Speciality, experience and registration',
	},
	{ icon: 'hospital-building', title: 'Clinics & hours', text: 'Where you consult and when' },
]

const PROVIDER_ITEMS: WelcomeItem[] = [
	{ icon: 'account-outline', title: 'Personal details', text: 'Name, photo and contact' },
	{ icon: 'file-certificate-outline', title: 'Work & documents', text: 'Qualifications and certificates' },
	{ icon: 'clock-outline', title: 'Availability', text: 'Days, hours and area you cover' },
]

/** The first name for the greeting: "Dr. Rakesh Kumar" -> "Rakesh", so the greeting can add its own "Dr.". */
export function firstNameOf(name?: string | null): string {
	const parts = (name ?? '').trim().split(/\s+/).filter(Boolean)
	if (parts.length > 1 && /^dr\.?$/i.test(parts[0])) parts.shift()
	return parts[0] ?? ''
}

export function welcomeVariant(role?: UserRole | null): WelcomeVariant {
	if (role === 'patient') return 'patient'
	if (role === 'doctor') return 'doctor'
	// 'nurse' is the older name of a home-care provider
	if (role === 'ancillary' || role === 'nurse') return 'provider'
	return 'other'
}

export function welcomeContent(role?: UserRole | null, name?: string | null): WelcomeContent {
	const first = firstNameOf(name)
	const variant = welcomeVariant(role)
	const subtitle = 'Your account is ready.'
	switch (variant) {
		case 'patient':
			return {
				variant,
				greeting: first ? `Welcome, ${first}!` : 'Welcome!',
				subtitle,
				intro: 'A few details now make booking quicker later.',
				items: PATIENT_ITEMS,
				duration: 'Takes about 2 minutes · you can do it later',
				canSkip: true,
			}
		case 'doctor':
			return {
				variant,
				greeting: first ? `Welcome, Dr. ${first}!` : 'Welcome, Doctor!',
				subtitle,
				intro: 'Patients can find and book you once this is done.',
				items: DOCTOR_ITEMS,
				duration: 'Takes about 5 minutes',
				canSkip: false,
			}
		case 'provider':
			return {
				variant,
				greeting: first ? `Welcome, ${first}!` : 'Welcome!',
				subtitle,
				intro: 'You’ll start getting home visit requests once this is done.',
				items: PROVIDER_ITEMS,
				duration: 'Takes about 5 minutes',
				canSkip: false,
			}
		default:
			return {
				variant,
				greeting: first ? `Welcome, ${first}!` : 'Welcome!',
				subtitle,
				intro: 'Add your details to get started on KarolaHealth.',
				items: [],
				duration: '',
				canSkip: false,
			}
	}
}
