import React from 'react'
import { ActivityIndicator, Platform, View } from 'react-native'
import { NavigationContainer } from '@react-navigation/native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { useTheme } from 'react-native-paper'

import { useAuth } from '../context/AuthContext'
import { navigationRef } from './navigationService'
import { ROUTES } from './routes'
import type { AppStackParamList } from './types'
import AuthNavigator from './AuthNavigator'
import { usePushNotifications } from '../services/pushNotificationService'
import MainTabNavigator from './MainTabNavigator'
import { AppScreenHeader, NotificationPermissionPopup } from '../components/common'
import { useFirstLaunchPermissions } from '../features/onboarding/useFirstLaunchPermissions'
import LocationScreen from '../components/common/location/LocationScreen'

import DoctorSearchPage from '../features/doctor/search/DoctorSearchPage'
import CommunitiesPage from '../features/portal/CommunitiesPage'
import DoctorDetailPage from '../features/doctor/detail/DoctorDetailPage'
import BookSlotPage from '../features/doctor/book-slot/BookSlotPage'
import ConsultationPage from '../features/consultation/ConsultationPage'
import VerifyAccessPage from '../features/doctor/verify-access/VerifyAccessPage'
import MyDoctorPage from '../features/patient/MyDoctorPage'
import NotificationPage from '../features/notification/NotificationPage'
import SettingPage from '../features/settings/SettingPage'
import AccountPage from '../features/auth/AccountPage'
import PatientPayment from '../features/patient-payment/PatientPayment'
import AppointmentConfirmedPage from '../features/patient-payment/AppointmentConfirmedPage'
import ConsentForm from '../features/doctor/components/ConsentForm'
import SearchPage from '../features/doctor/search/SearchPage'
import LegalPage from '../features/auth/LegalPage'
import WelcomeDoctorPage from '../features/onboarding/WelcomeDoctorPage'
import WelcomePage from '../features/onboarding/WelcomePage'
import VisitSummaryPage from '../features/appointment/VisitSummaryPage'
import AppointmentDetailsPage from '../features/appointment/AppointmentDetailsPage'
import DoctorPastVisitPage from '../features/doctor/dashboard/DoctorPastVisitPage'

import LabCatalogPage from '../features/laboratory/LabCatalogPage'
import LabCartPage from '../features/laboratory/LabCartPage'
import LabReviewPage from '../features/laboratory/LabReviewPage'
import LabSuccessPage from '../features/laboratory/LabSuccessPage'
import LabOrderPage from '../features/laboratory/LabOrderPage'
import LabReportPage from '../features/laboratory/LabReportPage'
import PharmacyCartPage from '../features/pharmacy/PharmacyCartPage'
import PharmacyReviewPage from '../features/pharmacy/PharmacyReviewPage'
import PharmacySuccessPage from '../features/pharmacy/PharmacySuccessPage'
import PharmacyOrderPage from '../features/pharmacy/PharmacyOrderPage'

import HealthReadsPage from '../features/health-feed/HealthReadsPage'
import ReadArticlePage from '../features/health-feed/ReadArticlePage'
import HealthQuestionsPage from '../features/health-feed/HealthQuestionsPage'
import QuestionThreadPage from '../features/health-feed/QuestionThreadPage'
import MyQuestionsPage from '../features/health-feed/MyQuestionsPage'
import MyQuestionDetailPage from '../features/health-feed/MyQuestionDetailPage'
import MyAnswersPage from '../features/doctor/dashboard/MyAnswersPage'
import MyAnswerDetailPage from '../features/doctor/dashboard/MyAnswerDetailPage'
import RadiologyBookingPage from '../features/radiology/RadiologyBookingPage'
import RadiologyBookingDetailsPage from '../features/radiology/RadiologyBookingDetailsPage'
import RadiologySearchPage from '../features/radiology/RadiologySearchPage'
import OrderListRadiologyPage from '../features/radiology/OrderListRadiologyPage'

// Switched off: SearchPage (the Search tab) is the specialities list now, and this page bundles 18 specialty images of about 2 MB each.
// To bring it back, un-comment this import and the screen below, and restore ROUTES.STACK.ALL_SPECIALITIES ('AllSpecialitiesPage')
// in routes.ts and types.ts.
// import AllSpecialitiesPage from '../features/dashboard/components/AllSpecialitiesPage'

import AllEventsPage from '../features/events/AllEventsPage'
import EventDetailsPage from '../features/events/EventDetailsPage'

import ProviderVisitDetailsPage from '../features/ancillary/staff/visit/ProviderVisitDetailsPage'
import ProviderVisitInProgressPage from '../features/ancillary/staff/visit/ProviderVisitInProgressPage'
import ProviderCompleteVisitPage from '../features/ancillary/staff/visit/ProviderCompleteVisitPage'
import NurseEarningsPage from '../features/ancillary/staff/NurseEarningsPage'
import AncillaryServicesPage from '../features/ancillary/patient/AncillaryServicesPage'
import HomeCareServiceCatalogScreen from '../features/ancillary/patient/HomeCareServiceCatalogScreen'
import CaregiverServicesScreen from '../features/ancillary/patient/CaregiverServicesScreen'
import CaregiverCareTypeOverviewScreen from '../features/ancillary/patient/CaregiverCareTypeOverviewScreen'
import PricingReviewPage from '../features/ancillary/staff/PricingReviewPage'
import AncillaryConfirmationPage from '../features/ancillary/patient/AncillaryConfirmationPage'
import TrackAppointmentPage from '../features/ancillary/patient/TrackAppointmentPage'
import MyBookingsPage from '../features/ancillary/patient/MyBookingsPage'
import ServiceMatchingPage from '../features/ancillary/patient/ServiceMatchingPage'
import AncillaryBookVisitPage from '../features/ancillary/patient/AncillaryBookVisitPage'
import AncillaryReviewPayPage from '../features/ancillary/patient/AncillaryReviewPayPage'
import AncillaryBookNowReviewPage from '../features/ancillary/patient/AncillaryBookNowReviewPage'
import AncillaryScheduledDetailsPage from '../features/ancillary/patient/AncillaryScheduledDetailsPage'

// Profile redesign (patient / doctor / ancillary) -- see features/profile/ProfileHubPage
import PersonalDetailsPage from '../features/profile/shared/PersonalDetailsPage'
import ProfileSettingsPage from '../features/profile/shared/SettingsPage'
import LoginSecurityPage from '../features/profile/shared/LoginSecurityPage'
import AvailabilityPage from '../features/profile/availability/AvailabilityPage'
import AvailabilityGlancePage from '../features/profile/availability/AvailabilityGlancePage'
import CareAiPage from '../features/care-ai/CareAiPage'
import MedicalRecordsPage from '../features/medical-records/MedicalRecordsPage'
import GoOnlinePermissionsPage from '../features/ancillary/staff/availability/GoOnlinePermissionsPage'
import HealthDetailsPage from '../features/profile/patient/HealthDetailsPage'
import LifestylePage from '../features/profile/patient/LifestylePage'
import FamilyMembersPage from '../features/profile/patient/FamilyMembersPage'
import FamilyMemberPage from '../features/profile/patient/FamilyMemberPage'
import SavedAddressesPage from '../features/profile/patient/SavedAddressesPage'
import AddressFormPage from '../features/profile/patient/AddressFormPage'
import ProfessionalDetailsPage from '../features/profile/doctor/ProfessionalDetailsPage'
import HospitalsPage from '../features/profile/doctor/HospitalsPage'
import AchievementsPage from '../features/profile/doctor/AchievementsPage'
import FavouriteDoctorsPage from '../features/profile/doctor/FavouriteDoctorsPage'
import WorkDocumentsPage from '../features/profile/ancillary/WorkDocumentsPage'

import ErrorBoundary from '../components/common/feedback/ErrorBoundary'

const AppStack = createNativeStackNavigator<AppStackParamList>()

function AuthenticatedNavigator() {
	return (
		<>
			<AppStack.Navigator
				// One boundary per screen: a crash on one screen shows the "Something went wrong" panel there, with the
				// back button and the other screens still working, instead of taking the whole app down.
				screenLayout={({ children }) => <ErrorBoundary>{children}</ErrorBoundary>}
				screenOptions={{
					headerShown: false,
					header: ({ options, route }) => (
						<AppScreenHeader
							solid
							title={options.title || route.name}
							rightElement={options.headerRight ? options.headerRight({ canGoBack: true }) : undefined}
						/>
					),
				}}
				initialRouteName={ROUTES.MAIN.TABS}
			>
				<AppStack.Screen name={ROUTES.MAIN.TABS} component={MainTabNavigator} options={{ animation: 'none' }} />

				{/* SearchPage renders its own hero header — no navigator header here. */}
				<AppStack.Screen name={ROUTES.STACK.SEARCH} component={SearchPage} options={{ headerShown: false }} />

				{/* Health feed screens render their own headers. */}
				<AppStack.Screen
					name={ROUTES.STACK.BLOG_LIST as keyof AppStackParamList}
					component={HealthReadsPage}
					options={{ headerShown: false }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.BLOG_ARTICLE as keyof AppStackParamList}
					component={ReadArticlePage}
					options={{ headerShown: false }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.PATIENT_QUESTIONS_LIST as keyof AppStackParamList}
					component={HealthQuestionsPage}
					options={{ headerShown: false }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.PATIENT_QUESTION_DETAIL as keyof AppStackParamList}
					component={QuestionThreadPage}
					options={{ headerShown: false }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.PATIENT_MY_QUESTIONS as keyof AppStackParamList}
					component={MyQuestionsPage}
					options={{ headerShown: false }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.PATIENT_MY_QUESTION_DETAIL as keyof AppStackParamList}
					component={MyQuestionDetailPage}
					options={{ headerShown: false }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.DOCTOR_MY_ANSWERS as keyof AppStackParamList}
					component={MyAnswersPage}
					options={{ headerShown: false }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.DOCTOR_MY_ANSWER_DETAIL as keyof AppStackParamList}
					component={MyAnswerDetailPage}
					options={{ headerShown: false }}
				/>

				<AppStack.Screen
					name={ROUTES.STACK.RADIOLOGY_ORDERS as keyof AppStackParamList}
					component={OrderListRadiologyPage}
					options={{ headerShown: true, title: 'Radiology Orders' }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.RADIOLOGY_LIST as keyof AppStackParamList}
					component={RadiologySearchPage}
					options={{ headerShown: true, title: 'Radiology List' }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.PLACE_RADIOLOGY_ORDER}
					component={RadiologyBookingPage}
					options={{ headerShown: true, title: 'Book Radiology Scan' }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.RADIOLOGY_ORDER_DETAIL as keyof AppStackParamList}
					component={RadiologyBookingDetailsPage}
					options={{ headerShown: true, title: 'Radiology Detail' }}
				/>

				{/* Lab Tests Ordering flow: every screen renders its own header. */}
				<AppStack.Screen
					name={ROUTES.STACK.LABORATORY_LIST as keyof AppStackParamList}
					component={LabCatalogPage}
					options={{ headerShown: false }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.LABORATORY_SAMPLE_COLLECTION as keyof AppStackParamList}
					component={LabCartPage}
					options={{ headerShown: false }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.LABORATORY_BOOKING_SUMMARY as keyof AppStackParamList}
					component={LabReviewPage}
					options={{ headerShown: false }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.LABORATORY_PAYMENT_SUCCESS as keyof AppStackParamList}
					component={LabSuccessPage}
					options={{ headerShown: false, gestureEnabled: false }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.LABORATORY_BOOKING_TRACKING as keyof AppStackParamList}
					component={LabOrderPage}
					options={{ headerShown: false }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.LABORATORY_REPORT as keyof AppStackParamList}
					component={LabReportPage}
					options={{ headerShown: false }}
				/>

				{/* Medicines from a prescription: every screen renders its own header. */}
				<AppStack.Screen
					name={ROUTES.STACK.PHARMACY_CART as keyof AppStackParamList}
					component={PharmacyCartPage}
					options={{ headerShown: false }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.PHARMACY_REVIEW as keyof AppStackParamList}
					component={PharmacyReviewPage}
					options={{ headerShown: false }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.PHARMACY_SUCCESS as keyof AppStackParamList}
					component={PharmacySuccessPage}
					options={{ headerShown: false, gestureEnabled: false }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.PHARMACY_ORDER as keyof AppStackParamList}
					component={PharmacyOrderPage}
					options={{ headerShown: false }}
				/>
				{/* AllSpecialitiesPage is switched off (see the import above).
				<AppStack.Screen
					name={ROUTES.STACK.ALL_SPECIALITIES}
					component={AllSpecialitiesPage}
					options={{
						headerShown: true,
						title: 'All Specialities',
					}}
				/>
				*/}

				{/* Communities renders its own header. */}
				<AppStack.Screen
					name={ROUTES.STACK.COMMUNITIES}
					component={CommunitiesPage}
					options={{ headerShown: false }}
				/>

				{/* DoctorSearchPage renders its own single AppScreenHeader — no navigator header here. */}
				<AppStack.Screen
					name={ROUTES.STACK.DOCTOR_SEARCH}
					component={DoctorSearchPage}
					options={{ headerShown: false }}
				/>
				<AppStack.Screen name={ROUTES.STACK.DOCTOR_DETAIL} component={DoctorDetailPage} />
				<AppStack.Screen name={ROUTES.STACK.DOCTOR_BOOK_SLOT} component={BookSlotPage} />
				<AppStack.Screen
					name={ROUTES.STACK.FAVOURITE_DOCTOR}
					component={MyDoctorPage}
					options={{
						headerShown: true,
						title: 'Favorite Doctors',
					}}
				/>
				<AppStack.Screen name={ROUTES.STACK.NOTIFICATION} component={NotificationPage} />
				<AppStack.Screen name={ROUTES.STACK.VERIFY_ACCESS} component={VerifyAccessPage} />
				<AppStack.Screen name={ROUTES.STACK.CONSULTATION} component={ConsultationPage} />
				<AppStack.Screen name={ROUTES.STACK.SETTINGS} component={SettingPage} />
				<AppStack.Screen
					name={ROUTES.STACK.DOCTOR_WELCOME}
					component={WelcomeDoctorPage}
					options={{ animation: 'none' }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.WELCOME}
					component={WelcomePage}
					options={{ animation: 'fade', gestureEnabled: false }}
				/>
				<AppStack.Screen name={ROUTES.STACK.ACCOUNT} component={AccountPage} />
				<AppStack.Screen name={ROUTES.STACK.LEGAL} component={LegalPage} />
				<AppStack.Screen
					name={ROUTES.STACK.CONSENT_FORM}
					component={ConsentForm}
					options={{ presentation: 'transparentModal' }}
				/>
				<AppStack.Screen name={ROUTES.STACK.PATIENT_PAYMENT} component={PatientPayment} />
				<AppStack.Screen name={ROUTES.STACK.APPOINTMENT_CONFIRMED} component={AppointmentConfirmedPage} />
				<AppStack.Screen name={ROUTES.STACK.APPOINTMENT_DETAILS} component={AppointmentDetailsPage} />
				<AppStack.Screen name={ROUTES.STACK.DOCTOR_PAST_VISIT} component={DoctorPastVisitPage} />
				<AppStack.Screen name={ROUTES.STACK.VISIT_SUMMARY} component={VisitSummaryPage} />
				<AppStack.Screen
					name={ROUTES.STACK.ALL_EVENTS}
					component={AllEventsPage}
					options={{ headerShown: false }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.EVENT_DETAILS}
					component={EventDetailsPage}
					options={{ headerShown: false }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.PROVIDER_VISIT_DETAILS}
					component={ProviderVisitDetailsPage}
					options={{ headerShown: false }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.PROVIDER_VISIT_IN_PROGRESS}
					component={ProviderVisitInProgressPage}
					options={{ headerShown: false }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.PROVIDER_VISIT_COMPLETE}
					component={ProviderCompleteVisitPage}
					options={{ headerShown: false }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.NURSE_EARNINGS}
					component={NurseEarningsPage}
					options={{ headerShown: false }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.ANCILLARY_SERVICES}
					component={AncillaryServicesPage}
					options={{ headerShown: false }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.ANCILLARY_BOOK_VISIT}
					component={AncillaryBookVisitPage}
					options={{ headerShown: false }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.ANCILLARY_REVIEW_PAY}
					component={AncillaryReviewPayPage}
					options={{ headerShown: false }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.ANCILLARY_BOOK_NOW_REVIEW}
					component={AncillaryBookNowReviewPage}
					options={{ headerShown: false }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.ANCILLARY_SCHEDULED_DETAILS}
					component={AncillaryScheduledDetailsPage}
					options={{ headerShown: false }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.CAREGIVER_SERVICES}
					component={CaregiverServicesScreen}
					options={{ headerShown: false }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.CAREGIVER_TIME_CONFIG}
					component={CaregiverCareTypeOverviewScreen}
					options={{ headerShown: false }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.HOME_CARE_CATALOG}
					component={HomeCareServiceCatalogScreen}
					options={{ headerShown: false }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.ANCILLARY_PRICING_REVIEW}
					component={PricingReviewPage}
					options={{ headerShown: false }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.ANCILLARY_CONFIRMATION}
					component={AncillaryConfirmationPage}
					options={{ headerShown: false }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.ANCILLARY_BOOKING_STATUS}
					component={TrackAppointmentPage}
					options={{ headerShown: false }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.ANCILLARY_TRACK_APPOINTMENT}
					component={TrackAppointmentPage}
					options={{ headerShown: false }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.ANCILLARY_MY_BOOKINGS}
					component={MyBookingsPage}
					options={{ headerShown: false }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.ANCILLARY_SERVICE_MATCHING as keyof AppStackParamList}
					component={ServiceMatchingPage}
					options={{ headerShown: false }}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.LOCATION_SELECT as keyof AppStackParamList}
					component={LocationScreen}
					options={{ headerShown: false }}
				/>

				{/* Profile sub-screens: each draws its own header (ProfileScreen). */}
				<AppStack.Screen name={ROUTES.STACK.PROFILE_PERSONAL} component={PersonalDetailsPage} />
				<AppStack.Screen name={ROUTES.STACK.PROFILE_SETTINGS} component={ProfileSettingsPage} />
				<AppStack.Screen name={ROUTES.STACK.PROFILE_SECURITY} component={LoginSecurityPage} />
				<AppStack.Screen name={ROUTES.STACK.PROFILE_AVAILABILITY} component={AvailabilityPage} />
				<AppStack.Screen name={ROUTES.STACK.PROFILE_AVAILABILITY_GLANCE} component={AvailabilityGlancePage} />
				<AppStack.Screen name={ROUTES.STACK.GO_ONLINE_PERMISSIONS} component={GoOnlinePermissionsPage} />
				<AppStack.Screen name={ROUTES.STACK.PATIENT_HEALTH} component={HealthDetailsPage} />
				<AppStack.Screen name={ROUTES.STACK.PATIENT_LIFESTYLE} component={LifestylePage} />
				<AppStack.Screen name={ROUTES.STACK.PATIENT_FAMILY} component={FamilyMembersPage} />
				<AppStack.Screen name={ROUTES.STACK.PATIENT_FAMILY_MEMBER} component={FamilyMemberPage} />
				<AppStack.Screen name={ROUTES.STACK.PATIENT_ADDRESSES} component={SavedAddressesPage} />
				<AppStack.Screen name={ROUTES.STACK.PATIENT_ADDRESS_FORM} component={AddressFormPage} />
				<AppStack.Screen name={ROUTES.STACK.DOCTOR_PROFESSIONAL} component={ProfessionalDetailsPage} />
				<AppStack.Screen name={ROUTES.STACK.DOCTOR_HOSPITALS} component={HospitalsPage} />
				<AppStack.Screen name={ROUTES.STACK.DOCTOR_ACHIEVEMENTS} component={AchievementsPage} />
				<AppStack.Screen name={ROUTES.STACK.DOCTOR_FAVOURITES} component={FavouriteDoctorsPage} />
				<AppStack.Screen name={ROUTES.STACK.PROVIDER_WORK} component={WorkDocumentsPage} />
				<AppStack.Screen
					name={ROUTES.STACK.CARE_AI}
					component={CareAiPage}
					// Phone: the stack slides it in from the right and back out to the right. Web: the stack has no animation, so the page slides
					// itself (CareAiPage) and is shown as a transparent modal, which keeps the screen under it drawn instead of going blank.
					options={
						Platform.OS === 'web'
							? { headerShown: false, presentation: 'transparentModal', animation: 'none' }
							: { headerShown: false, animation: 'slide_from_right' }
					}
				/>
				<AppStack.Screen
					name={ROUTES.STACK.MEDICAL_RECORDS}
					component={MedicalRecordsPage}
					options={{ headerShown: false }}
				/>
			</AppStack.Navigator>
			<NotificationPermissionPopup />
		</>
	)
}

export default function AppNavigator({ askPermissions = true }: { askPermissions?: boolean }) {
	const { accessToken, isLoading } = useAuth()
	const theme = useTheme()
	usePushNotifications(!!accessToken)
	// Fresh install: the Android system dialogs for Location, Notifications and Camera, once the app is ready.
	useFirstLaunchPermissions(askPermissions && !isLoading)

	if (isLoading) {
		return (
			<View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
				<ActivityIndicator size="large" color={theme.colors.primary} />
			</View>
		)
	}

	return (
		<NavigationContainer ref={navigationRef}>
			{!accessToken ? <AuthNavigator /> : <AuthenticatedNavigator />}
		</NavigationContainer>
	)
}
