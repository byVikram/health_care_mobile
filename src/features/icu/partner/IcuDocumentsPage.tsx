// "Registration & documents": the registration number and expiry date, and the five documents the admin checks before
// patients see the hospital. All of them are needed for approval.

import React, { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Toast from 'react-native-toast-message'
import {
	AppCalendar,
	AppDocumentRow,
	AppFormField,
	AppSaveFooter,
	documentRowStatus,
	sheetErrorMessage,
} from '../../../components/common'
import { APP_COLORS } from '../../../config/theme'
import { saveIcuRegistration, uploadIcuDocument, type IcuDocumentType } from '../../../services/icuService'
import { pickCertificateFile } from '../../../utils/pickedFile'
import { ProfileScreen } from '../../profile/shared/components/ProfileScreen'
import { DocumentsSkeleton } from '../components/IcuSkeletons'
import { useMyHospital } from './useMyHospital'

const DESCRIPTIONS: Record<IcuDocumentType, string> = {
	hospital_registration: 'Certificate under your state’s clinical establishment law',
	hfr_id: 'Screenshot or certificate showing your HFR ID',
	photo_id: 'PAN, driving licence or passport, or hospital staff ID if you update the beds',
	authorisation_letter:
		'On hospital letterhead, naming the person and role, signed and stamped by the owner or medical director',
	ownership_proof: 'Certificate naming the owner, partnership deed, trust deed or board resolution',
}

// the date field shows DD-MM-YYYY, the server keeps YYYY-MM-DD
const flipDate = (date: string) => date.split('-').reverse().join('-')

export default function IcuDocumentsPage() {
	const { hospital, setHospital, loading, loadError, retry } = useMyHospital()
	const [busy, setBusy] = useState<IcuDocumentType | null>(null)
	const [saveError, setSaveError] = useState<string | null>(null)

	// null: not edited, so the saved value shows
	const [number, setNumber] = useState<string | null>(null)
	const [expiry, setExpiry] = useState<string | null>(null)
	const [saving, setSaving] = useState(false)
	const numberValue = number ?? hospital?.registration_number ?? ''
	const expiryValue = expiry ?? (hospital?.registration_expires_on ? flipDate(hospital.registration_expires_on) : '')

	const save = async () => {
		if (numberValue.trim().length < 3 || !expiryValue) {
			setSaveError('Enter the registration number and its expiry date')
			return
		}
		setSaving(true)
		try {
			setHospital(await saveIcuRegistration(numberValue.trim(), flipDate(expiryValue)))
			setNumber(null)
			setExpiry(null)
			Toast.show({ type: 'success', text1: 'Registration details saved' })
		} catch (e) {
			setSaveError(sheetErrorMessage(e))
		} finally {
			setSaving(false)
		}
	}

	const upload = async (type: IcuDocumentType) => {
		if (busy) return
		const file = await pickCertificateFile()
		if (!file) return
		setBusy(type)
		try {
			setHospital(await uploadIcuDocument(type, file))
			Toast.show({ type: 'success', text1: 'Document uploaded' })
		} catch (e) {
			setSaveError(sheetErrorMessage(e))
		} finally {
			setBusy(null)
		}
	}

	return (
		<ProfileScreen
			title="Registration & documents"
			subtitle="Checked by our team before you go live"
			loading={loading}
			skeleton={<DocumentsSkeleton />}
			loadError={loadError}
			onRetry={retry}
			saveError={saveError}
			onDismissSaveError={() => setSaveError(null)}
			footer={
				<AppSaveFooter onSave={() => void save()} dirty={number !== null || expiry !== null} saving={saving} />
			}
		>
			<View style={styles.card}>
				<AppFormField
					label="Registration number"
					required
					value={numberValue}
					onChangeText={setNumber}
					maxLength={60}
					autoCapitalize="characters"
				/>
				<AppFormField label="Registration expiry date" required>
					<AppCalendar
						value={expiryValue}
						onChange={setExpiry}
						placeholder="Choose the date"
						modalTitle="Registration expiry date"
						minimumDate={new Date()}
					/>
				</AppFormField>
			</View>
			<View style={styles.card}>
				{hospital?.documents.map((document) => (
					<AppDocumentRow
						key={document.type}
						label={document.name}
						description={DESCRIPTIONS[document.type]}
						fileName={document.file_name || document.url}
						status={documentRowStatus(document.status, document.uploaded)}
						onUpload={() => void upload(document.type)}
					/>
				))}
				{busy ? <Text style={styles.busy}>Uploading…</Text> : null}
			</View>
		</ProfileScreen>
	)
}

const styles = StyleSheet.create({
	card: { gap: 12, padding: 16, backgroundColor: APP_COLORS.surface },
	busy: { fontSize: 13, color: APP_COLORS.inkMuted, textAlign: 'center' },
})
