// "Registration & documents": the hospital registration and ICU licence the admin checks before patients see the hospital.

import React, { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Toast from 'react-native-toast-message'
import { AppDocumentRow, documentRowStatus } from '../../../components/common'
import { APP_COLORS } from '../../../config/theme'
import { icuErrorMessage, uploadIcuDocument, type IcuDocumentType } from '../../../services/icuService'
import { pickCertificateFile } from '../../../utils/pickedFile'
import { ProfileScreen } from '../../profile/shared/components/ProfileScreen'
import { useMyHospital } from './useMyHospital'

const DESCRIPTIONS: Record<IcuDocumentType, string> = {
	hospital_registration: 'Registration certificate of the hospital',
	icu_licence: 'Licence or permit to run ICU beds',
}

export default function IcuDocumentsPage() {
	const { hospital, setHospital, loading, loadError, retry } = useMyHospital()
	const [busy, setBusy] = useState<IcuDocumentType | null>(null)
	const [saveError, setSaveError] = useState<string | null>(null)

	const upload = async (type: IcuDocumentType) => {
		if (busy) return
		const file = await pickCertificateFile()
		if (!file) return
		setBusy(type)
		try {
			setHospital(await uploadIcuDocument(type, file))
			Toast.show({ type: 'success', text1: 'Document uploaded' })
		} catch (e) {
			setSaveError(icuErrorMessage(e))
		} finally {
			setBusy(null)
		}
	}

	return (
		<ProfileScreen
			title="Registration & documents"
			subtitle="Checked by our team before you go live"
			loading={loading}
			loadError={loadError}
			onRetry={retry}
			saveError={saveError}
			onDismissSaveError={() => setSaveError(null)}
		>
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
