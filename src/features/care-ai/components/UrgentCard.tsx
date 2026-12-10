// src/features/care-ai/components/UrgentCard.tsx
//
// "This needs urgent care": the red card shown for an emergency symptom, with a one-tap Call 108 icon at its right.

import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { AppIconButton } from '../../../components/common'
import { APP_COLORS } from '../../../config/theme'
import { callPhone } from '../../../utils/maps'
import { CARE_AI } from '../careAiTheme'

const EMERGENCY_NUMBER = '108'

type Props = {
	title: string
	body: string
}

export function UrgentCard({ title, body }: Props) {
	return (
		<View style={styles.card} accessibilityRole="alert">
			<View style={styles.top}>
				<View style={styles.text}>
					<Text style={styles.title}>{title}</Text>
					<Text style={styles.body}>{body}</Text>
				</View>
				<AppIconButton
					icon="phone"
					circle
					size={40}
					iconSize={20}
					backgroundColor={APP_COLORS.danger}
					iconColor="#FFFFFF"
					accessibilityLabel={`Call ${EMERGENCY_NUMBER}`}
					onPress={() => callPhone(EMERGENCY_NUMBER)}
				/>
			</View>
		</View>
	)
}

const styles = StyleSheet.create({
	card: {
		padding: 14,
		borderRadius: 14,
		backgroundColor: APP_COLORS.dangerBg,
		borderWidth: 1,
		borderColor: CARE_AI.urgentBorder,
	},
	top: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
	text: { flex: 1, minWidth: 0, gap: 2 },
	title: { fontSize: 15, lineHeight: 20, fontWeight: '800', color: APP_COLORS.danger },
	body: { fontSize: 13, lineHeight: 19, color: CARE_AI.urgentBody },
})
