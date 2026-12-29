// "Life-threatening emergency? Call an ambulance first." with the Call 108 button.

import React from 'react'
import { Pressable, StyleSheet, Text } from 'react-native'
import { AppInfoBanner } from '../../../components/common'
import { APP_COLORS } from '../../../config/theme'
import { callPhone } from '../../../utils/maps'

const AMBULANCE_NUMBER = '108'

export function AmbulanceBanner() {
	return (
		<AppInfoBanner
			tone="danger"
			icon="ambulance"
			title="Life-threatening emergency? Call an ambulance first."
			titleStyle={styles.text}
			// its own button: the banner's action chip is teal, and this call is the red one
			right={
				<Pressable
					style={styles.button}
					onPress={() => void callPhone(AMBULANCE_NUMBER)}
					accessibilityRole="button"
					accessibilityLabel="Call 108 for an ambulance"
				>
					<Text style={styles.buttonText}>Call 108</Text>
				</Pressable>
			}
		/>
	)
}

const styles = StyleSheet.create({
	text: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: APP_COLORS.ink },
	button: {
		minHeight: 40,
		justifyContent: 'center',
		paddingHorizontal: 14,
		borderRadius: 10,
		backgroundColor: APP_COLORS.danger,
	},
	buttonText: { fontSize: 13, lineHeight: 18, fontWeight: '800', color: APP_COLORS.surface },
})
