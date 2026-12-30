// src/features/consultation/components/VisitOverview.tsx
//
// The top of "Today's consultation": why the patient came ("Reason for visit", with how long and how bad), and a folded
// "Medical history" card that opens to what the doctor needs to know before prescribing: allergies first, then the chronic
// conditions, the medicines they take now, past surgeries, family history and lifestyle.
// Kept compact: folded it is one line (the allergy first, then counts), open it shows the details once and no longer repeats that line.
// Display only: everything comes in as props from the patient's profile and the booking.

import React, { useState } from 'react'
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { AppIconTile, AppSoftCard } from '../../../components/common'
import { APP_COLORS, TONES } from '../../../config/theme'

export type HistoryFact = { label: string; value: string }

type Props = {
	reasonText: string
	/** "2 weeks", "Moderate": small chips beside the title. */
	reasonTags: string[]
	allergies: string[]
	conditions: string[]
	medicines: string[]
	pastSurgeries: string
	familyHistory: string
	/** Smoking, alcohol, exercise, diet, sleep: only the ones the patient filled in, each with its own label. */
	lifestyle: HistoryFact[]
}

/** What a patient types when there is nothing to list: "None", "N/A", "No known allergies". It is not an entry. */
const NOTHING =
	/^(none|nil|no|nkda|n\/?a|not applicable|no known( drug)? allergies|no allergies|no medicines?|no medications?)\.?$/i
const entries = (items: string[]) => items.filter((item) => !NOTHING.test(item.trim()))
const text = (value: string) => (NOTHING.test(value.trim()) ? '' : value)

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
/** "never" -> "Never": the profile keeps what the patient picked in whatever case it was typed. */
const sentence = (value: string) => (value ? value.charAt(0).toUpperCase() + value.slice(1) : value)

function Section({ label, children }: { label: string; children: React.ReactNode }) {
	return (
		<View style={styles.section}>
			<Text style={styles.label}>{label}</Text>
			{children}
		</View>
	)
}

function Chips({ items, tone }: { items: string[]; tone: 'mint' | 'peach' }) {
	const colours = TONES[tone]
	return (
		<View style={styles.chips}>
			{items.map((item, i) => (
				<View key={`${item}-${i}`} style={[styles.chip, { backgroundColor: colours.bg }]}>
					<Text style={[styles.chipText, { color: colours.ink }]}>{item}</Text>
				</View>
			))}
		</View>
	)
}

export function VisitOverview({
	reasonText,
	reasonTags,
	allergies: allergyEntries,
	conditions: conditionEntries,
	medicines: medicineEntries,
	pastSurgeries: pastSurgeriesText,
	familyHistory: familyHistoryText,
	lifestyle,
}: Props) {
	const [open, setOpen] = useState(false)
	const allergies = entries(allergyEntries)
	const conditions = entries(conditionEntries)
	const medicines = entries(medicineEntries)
	const pastSurgeries = text(pastSurgeriesText)
	const familyHistory = text(familyHistoryText)
	const hasSummary =
		allergies.length > 0 ||
		conditions.length > 0 ||
		medicines.length > 0 ||
		!!pastSurgeries ||
		!!familyHistory ||
		lifestyle.length > 0
	// Folded: the allergy is named (the one thing to see before prescribing), the rest are counts, so the line stays short.
	const sub = [
		allergies.length ? `Allergic: ${allergies.slice(0, 2).join(', ')}${allergies.length > 2 ? '…' : ''}` : '',
		conditions.length ? plural(conditions.length, 'condition', 'conditions') : '',
		medicines.length ? plural(medicines.length, 'medicine', 'medicines') : '',
	]
		.filter(Boolean)
		.join(' · ')
	const sections: React.ReactNode[] = []
	if (allergies.length)
		sections.push(
			<Section key="allergies" label="ALLERGIES">
				<Chips items={allergies} tone="peach" />
			</Section>
		)
	if (conditions.length)
		sections.push(
			<Section key="conditions" label="CHRONIC CONDITIONS">
				<Chips items={conditions} tone="mint" />
			</Section>
		)
	if (medicines.length)
		sections.push(
			<Section key="medicines" label={`CURRENT MEDICINES · ${medicines.length}`}>
				{medicines.map((m, i) => (
					<View key={`${m}-${i}`} style={styles.medRow}>
						<MaterialCommunityIcons name="pill" size={16} color={APP_COLORS.primary} />
						<Text style={styles.medText}>{m}</Text>
					</View>
				))}
			</Section>
		)
	if (pastSurgeries)
		sections.push(
			<Section key="surgeries" label="PAST SURGERIES">
				<Text style={styles.value}>{pastSurgeries}</Text>
			</Section>
		)
	if (familyHistory)
		sections.push(
			<Section key="family" label="FAMILY HISTORY">
				<Text style={styles.value}>{familyHistory}</Text>
			</Section>
		)
	if (lifestyle.length)
		sections.push(
			<Section key="lifestyle" label="LIFESTYLE">
				<View style={styles.facts}>
					{lifestyle.map((fact) => (
						<Text key={fact.label} style={styles.fact}>
							<Text style={styles.factLabel}>{fact.label} </Text>
							<Text style={styles.factValue}>{sentence(fact.value)}</Text>
						</Text>
					))}
				</View>
			</Section>
		)

	return (
		<>
			{!!reasonText && (
				<AppSoftCard radius={14} style={styles.reason} accessibilityLabel="Reason for visit">
					<View style={styles.rowBetween}>
						<Text style={styles.cardTitle}>Reason for visit</Text>
						<View style={styles.tags}>
							{reasonTags.map((tag) => (
								<View key={tag} style={styles.tag}>
									<Text style={styles.tagText}>{tag}</Text>
								</View>
							))}
						</View>
					</View>
					<Text style={styles.reasonText}>&ldquo;{reasonText}&rdquo;</Text>
				</AppSoftCard>
			)}

			<TouchableOpacity
				activeOpacity={hasSummary ? 0.8 : 1}
				onPress={() => hasSummary && setOpen((v) => !v)}
				accessibilityRole="button"
				accessibilityState={{ expanded: open, disabled: !hasSummary }}
				style={styles.toggle}
			>
				<AppIconTile icon="heart-outline" tone="mint" size={40} radius={12} />
				<View style={styles.toggleText}>
					<Text style={styles.cardTitle}>Medical history</Text>
					{!open && (
						<Text style={styles.muted} numberOfLines={1}>
							{hasSummary ? sub || 'Tap to see the details' : 'Nothing recorded by the patient yet'}
						</Text>
					)}
				</View>
				{hasSummary && (
					<MaterialCommunityIcons
						name={open ? 'chevron-up' : 'chevron-down'}
						size={20}
						color={APP_COLORS.inkMuted}
					/>
				)}
			</TouchableOpacity>

			{open && hasSummary && (
				<AppSoftCard radius={14} padding={12} style={styles.summary} accessibilityLabel="Medical history">
					{sections}
				</AppSoftCard>
			)}
		</>
	)
}

const styles = StyleSheet.create({
	reason: { gap: 6 },
	rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
	cardTitle: { fontSize: 15, lineHeight: 20, fontWeight: '800', color: APP_COLORS.ink },
	tags: { flexShrink: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 6 },
	tag: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9999, backgroundColor: APP_COLORS.neutralBg },
	tagText: { fontSize: 12, lineHeight: 16, fontWeight: '700', color: '#3F5357' },
	reasonText: { fontSize: 14, lineHeight: 20, color: APP_COLORS.ink },

	toggle: {
		padding: 12,
		borderRadius: 14,
		backgroundColor: APP_COLORS.surface,
		borderWidth: 1,
		borderColor: APP_COLORS.divider,
		flexDirection: 'row',
		alignItems: 'center',
		gap: 12,
	},
	toggleText: { flex: 1, minWidth: 0 },
	muted: { fontSize: 12, lineHeight: 16, color: APP_COLORS.inkMuted },

	summary: { gap: 10 },
	section: { gap: 4 },
	label: { fontSize: 11, lineHeight: 14, fontWeight: '800', letterSpacing: 0.66, color: APP_COLORS.inkMuted },
	chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
	chip: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 9999 },
	chipText: { fontSize: 13, lineHeight: 18, fontWeight: '700' },
	medRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
	medText: { flex: 1, fontSize: 14, lineHeight: 20, fontWeight: '700', color: APP_COLORS.ink },
	value: { fontSize: 14, lineHeight: 20, fontWeight: '600', color: APP_COLORS.ink },
	facts: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 2, columnGap: 14 },
	fact: { fontSize: 14, lineHeight: 20 },
	factLabel: { color: APP_COLORS.inkMuted },
	factValue: { fontWeight: '700', color: APP_COLORS.ink },
})
