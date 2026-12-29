// "Hospital details": what families see about the hospital (photo, name, type, helpdesk, address and map pin).

import React, { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { useNavigation } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import {
	AppAvatar,
	AppButton,
	AppFormField,
	AppPhotoSourceSheet,
	AppSaveFooter,
	AppSelect,
	AppTag,
	FORM_SELECT_PROPS,
	sheetErrorMessage,
	LocationCard,
} from '../../../components/common'
import { APP_COLORS } from '../../../config/theme'
import {
	saveMyIcuHospital,
	type HospitalDetails,
	type HospitalType,
	type MyIcuHospital,
} from '../../../services/icuService'
import { ProfileScreen } from '../../profile/shared/components/ProfileScreen'
import { useAvatarChange } from '../../profile/hooks/useAvatarChange'
import { PinSheet, type Pin } from '../components/PinSheet'
import { HOSPITAL_TYPE_OPTIONS } from '../icuFormat'
import { HospitalFormSkeleton } from '../components/IcuSkeletons'
import { useMyHospital } from './useMyHospital'

type Form = {
	name: string
	hospital_type: HospitalType | ''
	helpdesk_number: string
	alternate_number: string
	address: string
	area: string
	city: string
	state: string
	pincode: string
	pin: Pin | null
}

const formOf = (h: MyIcuHospital): Form => ({
	name: h.name ?? '',
	hospital_type: h.hospital_type ?? '',
	helpdesk_number: h.helpdesk_number ?? '',
	alternate_number: h.alternate_number ?? '',
	address: h.address ?? '',
	area: h.area ?? '',
	city: h.city ?? '',
	state: h.state ?? '',
	pincode: h.pincode ?? '',
	pin: h.latitude != null && h.longitude != null ? { latitude: h.latitude, longitude: h.longitude } : null,
})

/** The digits of a phone number, without +91: the server takes 10 or 11 (a landline with its STD code). */
const digits = (value: string) => value.replace(/[\s-]/g, '').replace(/^\+91/, '')
const isPhone = (value: string) => /^\d{10,11}$/.test(digits(value))

const errorsOf = (form: Form) => ({
	name: form.name.trim().length < 2 ? 'Enter the hospital name' : '',
	hospital_type: form.hospital_type ? '' : 'Choose the hospital type',
	helpdesk_number: isPhone(form.helpdesk_number) ? '' : 'Enter a 10 digit phone number',
	alternate_number:
		!form.alternate_number.trim() || isPhone(form.alternate_number) ? '' : 'Enter a 10 digit phone number',
	address: form.address.trim().length < 3 ? 'Enter the building and street' : '',
	area: form.area.trim().length < 2 ? 'Enter the area' : '',
	city: form.city.trim().length < 2 ? 'Enter the city' : '',
	state: form.state.trim().length < 2 ? 'Enter the state' : '',
	pincode: /^\d{6}$/.test(form.pincode) ? '' : 'Enter a 6 digit PIN code',
	pin: form.pin ? '' : 'Set the location so families get distance and directions',
})

export default function IcuHospitalPage() {
	const navigation = useNavigation()
	const { hospital, setHospital, loading, loadError, retry } = useMyHospital()
	const [edited, setEdited] = useState<Form | null>(null)
	const [tried, setTried] = useState(false)
	const [saving, setSaving] = useState(false)
	const [saveError, setSaveError] = useState<string | null>(null)
	const [pinOpen, setPinOpen] = useState(false)
	const photo = useAvatarChange({
		hasPhoto: !!hospital?.photo_url,
		allowRemove: false,
		sheet: true,
		onChanged: (url) => setHospital((current) => (current ? { ...current, photo_url: url || null } : current)),
	})

	const form = edited ?? (hospital ? formOf(hospital) : null)
	const errors = form ? errorsOf(form) : null
	const shown = (key: keyof NonNullable<typeof errors>) => (tried && errors ? errors[key] : '')

	const set = (patch: Partial<Form>) => {
		if (form) setEdited({ ...form, ...patch })
	}

	const save = async () => {
		if (!form || !errors) return
		setTried(true)
		if (Object.values(errors).some(Boolean) || !form.hospital_type || !form.pin) {
			Toast.show({ type: 'error', text1: 'Check the highlighted fields' })
			return
		}
		const details: HospitalDetails = {
			name: form.name.trim(),
			hospital_type: form.hospital_type,
			helpdesk_number: digits(form.helpdesk_number),
			alternate_number: form.alternate_number.trim() ? digits(form.alternate_number) : null,
			address: form.address.trim(),
			area: form.area.trim(),
			city: form.city.trim(),
			state: form.state.trim(),
			pincode: form.pincode,
			latitude: form.pin.latitude,
			longitude: form.pin.longitude,
		}
		setSaving(true)
		try {
			await saveMyIcuHospital(details)
			Toast.show({ type: 'success', text1: 'Hospital details saved' })
			navigation.goBack()
		} catch (e) {
			setSaveError(sheetErrorMessage(e))
		} finally {
			setSaving(false)
		}
	}

	return (
		<ProfileScreen
			title="Hospital details"
			subtitle="Shown to families looking for ICU beds"
			loading={loading}
			skeleton={<HospitalFormSkeleton />}
			loadError={loadError}
			onRetry={retry}
			saveError={saveError}
			onDismissSaveError={() => setSaveError(null)}
			footer={<AppSaveFooter onSave={() => void save()} dirty={!!edited} saving={saving} />}
			overlays={
				<>
					<PinSheet visible={pinOpen} onClose={() => setPinOpen(false)} onPick={(pin) => set({ pin })} />
					<AppPhotoSourceSheet
						visible={photo.sheetVisible}
						onClose={photo.closeSheet}
						onTakePhoto={() => void photo.pick('camera')}
						onChoosePhoto={() => void photo.pick('library')}
						title="Hospital photo"
						subtitle="Your logo or the entrance"
						takePhotoHint="Photograph the entrance"
						choosePhotoHint="Pick your logo or a photo"
						tip="Families see this next to your hospital name."
					/>
				</>
			}
		>
			{form ? (
				<>
					<View style={[styles.card, styles.center]}>
						<Pressable
							onPress={photo.open}
							accessibilityRole="button"
							accessibilityLabel="Change hospital photo"
						>
							<AppAvatar
								uri={hospital?.photo_url ?? null}
								name={form.name || 'Hospital'}
								size={88}
								radius={16}
								borderWidth={0}
								backgroundColor={APP_COLORS.mint}
								initialsColor={APP_COLORS.primary}
							/>
							<View style={styles.camera}>
								<MaterialCommunityIcons name="camera" size={16} color={APP_COLORS.surface} />
							</View>
						</Pressable>
						<Text style={styles.hint}>
							{photo.busy ? 'Uploading…' : 'Add your hospital logo or a photo of the entrance'}
						</Text>
					</View>

					<View style={styles.card}>
						<View style={styles.titleRow}>
							<Text style={styles.cardTitle}>Basic details</Text>
							{hospital?.verification_status === 'approved' ? (
								<AppTag label="Verified" tone="confirmed" size="sm" />
							) : null}
						</View>
						<AppFormField
							label="Hospital name"
							required
							value={form.name}
							onChangeText={(name) => set({ name })}
							maxLength={150}
							autoCapitalize="words"
							errorText={shown('name')}
						/>
						<AppFormField label="Hospital type" required errorText={shown('hospital_type')}>
							<AppSelect
								{...FORM_SELECT_PROPS}
								presentation="sheet"
								sheetTitle="Hospital type"
								placeholder="Choose"
								options={HOSPITAL_TYPE_OPTIONS}
								value={form.hospital_type}
								onSelect={(value) => set({ hospital_type: value as HospitalType })}
							/>
						</AppFormField>
					</View>

					<View style={styles.card}>
						<Text style={styles.cardTitle}>Contact for families</Text>
						<AppFormField
							label="ICU helpdesk number"
							required
							prefix="+91"
							value={form.helpdesk_number}
							onChangeText={(helpdesk_number) => set({ helpdesk_number })}
							keyboardType="phone-pad"
							maxLength={14}
							helper="Families call this number about ICU beds. Use one that is answered 24 hours."
							errorText={shown('helpdesk_number')}
						/>
						<AppFormField
							label="Alternate number"
							optional
							prefix="+91"
							value={form.alternate_number}
							onChangeText={(alternate_number) => set({ alternate_number })}
							keyboardType="phone-pad"
							maxLength={14}
							errorText={shown('alternate_number')}
						/>
					</View>

					<View style={styles.card}>
						<Text style={styles.cardTitle}>Address</Text>
						<AppFormField
							label="Building, street"
							required
							value={form.address}
							onChangeText={(address) => set({ address })}
							maxLength={300}
							errorText={shown('address')}
						/>
						<AppFormField
							label="Area"
							required
							value={form.area}
							onChangeText={(area) => set({ area })}
							maxLength={100}
							errorText={shown('area')}
						/>
						<AppFormField
							label="City"
							required
							value={form.city}
							onChangeText={(city) => set({ city })}
							maxLength={100}
							errorText={shown('city')}
						/>
						<AppFormField
							label="State"
							required
							value={form.state}
							onChangeText={(state) => set({ state })}
							maxLength={100}
							errorText={shown('state')}
						/>
						<AppFormField
							label="PIN code"
							required
							value={form.pincode}
							onChangeText={(pincode) => set({ pincode: pincode.replace(/\D/g, '') })}
							keyboardType="number-pad"
							maxLength={6}
							errorText={shown('pincode')}
						/>
						<AppFormField
							label="Location on map"
							required
							helper="Used for distance and directions for families."
							errorText={shown('pin')}
						>
							<LocationCard
								label={
									form.pin
										? `${form.pin.latitude.toFixed(5)}, ${form.pin.longitude.toFixed(5)}`
										: undefined
								}
							/>
							<AppButton variant="outline" size="md" onPress={() => setPinOpen(true)}>
								{form.pin ? 'Adjust pin' : 'Set location'}
							</AppButton>
						</AppFormField>
					</View>
				</>
			) : null}
		</ProfileScreen>
	)
}

const styles = StyleSheet.create({
	card: { gap: 12, padding: 16, backgroundColor: APP_COLORS.surface },
	center: { alignItems: 'center' },
	camera: {
		position: 'absolute',
		right: -6,
		bottom: -6,
		width: 30,
		height: 30,
		borderRadius: 15,
		alignItems: 'center',
		justifyContent: 'center',
		backgroundColor: APP_COLORS.primary,
	},
	hint: { fontSize: 12, lineHeight: 16, color: APP_COLORS.inkMuted, textAlign: 'center' },
	titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
	cardTitle: { fontSize: 16, lineHeight: 22, fontWeight: '800', color: APP_COLORS.ink },
})
