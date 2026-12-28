// "Update availability": free beds of each kind, free ventilators, and whether new admissions are accepted. Saving also
// refreshes the "last updated" time, so it is allowed with nothing changed (it confirms the numbers are current).

import React, { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { AppButton, AppFooterBar, AppQuantityStepper, AppToggle } from '../../../components/common'
import { APP_COLORS } from '../../../config/theme'
import {
	icuErrorMessage,
	markAvailabilitySaved,
	saveIcuAvailability,
	type BedType,
	type MyIcuHospital,
} from '../../../services/icuService'
import { ProfileScreen } from '../../profile/shared/components/ProfileScreen'
import { BED_INFO, BED_TYPES } from '../icuFormat'
import { useMyHospital } from './useMyHospital'

type Draft = { beds: Record<BedType, number>; ventilators: number; accepting: boolean }

const draftOf = (hospital: MyIcuHospital): Draft => ({
	beds: Object.fromEntries(
		BED_TYPES.map((type) => [type, hospital.beds.find((bed) => bed.type === type)?.free ?? 0])
	) as Record<BedType, number>,
	ventilators: hospital.ventilators_free,
	accepting: hospital.accepting_admissions,
})

export default function IcuAvailabilityPage() {
	const navigation = useNavigation()
	const { hospital, loading, loadError, retry } = useMyHospital()
	const [edited, setEdited] = useState<Draft | null>(null)
	const [saving, setSaving] = useState(false)
	const [saveError, setSaveError] = useState<string | null>(null)

	const saved = hospital ? draftOf(hospital) : null
	const draft = edited ?? saved

	const change = (patch: Partial<Draft>) => {
		if (draft) setEdited({ ...draft, ...patch })
	}

	const changes =
		draft && saved
			? BED_TYPES.filter((type) => draft.beds[type] !== saved.beds[type]).length +
				(draft.ventilators !== saved.ventilators ? 1 : 0) +
				(draft.accepting !== saved.accepting ? 1 : 0)
			: 0
	const total = draft ? BED_TYPES.reduce((sum, type) => sum + draft.beds[type], 0) : 0

	const save = async () => {
		if (!draft) return
		setSaving(true)
		try {
			await saveIcuAvailability({
				beds: draft.beds,
				ventilators_free: draft.ventilators,
				accepting_admissions: draft.accepting,
			})
			markAvailabilitySaved()
			navigation.goBack()
		} catch (e) {
			setSaveError(icuErrorMessage(e))
		} finally {
			setSaving(false)
		}
	}

	const row = (label: string, hint: string, value: number, was: number, onChange: (next: number) => void) => (
		<>
			<View style={styles.flex}>
				<Text style={styles.name}>{label}</Text>
				<Text style={[styles.hint, value !== was && styles.hintChanged]}>
					{value !== was ? `${hint} · was ${was}` : hint}
				</Text>
			</View>
			<AppQuantityStepper value={value} onChange={onChange} max={999} itemLabel={label} />
		</>
	)

	return (
		<ProfileScreen
			title="Update availability"
			subtitle="Set how many beds are free right now"
			loading={loading}
			loadError={loadError}
			onRetry={retry}
			saveError={saveError}
			onDismissSaveError={() => setSaveError(null)}
			footer={
				draft ? (
					<AppFooterBar>
						<View style={styles.footerRow}>
							<View style={styles.flex}>
								<Text style={styles.name}>
									{changes ? `${changes} change${changes > 1 ? 's' : ''} to save` : 'No changes'}
								</Text>
								<Text style={styles.hint}>{total} ICU beds free</Text>
							</View>
							<AppButton
								variant="primary"
								formAction
								loading={saving}
								disabled={saving}
								onPress={() => void save()}
							>
								{'Save & update'}
							</AppButton>
						</View>
					</AppFooterBar>
				) : undefined
			}
		>
			{draft && saved ? (
				<>
					<View style={styles.card}>
						{BED_TYPES.map((type, index) => (
							<View key={type} style={[styles.row, index < BED_TYPES.length - 1 && styles.divider]}>
								{row(
									BED_INFO[type].name,
									BED_INFO[type].partnerHint,
									draft.beds[type],
									saved.beds[type],
									(next) => change({ beds: { ...draft.beds, [type]: next } })
								)}
							</View>
						))}
					</View>

					<View style={styles.card}>
						<View style={styles.row}>
							{row(
								'Ventilators free',
								'Across all ICU units',
								draft.ventilators,
								saved.ventilators,
								(next) => change({ ventilators: next })
							)}
						</View>
					</View>

					<View style={styles.card}>
						<View style={styles.row}>
							<View style={styles.flex}>
								<Text style={styles.name}>Accepting new admissions</Text>
								<Text style={styles.hint}>
									Turn off to show “Not accepting now”, even if beds are free.
								</Text>
							</View>
							<AppToggle
								value={draft.accepting}
								onValueChange={(accepting) => change({ accepting })}
								accessibilityLabel="Accepting new admissions"
								size="small"
							/>
						</View>
					</View>
				</>
			) : null}
		</ProfileScreen>
	)
}

const styles = StyleSheet.create({
	flex: { flex: 1, minWidth: 0 },
	card: { paddingHorizontal: 16, backgroundColor: APP_COLORS.surface },
	row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, paddingVertical: 10 },
	divider: { borderBottomWidth: 1, borderBottomColor: APP_COLORS.divider },
	name: { fontSize: 15, lineHeight: 20, fontWeight: '700', color: APP_COLORS.ink },
	hint: { fontSize: 12, lineHeight: 16, color: APP_COLORS.inkMuted },
	hintChanged: { color: APP_COLORS.primary, fontWeight: '700' },
	footerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
})
