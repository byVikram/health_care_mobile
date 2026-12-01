// What happens on one special day, shown right under the date strip (no bottom sheet): "Unavailable all day", "Take a break" (the weekly
// hours minus a window) or "Change my hours" (Morning / Afternoon / Evening ranges that replace that day's weekly hours), with Save, and
// "Remove special day" for a date that already has one. Mount it with `key={date}` so each date starts from its own values.

import React, { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { AppButton, AppInfoBanner, AppRadioCard } from '../../../../components/common'
import { APP_COLORS } from '../../../../config/theme'
import {
	DAY_SHORT,
	dayRanges,
	emptyDay,
	formatRange,
	overrideKind,
	parseIsoDate,
	rangeError,
	rangesToDay,
	SECTION_KEYS,
	subtractBreak,
	toMinutes,
	type DateOverride,
	type DaySections as DaySectionsValue,
	type TimeRange,
} from '../availabilityUtils'
import { DaySections } from './DaySections'

export type OverridePanelProps = {
	/** The date (YYYY-MM-DD). */
	date: string
	/** The special day this date already has; null = a new one. */
	initial: DateOverride | null
	offLabel: string
	/** The weekly ranges that apply on a date (YYYY-MM-DD). Given = the "Take a break" option is offered. */
	weeklyRanges?: (iso: string) => TimeRange[]
	/** Confirmed visits already booked on the date: shows a warning when there are some. */
	booked?: number
	onSave: (o: Pick<DateOverride, 'date' | 'off' | 'ranges'>) => Promise<void>
	/** Remove the special day (only offered when the date has one). */
	onRemove?: () => void
}

const dateLabel = (iso: string) => {
	const d = parseIsoDate(iso)
	return `${DAY_SHORT[d.getDay()]} ${d.getDate()} ${d.toLocaleString('en-GB', { month: 'short' })}`
}

export function OverridePanel({
	date,
	initial,
	offLabel,
	weeklyRanges,
	booked = 0,
	onSave,
	onRemove,
}: OverridePanelProps) {
	// A date that already has a special day opens on its own kind with its own times: a break shows the time that is cut out of the usual hours,
	// different hours show the hours that are open.
	const usual = weeklyRanges?.(date) ?? []
	const kind = initial ? overrideKind(initial, usual) : 'off'
	const [mode, setMode] = useState<'off' | 'hours' | 'break'>(kind)
	const [breaks, setBreaks] = useState<DaySectionsValue>(() =>
		initial && kind === 'break'
			? rangesToDay(
					initial.ranges.reduce((left, r) => subtractBreak(left, toMinutes(r.start), toMinutes(r.end)), usual)
				)
			: emptyDay()
	)
	const [day, setDay] = useState<DaySectionsValue>(() =>
		initial && kind === 'hours' ? rangesToDay(initial.ranges) : emptyDay()
	)
	const [saving, setSaving] = useState(false)

	const off = mode === 'off'
	const hasErrors = SECTION_KEYS.some((k) => day[k].some((_, i) => rangeError(day, k, i) !== null))

	// "Take a break": the date's weekly hours with every chosen break cut out
	const weekly = weeklyRanges?.(date) ?? []
	const breakRanges = dayRanges(breaks)
	const breakHasErrors = SECTION_KEYS.some((k) => breaks[k].some((_, i) => rangeError(breaks, k, i) !== null))
	const afterBreak = breakRanges.reduce(
		(left, r) => subtractBreak(left, toMinutes(r.start), toMinutes(r.end)),
		weekly
	)
	const breakValid =
		breakRanges.length > 0 &&
		!breakHasErrors &&
		afterBreak.length > 0 &&
		JSON.stringify(afterBreak) !== JSON.stringify(weekly)

	const canSave =
		!saving &&
		(mode === 'off' ||
			(mode === 'hours' && dayRanges(day).length > 0 && !hasErrors) ||
			(mode === 'break' && breakValid))

	const save = async () => {
		setSaving(true)
		try {
			await onSave({
				date,
				off,
				ranges: mode === 'off' ? [] : mode === 'break' ? afterBreak : dayRanges(day),
			})
		} finally {
			setSaving(false)
		}
	}

	return (
		<View style={styles.panel}>
			<Text style={styles.title}>{initial ? `Edit ${dateLabel(date)}` : `Add ${dateLabel(date)}`}</Text>
			<Text style={styles.label}>On this date</Text>
			<View style={styles.modes}>
				<AppRadioCard
					title={offLabel}
					subtitle="No bookings on this date"
					selected={mode === 'off'}
					onPress={() => setMode('off')}
				/>
				{weeklyRanges && (
					<AppRadioCard
						title="Take a break"
						subtitle="Block part of the day, e.g. 10–11 AM"
						selected={mode === 'break'}
						onPress={() => setMode('break')}
					/>
				)}
				<AppRadioCard
					title="Change my hours"
					subtitle="Start or finish at a different time on this day"
					selected={mode === 'hours'}
					onPress={() => setMode('hours')}
				/>
			</View>

			{booked > 0 && (
				<AppInfoBanner
					tone="warning"
					icon="alert-outline"
					title={`${booked} booked visit${booked > 1 ? 's' : ''} on this date`}
					subtitle="Already booked visits stay. This only stops new bookings, so cancel or reschedule them from Bookings."
				/>
			)}

			{mode === 'break' && (
				<>
					<Text style={styles.label}>Time off during the day</Text>
					{weekly.length ? (
						<>
							<Text style={styles.hint}>Your hours that day: {weekly.map(formatRange).join(', ')}</Text>
							<DaySections day={breaks} onChange={setBreaks} />
							<Text style={styles.hint}>
								{breakValid
									? `You'll be available ${afterBreak.map(formatRange).join(', ')} on this day.`
									: breakRanges.length && !breakHasErrors && afterBreak.length === 0
										? `That break covers all your hours. Choose "${offLabel}" instead.`
										: 'Add the time you need off, inside your hours for this day.'}
							</Text>
						</>
					) : (
						<Text style={styles.hint}>
							You have no weekly hours on this day, so there is nothing to take a break from.
						</Text>
					)}
				</>
			)}

			{mode === 'hours' && (
				<>
					<Text style={styles.label}>Hours for this date</Text>
					<DaySections day={day} onChange={setDay} />
				</>
			)}

			<AppButton variant="primary" size="lg" softDisabled onPress={save} disabled={!canSave} loading={saving}>
				Save
			</AppButton>
			{initial && onRemove && (
				<AppButton variant="outline" size="md" icon="trash-can-outline" onPress={onRemove} disabled={saving}>
					Remove special day
				</AppButton>
			)}
		</View>
	)
}

const styles = StyleSheet.create({
	panel: {
		gap: 10,
		paddingTop: 4,
	},
	title: {
		fontSize: 16,
		lineHeight: 22,
		fontWeight: '800',
		color: APP_COLORS.ink,
	},
	label: {
		fontSize: 13,
		lineHeight: 18,
		fontWeight: '700',
		color: APP_COLORS.ink,
	},
	modes: {
		gap: 8,
	},
	hint: {
		fontSize: 13,
		lineHeight: 18,
		color: APP_COLORS.inkMuted,
	},
})

export default OverridePanel
