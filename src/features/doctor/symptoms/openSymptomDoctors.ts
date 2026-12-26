// src/features/doctor/symptoms/openSymptomDoctors.ts
//
// What a tap on a symptom does, shared by the Symptoms page and the Consult a doctor screen: open doctor search for the speciality the
// server linked the symptom to; a symptom with no link gets the likeliest speciality (the way Home finds it); none found = the plain list.
import type { NavigationProp } from '@react-navigation/native'

import { ROUTES } from '../../../navigation/routes'
import type { AppStackParamList } from '../../../navigation/types'
import type { SymptomItem } from '../../../types/speciality'
import { resolveSpecialityForSymptom } from '../../dashboard/components/SpecialitySection'
import { getSpecialities } from '../doctorService'

export async function openSymptomDoctors(navigation: NavigationProp<AppStackParamList>, symptom: SymptomItem) {
	if (symptom.speciality_id) {
		navigation.navigate(ROUTES.STACK.DOCTOR_SEARCH, {
			specialityId: String(symptom.speciality_id),
			specialityName: symptom.speciality_label ?? undefined,
		})
		return
	}
	let specialities: Awaited<ReturnType<typeof getSpecialities>>['data'] = []
	try {
		const res = await getSpecialities()
		if (res.success && res.data) specialities = res.data
	} catch (error) {
		console.error('Error fetching specialities:', error)
	}
	const resolved = resolveSpecialityForSymptom(symptom, specialities)
	navigation.navigate(
		ROUTES.STACK.DOCTOR_SEARCH,
		resolved
			? { specialityId: String(resolved.id), specialityName: resolved.label }
			: { specialityName: symptom.speciality_label ?? undefined }
	)
}