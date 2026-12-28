import React from 'react'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import type { AuthStackParamList } from './types'
import { ROUTES } from './routes'
import { useAuth } from '../context/AuthContext'

import LoginPage from '../features/auth/LoginPage'
import RoleSelectionScreen from '../features/onboarding/RoleSelectionScreen'
import RegisterPage from '../features/auth/RegisterPage'
import LegalPage from '../features/auth/LegalPage'
import OnboardingPage from '../features/onboarding/OnboardingPage'

const Stack = createNativeStackNavigator<AuthStackParamList>()

export default function AuthNavigator() {
	// A new install opens on "Create your account"; every later launch, and a logout, on the login screen.
	const { isFirstLaunch } = useAuth()
	return (
		<Stack.Navigator
			initialRouteName={isFirstLaunch ? ROUTES.AUTH.ROLE_SELECTION : ROUTES.AUTH.LOGIN}
			screenOptions={{ headerShown: false }}
		>
			<Stack.Screen name={ROUTES.AUTH.LOGIN} component={LoginPage} options={{ animation: 'none' }} />
			<Stack.Screen name={ROUTES.AUTH.ROLE_SELECTION} component={RoleSelectionScreen} />
			<Stack.Screen
				name={ROUTES.AUTH.ONBOARDING}
				component={OnboardingPage}
				options={{ animation: 'none' }}
			/>
			<Stack.Screen name={ROUTES.AUTH.REGISTER} component={RegisterPage} />
			<Stack.Screen name={ROUTES.AUTH.LEGAL} component={LegalPage} />
		</Stack.Navigator>
	)
}
