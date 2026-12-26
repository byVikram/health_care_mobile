// src/features/consultation/components/ReferralFollowUp.tsx
//
// The last two blocks of Today's consultation: the optional referral to another doctor (a row that opens the refer sheet, or the chosen
// doctor with Change / Remove) and the follow-up choice (2 weeks, 1 month, 3 months, or a custom date picked with the shared AppCalendar;
// tapping the chosen one again clears it, there is no "None" button).
// Display only: the page owns the referral and the follow-up and the sheet that picks the doctor.

import React from 'react'
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { AppCalendar, AppIconTile, AppSoftCard } from '../../../components/common'
import { APP_COLORS } from '../../../config/theme'
import { formatApiDateForDisplay, formatDateStringForApi } from '../../../utils/date'
import {
	FOLLOW_UP_OPTIONS,
	followUpDateLabel,
	followUpEarliestDate,
	type FollowUpOption,
	type RxReferral,
} from '../consultationRx'

type ReferralProps = {
	referral: RxReferral | null
	onOpen: () => void
	onRemove: () => void
}

const initials = (name: string): string =>
	name
		.replace(/^dr\.?\s+/i, '')
		.split(/\s+/)
		.filter(Boolean)
		.slice(0, 2)
		.map((part) => part[0]?.toUpperCase())
		.join('')

export function ReferralBlock({ referral, onOpen, onRemove }: ReferralProps) {
	if (!referral) {
		return (
			<TouchableOpacity
				onPress={onOpen}
				activeOpacity={0.8}
				style={styles.row}
				accessibilityRole="button"
				accessibilityLabel="Refer to another doctor"
			>
				<AppIconTile icon="account-arrow-right-outline" tone="mint" size={40} radius={12} />
				<View style={styles.rowText}>
					<Text style={styles.title}>Refer to another doctor</Text>
					<Text style={styles.muted}>Optional · goes out with the prescription</Text>
				</View>
				<MaterialCommunityIcons name="chevron-right" size={22} color={APP_COLORS.inkMuted} />
			</TouchableOpacity>
		)
	}
	const { doctor, note } = referral
	return (
		<AppSoftCard radius={14} padding={14} style={styles.card} accessibilityLabel="Referral">
			<View style={styles.between}>
				<Text style={styles.title}>{referral.sent ? 'Referral sent' : 'Referral'}</Text>
				{!referral.sent && (
					<View style={styles.actions}>
						<TouchableOpacity onPress={onOpen} style={styles.changeBtn} accessibilityRole="button">
							<Text style={styles.changeText}>Change</Text>
						</TouchableOpacity>
						<TouchableOpacity
							onPress={onRemove}
							style={styles.iconBtn}
							accessibilityRole="button"
							accessibilityLabel="Remove referral"
						>
							<MaterialCommunityIcons name="close" size={18} color={APP_COLORS.inkMuted} />
						</TouchableOpacity>
					</View>
				)}
			</View>
			<View style={styles.doctor}>
				<View style={styles.initials}>
					<Text style={styles.initialsText}>{initials(doctor.name)}</Text>
				</View>
				<View style={styles.doctorText}>
					<Text style={styles.doctorName}>{doctor.name}</Text>
					{!!doctor.specialities?.[0] && <Text style={styles.muted}>{doctor.specialities[0]}</Text>}
				</View>
			</View>
			{!!note.trim() && <Text style={styles.note}>{note.trim()}</Text>}
		</AppSoftCard>
	)
}

type FollowUpProps = {
	value: FollowUpOption
	onChange: (option: FollowUpOption) => void
	/** The picked date of 'custom' as 'YYYY-MM-DD' ('' until picked). */
	customDate: string
	onCustomDateChange: (iso: string) => void
	disabled?: boolean
}

/** Not a card: a heading and four choices straight on the page, as in the design. Tapping the chosen one again clears the follow-up. */
export function FollowUpCard({ value, onChange, customDate, onCustomDateChange, disabled }: FollowUpProps) {
	return (
		<View style={styles.followWrap} accessibilityLabel="Follow-up">
			<Text style={styles.title}>Follow-up</Text>
			<View style={styles.grid} accessibilityRole="radiogroup">
				{FOLLOW_UP_OPTIONS.map((f) => {
					const on = value === f.id
					return (
						<TouchableOpacity
							key={f.id}
							disabled={disabled}
							onPress={() => onChange(on ? 'none' : f.id)}
							accessibilityRole="radio"
							accessibilityState={{ selected: on, disabled }}
							style={[styles.option, on && styles.optionOn]}
						>
							<Text style={[styles.optionLabel, on && styles.optionLabelOn]}>{f.label}</Text>
							<Text style={styles.optionDate} numberOfLines={1}>
								{followUpDateLabel(f.id, customDate)}
							</Text>
						</TouchableOpacity>
					)
				})}
			</View>
			{value === 'custom' && (
				<View style={styles.customDate}>
					<Text style={styles.customLabel}>Follow-up date</Text>
					<AppCalendar
						value={formatApiDateForDisplay(customDate)}
						onChange={(picked) => onCustomDateChange(formatDateStringForApi(picked) ?? '')}
						placeholder="Pick a date"
						modalTitle="Follow-up date"
						minimumDate={followUpEarliestDate()}
					/>
				</View>
			)}
		</View>
	)
}

const styles = StyleSheet.create({
	row: {
		paddingVertical: 12,
		paddingHorizontal: 14,
		borderRadius: 14,
		backgroundColor: APP_COLORS.surface,
		borderWidth: 1,
		borderColor: APP_COLORS.divider,
		flexDirection: 'row',
		alignItems: 'center',
		gap: 12,
	},
	rowText: { flex: 1, minWidth: 0, gap: 2 },
	card: { gap: 8 },
	between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
	actions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
	title: { fontSize: 15, lineHeight: 20, fontWeight: '800', color: APP_COLORS.ink },
	muted: { fontSize: 12, lineHeight: 16, color: APP_COLORS.inkMuted },
	changeBtn: {
		height: 32,
		paddingHorizontal: 10,
		borderRadius: 8,
		borderWidth: 1,
		borderColor: APP_COLORS.divider,
		backgroundColor: '#FFFFFF',
		alignItems: 'center',
		justifyContent: 'center',
	},
	changeText: { fontSize: 13, fontWeight: '800', color: APP_COLORS.primary },
	iconBtn: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
	doctor: {
		paddingVertical: 10,
		paddingHorizontal: 12,
		borderRadius: 12,
		backgroundColor: APP_COLORS.pageBg,
		flexDirection: 'row',
		alignItems: 'center',
		gap: 12,
	},
	initials: {
		width: 40,
		height: 40,
		borderRadius: 12,
		backgroundColor: APP_COLORS.mint,
		alignItems: 'center',
		justifyContent: 'center',
	},
	initialsText: { fontSize: 13, fontWeight: '800', color: APP_COLORS.primary },
	doctorText: { flex: 1, minWidth: 0, gap: 1 },
	doctorName: { fontSize: 14, lineHeight: 19, fontWeight: '700', color: APP_COLORS.ink },
	note: { fontSize: 13, lineHeight: 18, color: '#3F5357' },

	followWrap: { gap: 8 },
	grid: { flexDirection: 'row', gap: 6 },
	option: {
		flex: 1,
		minHeight: 52,
		paddingVertical: 6,
		paddingHorizontal: 2,
		borderWidth: 1.5,
		borderRadius: 10,
		borderColor: APP_COLORS.divider,
		backgroundColor: APP_COLORS.surface,
		alignItems: 'center',
		justifyContent: 'center',
		gap: 1,
	},
	optionOn: { borderColor: APP_COLORS.primary, backgroundColor: APP_COLORS.mint },
	optionLabel: { fontSize: 13, fontWeight: '700', color: APP_COLORS.inkMuted },
	optionLabelOn: { color: APP_COLORS.ink },
	optionDate: { fontSize: 11, lineHeight: 14, fontWeight: '600', color: APP_COLORS.inkMuted },
	customDate: { gap: 4 },
	customLabel: { fontSize: 12, lineHeight: 16, fontWeight: '700', color: APP_COLORS.inkMuted },
})
