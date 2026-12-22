// The bookings a leave, break or change of hours would cancel, shown inside the confirmation sheet before it is saved: the accepted
// appointments and the booking requests still waiting for the doctor. The patients are notified.

import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { APP_COLORS } from '../../../../config/theme'
import type { OverridePreview, OverridePreviewItem } from '../../doctor/doctorProfileService'
import { formatTime } from '../availabilityUtils'

type SectionProps = { title: string; note: string; items: OverridePreviewItem[] }

function Section({ title, note, items }: SectionProps) {
	if (items.length === 0) return null
	return (
		<View style={styles.section}>
			<Text style={styles.title}>
				{title} ({items.length})
			</Text>
			<Text style={styles.note}>{note}</Text>
			<View style={styles.list}>
				{items.map((item, i) => (
					<View key={item.id} style={[styles.row, i > 0 && styles.rowBorder]}>
						<Text style={styles.name} numberOfLines={1}>
							{item.patient_name ?? 'Patient'}
						</Text>
						<Text style={styles.time}>
							{formatTime(item.start_time)} – {formatTime(item.end_time)}
						</Text>
					</View>
				))}
			</View>
		</View>
	)
}

export function BlockedBookingsList({ preview }: { preview: OverridePreview }) {
	return (
		<View style={styles.wrap}>
			<Section
				title="Accepted appointments"
				note="Already confirmed. They will be cancelled."
				items={preview.accepted}
			/>
			<Section
				title="Booking requests"
				note="Not confirmed yet. They will be cancelled too, so the patient can book another time."
				items={preview.requests}
			/>
			<Section
				title="Already checked in"
				note="At the clinic now, so not cancelled. Please see them, or cancel the visit yourself."
				items={preview.checked_in}
			/>
		</View>
	)
}

const styles = StyleSheet.create({
	wrap: { gap: 14 },
	section: { gap: 4 },
	title: { fontSize: 14, lineHeight: 20, fontWeight: '800', color: APP_COLORS.ink },
	note: { fontSize: 12, lineHeight: 17, color: APP_COLORS.inkMuted },
	list: {
		marginTop: 4,
		borderWidth: 1,
		borderColor: APP_COLORS.cardBorder,
		borderRadius: 12,
		overflow: 'hidden',
	},
	row: {
		flexDirection: 'row',
		justifyContent: 'space-between',
		alignItems: 'center',
		gap: 12,
		paddingHorizontal: 12,
		paddingVertical: 10,
	},
	rowBorder: { borderTopWidth: 1, borderTopColor: APP_COLORS.cardBorder },
	name: { flex: 1, fontSize: 13, lineHeight: 18, fontWeight: '700', color: APP_COLORS.ink },
	time: { fontSize: 13, lineHeight: 18, color: APP_COLORS.inkMuted },
})
