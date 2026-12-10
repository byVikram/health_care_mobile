// src/features/consultation/components/MedicinesCard.tsx
//
// "Medicines" of Today's consultation: a search of LabStack's medicines (one row per product, each strength its own row) and one block per
// medicine on the prescription (how much in the morning / afternoon / night, in halves; before / after food; for how long). The list is held by the page and goes out as data
// and as lines of the notes (see consultationRx.ts).

import React, { useState } from 'react'
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { AppSoftCard } from '../../../components/common'
import { APP_COLORS } from '../../../config/theme'
import {
	CUSTOM_DURATION,
	DOSE_MAX,
	DURATION_UNITS,
	RX_DURATIONS,
	RX_FOODS,
	RX_TIMES,
	doseText,
	formatDuration,
	newMedicine,
	stepDose,
	type DurationUnit,
	type RxFood,
	type RxMedicine,
} from '../consultationRx'
import { MIN_DRUG_QUERY, searchDrugs, useCatalogueSearch } from '../consultationCatalogue'
import { DosePattern } from './DosePattern'
import { RxSearchField, TrackSwitch } from './RxControls'

type Props = {
	meds: RxMedicine[]
	onChange: (meds: RxMedicine[]) => void
}

export function MedicinesCard({ meds, onChange }: Props) {
	const [query, setQuery] = useState('')
	// The medicine whose duration list is open, and the custom duration being typed.
	const [durationOpen, setDurationOpen] = useState<string | null>(null)
	const [custom, setCustom] = useState<{ id: string; count: string; unit: DurationUnit } | null>(null)

	const search = useCatalogueSearch(query, MIN_DRUG_QUERY, searchDrugs)
	// A product already on the prescription is not offered again.
	const suggestions = search.results.filter((s) => !meds.some((m) => m.drugId === s.drugId))
	const typed = query.trim()
	const noHit = typed.length > 1 && !search.loading && suggestions.length === 0

	const add = (name: string, drugId: string | null = null) => {
		const clean = name.trim()
		if (!clean) return
		onChange([...meds, newMedicine(clean, drugId)])
		setQuery('')
	}
	const patch = (id: string, change: Partial<RxMedicine>) =>
		onChange(meds.map((m) => (m.id === id ? { ...m, ...change } : m)))

	const pickDuration = (m: RxMedicine, value: string) => {
		if (value === CUSTOM_DURATION) {
			setCustom({ id: m.id, count: '2', unit: 'weeks' })
			patch(m.id, { duration: formatDuration('2', 'weeks') })
			return
		}
		setCustom(null)
		setDurationOpen(null)
		patch(m.id, { duration: value })
	}
	const applyCustom = (count: string, unit: DurationUnit) => {
		if (!custom) return
		setCustom({ ...custom, count, unit })
		patch(custom.id, { duration: formatDuration(count || '1', unit) })
	}

	return (
		<AppSoftCard radius={14} padding={14} style={styles.card} accessibilityLabel="Medicines">
			<View style={styles.head}>
				<Text style={styles.title}>Medicines</Text>
				<Text style={styles.count}>{meds.length ? `${meds.length} added` : 'None yet'}</Text>
			</View>

			<View>
				<RxSearchField value={query} onChangeText={setQuery} placeholder="Search medicine to prescribe" />

				{typed.length > 0 && typed.length < MIN_DRUG_QUERY && (
					<Text style={styles.hint}>Type at least {MIN_DRUG_QUERY} letters to search</Text>
				)}
				{search.loading && <Text style={styles.hint}>Searching…</Text>}
				{search.failed && (
					<Text style={styles.hint}>
						Could not load medicines ({search.reason}). You can add what you typed.
					</Text>
				)}
				{suggestions.length > 0 && (
					<View style={styles.suggestions}>
						{suggestions.map((s, i) => (
							<TouchableOpacity
								key={s.drugId}
								onPress={() => add(s.name, s.drugId)}
								style={[styles.suggestion, i > 0 && styles.rule]}
								accessibilityRole="button"
								accessibilityLabel={`Add ${s.name}`}
							>
								<Text style={styles.suggestionName}>
									<Text style={styles.bold}>{s.hit}</Text>
									{s.rest}
								</Text>
								{!!s.meta && <Text style={styles.muted}>{s.meta}</Text>}
							</TouchableOpacity>
						))}
					</View>
				)}
				{noHit && (
					<TouchableOpacity onPress={() => add(typed)} style={styles.addTyped} accessibilityRole="button">
						<Text style={styles.addTypedText}>Add “{typed}” as typed</Text>
					</TouchableOpacity>
				)}
			</View>

			{meds.length === 0 && !typed && (
				<Text style={styles.empty}>No medicines yet. Search above to add one.</Text>
			)}

			{meds.map((m) => {
				const isCustom = custom?.id === m.id
				const listOpen = durationOpen === m.id
				const options = [...RX_DURATIONS, CUSTOM_DURATION]
				return (
					<View key={m.id} style={styles.med}>
						<View style={styles.medHead}>
							<View style={styles.medTitle}>
								<Text style={styles.medName}>{m.name}</Text>
								<DosePattern doses={m.doses} style={styles.pattern} />
							</View>
							<TouchableOpacity
								onPress={() => onChange(meds.filter((x) => x.id !== m.id))}
								style={styles.iconBtn}
								accessibilityRole="button"
								accessibilityLabel={`Remove ${m.name}`}
							>
								<MaterialCommunityIcons name="close" size={18} color={APP_COLORS.inkMuted} />
							</TouchableOpacity>
						</View>

						<View style={styles.times}>
							{RX_TIMES.map((t) => {
								const dose = m.doses[t.id]
								const on = dose > 0
								const change = (direction: 1 | -1) =>
									patch(m.id, { doses: { ...m.doses, [t.id]: stepDose(dose, direction) } })
								return (
									<View
										key={t.id}
										style={[styles.timeBox, on && styles.timeBoxOn]}
										accessible
										accessibilityRole="adjustable"
										accessibilityLabel={`${t.label} dose`}
										accessibilityValue={{ text: doseText(dose) }}
										accessibilityActions={[
											{ name: 'increment', label: 'More' },
											{ name: 'decrement', label: 'Less' },
										]}
										onAccessibilityAction={(e) =>
											change(e.nativeEvent.actionName === 'increment' ? 1 : -1)
										}
									>
										<Text style={[styles.timeLabel, on && styles.timeLabelOn]}>{t.label}</Text>
										<View style={styles.stepper}>
											<TouchableOpacity
												onPress={() => change(-1)}
												disabled={dose <= 0}
												hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
												style={styles.stepBtn}
												accessibilityRole="button"
												accessibilityLabel={`Less ${t.label.toLowerCase()} dose`}
											>
												<MaterialCommunityIcons
													name="minus"
													size={16}
													color={dose <= 0 ? APP_COLORS.inkMuted : APP_COLORS.primary}
													style={dose <= 0 && styles.stepIdle}
												/>
											</TouchableOpacity>
											{/* The whole number is the figure; a half is written small beside it ("1" + "1/2"), so a mixed dose still fits the box. */}
											<Text
												style={[
													styles.doseValue,
													!on && styles.doseValueOff,
													Math.floor(dose) === 0 && dose > 0 && styles.doseHalfOnly,
												]}
												numberOfLines={1}
											>
												{dose > 0 && Math.floor(dose) === 0 ? '1/2' : Math.floor(dose)}
												{dose % 1 !== 0 && Math.floor(dose) > 0 && (
													<Text style={styles.doseFraction}> 1/2</Text>
												)}
											</Text>
											<TouchableOpacity
												onPress={() => change(1)}
												disabled={dose >= DOSE_MAX}
												hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
												style={styles.stepBtn}
												accessibilityRole="button"
												accessibilityLabel={`More ${t.label.toLowerCase()} dose`}
											>
												<MaterialCommunityIcons
													name="plus"
													size={16}
													color={APP_COLORS.primary}
												/>
											</TouchableOpacity>
										</View>
									</View>
								)
							})}
						</View>

						<View style={styles.foodRow}>
							<TrackSwitch<RxFood>
								options={RX_FOODS.map((f) => ({ value: f, label: f }))}
								value={m.food}
								onChange={(food) => patch(m.id, { food })}
								trackColor="#E3EAEB"
								height={32}
								radius={8}
								fontSize={12}
								inset={3}
								accessibilityLabel="Before or after food"
								style={styles.foodSwitch}
							/>
							<TouchableOpacity
								onPress={() => setDurationOpen(listOpen ? null : m.id)}
								style={[styles.durationBtn, listOpen && styles.durationBtnOpen]}
								accessibilityRole="button"
								accessibilityState={{ expanded: listOpen }}
								accessibilityLabel={`Duration, ${m.duration}`}
							>
								<Text style={styles.durationText} numberOfLines={1}>
									{m.duration}
								</Text>
								<MaterialCommunityIcons
									name={listOpen ? 'chevron-up' : 'chevron-down'}
									size={18}
									color={APP_COLORS.inkMuted}
								/>
							</TouchableOpacity>
						</View>

						{listOpen && (
							<View style={styles.durationList}>
								{options.map((d, i) => {
									const on = d === CUSTOM_DURATION ? isCustom : !isCustom && m.duration === d
									return (
										<TouchableOpacity
											key={d}
											onPress={() => pickDuration(m, d)}
											accessibilityRole="menuitem"
											accessibilityState={{ selected: on }}
											style={[
												styles.durationRow,
												i > 0 && styles.durationRule,
												on && styles.durationRowOn,
											]}
										>
											<Text style={[styles.durationOption, on && styles.bold]}>{d}</Text>
											{on && (
												<MaterialCommunityIcons
													name="check"
													size={20}
													color={APP_COLORS.primary}
												/>
											)}
										</TouchableOpacity>
									)
								})}
							</View>
						)}

						{listOpen && isCustom && custom && (
							<View style={styles.customRow}>
								<View style={styles.customFor}>
									<Text style={styles.forLabel}>For</Text>
									<TextInput
										value={custom.count}
										onChangeText={(t) => applyCustom(t.replace(/\D/g, '').slice(0, 3), custom.unit)}
										keyboardType="number-pad"
										maxLength={3}
										style={styles.customInput}
										accessibilityLabel="Number of days, weeks or months"
									/>
								</View>
								<TrackSwitch<DurationUnit>
									options={DURATION_UNITS.map((u) => ({ value: u.id, label: u.label }))}
									value={custom.unit}
									onChange={(unit) => applyCustom(custom.count, unit)}
									trackColor="#E3EAEB"
									height={30}
									radius={8}
									fontSize={12}
									inset={3}
									accessibilityLabel="Days, weeks or months"
									style={styles.unitSwitch}
								/>
							</View>
						)}
					</View>
				)
			})}
		</AppSoftCard>
	)
}

const styles = StyleSheet.create({
	card: { gap: 10 },
	head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
	title: { fontSize: 15, lineHeight: 20, fontWeight: '800', color: APP_COLORS.ink },
	count: { fontSize: 12, lineHeight: 16, fontWeight: '700', color: APP_COLORS.inkMuted },
	muted: { fontSize: 12, lineHeight: 16, color: APP_COLORS.inkMuted },
	empty: { fontSize: 13, lineHeight: 18, color: APP_COLORS.inkMuted },
	bold: { fontWeight: '800' },

	suggestions: {
		marginTop: 6,
		borderRadius: 10,
		borderWidth: 1,
		borderColor: '#E3EAEB',
		backgroundColor: '#FFFFFF',
		overflow: 'hidden',
		shadowColor: APP_COLORS.shadow,
		shadowOffset: { width: 0, height: 10 },
		shadowOpacity: 0.12,
		shadowRadius: 12,
		elevation: 4,
	},
	suggestion: { minHeight: 44, paddingVertical: 8, paddingHorizontal: 12, backgroundColor: '#FFFFFF' },
	hint: { marginTop: 6, fontSize: 12, lineHeight: 16, color: APP_COLORS.inkMuted },
	rule: { borderTopWidth: 1, borderTopColor: '#EEF2F3' },
	suggestionName: { fontSize: 14, lineHeight: 19, color: APP_COLORS.ink },
	addTyped: {
		marginTop: 6,
		height: 40,
		borderRadius: 9,
		borderWidth: 1,
		borderStyle: 'dashed',
		borderColor: '#9FB4B6',
		backgroundColor: '#FFFFFF',
		alignItems: 'center',
		justifyContent: 'center',
	},
	addTypedText: { fontSize: 13, fontWeight: '800', color: APP_COLORS.primary },

	med: { padding: 12, borderRadius: 12, backgroundColor: APP_COLORS.pageBg, gap: 10 },
	medHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
	medTitle: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 8 },
	medName: { fontSize: 15, lineHeight: 20, fontWeight: '700', color: APP_COLORS.ink },
	pattern: { fontSize: 12, fontWeight: '700', letterSpacing: 0.5, color: APP_COLORS.inkMuted },
	iconBtn: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },

	times: { flexDirection: 'row', gap: 6 },
	timeBox: {
		flex: 1,
		minWidth: 0,
		paddingTop: 6,
		paddingBottom: 4,
		paddingHorizontal: 4,
		borderRadius: 10,
		borderWidth: 1,
		borderColor: APP_COLORS.divider,
		backgroundColor: '#FFFFFF',
		alignItems: 'center',
		gap: 2,
	},
	timeBoxOn: { borderColor: APP_COLORS.primary, backgroundColor: APP_COLORS.mint },
	timeLabel: { fontSize: 11, lineHeight: 14, fontWeight: '700', color: APP_COLORS.inkMuted },
	timeLabelOn: { color: APP_COLORS.ink },
	stepper: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', justifyContent: 'space-between' },
	stepBtn: { width: 22, height: 28, alignItems: 'center', justifyContent: 'center' },
	stepIdle: { opacity: 0.4 },
	doseValue: {
		flexShrink: 1,
		fontSize: 15,
		lineHeight: 20,
		fontWeight: '800',
		color: APP_COLORS.ink,
		textAlign: 'center',
	},
	doseValueOff: { color: APP_COLORS.inkMuted },
	doseHalfOnly: { fontSize: 13 },
	doseFraction: { fontSize: 10, fontWeight: '700' },

	foodRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
	foodSwitch: { flex: 1 },
	durationBtn: {
		minWidth: 116,
		height: 38,
		paddingLeft: 12,
		paddingRight: 8,
		borderRadius: 10,
		borderWidth: 1.5,
		borderColor: APP_COLORS.border,
		backgroundColor: '#FFFFFF',
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-between',
		gap: 6,
	},
	durationBtnOpen: { borderColor: APP_COLORS.primary },
	durationText: { flexShrink: 1, fontSize: 14, fontWeight: '700', color: APP_COLORS.ink },

	durationList: {
		borderWidth: 1.5,
		borderColor: APP_COLORS.primary,
		borderRadius: 10,
		backgroundColor: '#FFFFFF',
		overflow: 'hidden',
	},
	durationRow: {
		height: 44,
		paddingHorizontal: 12,
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-between',
		backgroundColor: '#FFFFFF',
	},
	durationRule: { borderTopWidth: 1, borderTopColor: '#EEF2F2' },
	durationRowOn: { backgroundColor: '#F0F7F7' },
	durationOption: { fontSize: 15, color: APP_COLORS.ink },

	customRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
	customFor: { flexDirection: 'row', alignItems: 'center', gap: 6 },
	forLabel: { fontSize: 13, fontWeight: '700', color: APP_COLORS.inkMuted },
	customInput: {
		width: 56,
		height: 36,
		paddingHorizontal: 8,
		borderRadius: 9,
		borderWidth: 1,
		borderColor: APP_COLORS.divider,
		backgroundColor: '#FFFFFF',
		color: APP_COLORS.ink,
		fontSize: 14,
		fontWeight: '700',
		textAlign: 'center',
	},
	unitSwitch: { flex: 1 },
})
