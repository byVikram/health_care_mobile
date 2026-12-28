// One hospital for a patient: free beds by type, address and directions, and the call to the ICU helpdesk.

import React, { useCallback, useState } from 'react'
import { Pressable, RefreshControl, ScrollView, Share, StyleSheet, Text, View } from 'react-native'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import { AppButton, AppEmptyCard, AppFooterBar, AppScreenHeader, AppSkeleton } from '../../../components/common'
import { useAuth } from '../../../context/AuthContext'
import type { ROUTES } from '../../../navigation/routes'
import type { AppStackParamList } from '../../../navigation/types'
import { fetchIcuHospital, icuErrorMessage, type IcuHospital } from '../../../services/icuService'
import { APP_COLORS } from '../../../config/theme'
import { formatKm } from '../../../utils/formatters'
import { callPhone, openDirections } from '../../../utils/maps'
import { AmbulanceBanner } from '../components/AmbulanceBanner'
import { BedRows } from '../components/BedRows'
import { LocationCard } from '../components/LocationCard'
import { fullAddress, hospitalTypeLabel, phoneLabel, updatedLabel } from '../icuFormat'
import { useLiveRefresh } from './useLiveRefresh'

type Props = NativeStackScreenProps<AppStackParamList, typeof ROUTES.STACK.ICU_HOSPITAL_DETAIL>

export default function IcuHospitalDetailPage({ route }: Props) {
	const { hospitalId } = route.params
	const { currentLocation } = useAuth()
	const lat = currentLocation?.latitude ?? null
	const lng = currentLocation?.longitude ?? null
	const [hospital, setHospital] = useState<IcuHospital | null>(null)
	const [error, setError] = useState<string | null>(null)
	const [refreshing, setRefreshing] = useState(false)

	const load = useCallback(async () => {
		try {
			setHospital(await fetchIcuHospital(hospitalId, lat, lng))
			setError(null)
		} catch (e) {
			setError(icuErrorMessage(e, 'Check your connection and try again.'))
		}
	}, [hospitalId, lat, lng])

	useLiveRefresh(load)

	const refresh = async () => {
		setRefreshing(true)
		await load()
		setRefreshing(false)
	}

	const share = async () => {
		if (!hospital) return
		try {
			await Share.share({
				message: `${hospital.name}\n${fullAddress(hospital)}\nICU helpdesk: ${phoneLabel(hospital.helpdesk_number)}`,
			})
		} catch {
			// the user closed the share sheet
		}
	}

	return (
		<View style={styles.screen}>
			<AppScreenHeader
				variant="bar"
				title="Hospital"
				rightElement={
					hospital ? (
						<Pressable
							style={styles.share}
							onPress={() => void share()}
							accessibilityRole="button"
							accessibilityLabel="Share hospital"
						>
							<MaterialCommunityIcons name="share-variant-outline" size={22} color={APP_COLORS.surface} />
						</Pressable>
					) : undefined
				}
			/>

			<ScrollView
				contentContainerStyle={styles.content}
				refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
			>
				{!hospital && !error ? (
					<>
						<AppSkeleton width="100%" height={72} borderRadius={14} color={APP_COLORS.mint} />
						<AppSkeleton width="100%" height={300} borderRadius={14} color={APP_COLORS.mint} />
					</>
				) : null}

				{!hospital && error ? (
					<>
						<AppEmptyCard title="Couldn't load this hospital" message={error} />
						<AppButton variant="outline" size="md" onPress={() => void refresh()}>
							Try again
						</AppButton>
					</>
				) : null}

				{hospital ? (
					<>
						<View style={styles.card}>
							<Text style={styles.name}>{hospital.name}</Text>
							<Text style={styles.muted}>
								{[
									hospitalTypeLabel(hospital.hospital_type),
									hospital.distance_km != null ? `${formatKm(hospital.distance_km)} km away` : '',
								]
									.filter(Boolean)
									.join(' · ')}
							</Text>
						</View>

						<View>
							<Text style={styles.section} accessibilityRole="header">
								Beds free now
							</Text>
							<Text style={styles.muted}>{updatedLabel(hospital.updated_minutes_ago)}</Text>
							{error ? <Text style={styles.error}>Couldn’t refresh. {error}</Text> : null}
						</View>
						{!hospital.accepting_admissions ? (
							<Text style={styles.closed}>Not accepting new admissions right now</Text>
						) : null}
						<BedRows beds={hospital.beds} audience="patient" />
						<Text style={styles.muted}>Ventilators free: {hospital.ventilators_free}</Text>

						<Text style={styles.section} accessibilityRole="header">
							Location
						</Text>
						<View style={styles.card}>
							<LocationCard label={hospital.area ?? undefined} />
							<Text style={styles.address}>{fullAddress(hospital)}</Text>
							<AppButton
								variant="outline"
								size="md"
								icon="directions"
								onPress={() =>
									void openDirections(
										hospital.latitude,
										hospital.longitude,
										fullAddress(hospital),
										hospital.name
									)
								}
							>
								Get directions
							</AppButton>
						</View>

						<Text style={styles.muted}>
							The hospital updates these numbers. Beds can fill up quickly, so call to confirm before you
							travel. Admission is decided by the hospital.
						</Text>
						<AmbulanceBanner />
					</>
				) : null}
			</ScrollView>

			{hospital ? (
				<AppFooterBar>
					<View style={styles.flex}>
						<Text style={styles.muted}>ICU beds free</Text>
						<Text style={styles.total}>{hospital.total_free}</Text>
					</View>
					<AppButton
						variant="primary"
						formAction
						icon="phone"
						onPress={() => void callPhone(hospital.helpdesk_number)}
					>
						Call ICU helpdesk
					</AppButton>
				</AppFooterBar>
			) : null}
		</View>
	)
}

const styles = StyleSheet.create({
	screen: { flex: 1, backgroundColor: APP_COLORS.pageBg },
	flex: { flex: 1 },
	share: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
	content: { padding: 16, gap: 12, paddingBottom: 24 },
	card: { gap: 8, padding: 14, borderRadius: 14, backgroundColor: APP_COLORS.surface },
	name: { fontSize: 18, lineHeight: 24, fontWeight: '800', color: APP_COLORS.ink },
	section: { fontSize: 15, lineHeight: 20, fontWeight: '800', color: APP_COLORS.ink },
	muted: { fontSize: 12, lineHeight: 17, color: APP_COLORS.inkMuted },
	error: { fontSize: 12, lineHeight: 16, color: APP_COLORS.danger },
	closed: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: APP_COLORS.danger },
	address: { fontSize: 14, lineHeight: 20, color: APP_COLORS.ink },
	total: { fontSize: 22, lineHeight: 28, fontWeight: '800', color: APP_COLORS.ink },
})
