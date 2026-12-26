// "Your week at a glance": every place's in-clinic hours together, day by day, with the overlapping hours marked (design:
// doc_profile.html, Doctor 5e). It is opened from the Availability screen, which hands over its draft, so it follows edits that
// are not saved yet. "Fix in weekly hours" goes back to Availability on that day.

import React from 'react'
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { ROUTES } from '../../../navigation/routes'
import type { AppStackParamList } from '../../../navigation/types'
import { ProfileScreen } from '../shared/components/ProfileScreen'
import { WeekAtAGlance } from './components/WeekAtAGlance'

type Nav = NativeStackNavigationProp<AppStackParamList>

export default function AvailabilityGlancePage() {
	const navigation = useNavigation<Nav>()
	const { params } = useRoute<RouteProp<AppStackParamList, typeof ROUTES.STACK.PROFILE_AVAILABILITY_GLANCE>>()

	return (
		<ProfileScreen title="Your week at a glance" subtitle="Every place together, day by day">
			<WeekAtAGlance
				clinics={params.clinics}
				unsaved={params.unsaved}
				onFix={(day, clinicId) =>
					navigation.popTo(ROUTES.STACK.PROFILE_AVAILABILITY, {
						focusDay: day,
						focusPlace: clinicId,
						focusKey: Date.now(),
					})
				}
			/>
		</ProfileScreen>
	)
}
