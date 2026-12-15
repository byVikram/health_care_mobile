// src/features/appointment/AppointmentDetailsPage.tsx
//
// The routed appointment details screen. A patient gets the redesigned details screen (design 7 / 7a). A doctor has no details screen
// of this kind any more: the doctor's dashboard opens the consultation or the "Appointment" page itself, and a doctor who still lands
// here (a notification, an old link) is sent on to that page (booking and what happened).

import React, { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import { StackActions, useNavigation, useRoute } from '@react-navigation/native'
import type { NavigationProp, RouteProp } from '@react-navigation/native'
import { useAuth } from '../../context/AuthContext'
import { ROUTES } from '../../navigation/routes'
import type { AppStackParamList } from '../../navigation/types'
import PatientAppointmentDetails from './components/patient-details/PatientAppointmentDetails'

const SURFACE_MUTED = '#F5F8F8'

export default function AppointmentDetailsPage() {
	const navigation = useNavigation<NavigationProp<AppStackParamList>>()
	const route = useRoute<RouteProp<AppStackParamList, typeof ROUTES.STACK.APPOINTMENT_DETAILS>>()
	const { role } = useAuth()
	const appointmentId = route.params?.appointmentId ?? null
	const isDoctor = role === 'doctor'

	useEffect(() => {
		if (!isDoctor) return
		if (appointmentId) {
			navigation.dispatch(StackActions.replace(ROUTES.STACK.DOCTOR_PAST_VISIT, { appointmentId, kind: 'other' }))
		} else {
			navigation.goBack()
		}
	}, [isDoctor, appointmentId, navigation])

	if (isDoctor) return <View style={styles.container} />
	return <PatientAppointmentDetails appointmentId={appointmentId} />
}

const styles = StyleSheet.create({
	container: { flex: 1, backgroundColor: SURFACE_MUTED },
})
