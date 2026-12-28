// "Life-threatening emergency? Call an ambulance first." with the Call 108 button.

import React from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { APP_COLORS } from '../../../config/theme'
import { callPhone } from '../../../utils/maps'

const AMBULANCE_NUMBER = '108'

export function AmbulanceBanner() {
	return (
		<View style={styles.banner}>
			<MaterialCommunityIcons name="ambulance" size={24} color={APP_COLORS.danger} />
			<Text style={styles.text}>Life-threatening emergency? Call an ambulance first.</Text>
			<Pressable
				style={styles.button}
				onPress={() => void callPhone(AMBULANCE_NUMBER)}
				accessibilityRole="button"
				accessibilityLabel="Call 108 for an ambulance"
			>
				<Text style={styles.buttonText}>Call 108</Text>
			</Pressable>
		</View>
	)
}

const styles = StyleSheet.create({
	banner: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 10,
		padding: 12,
		borderRadius: 14,
		backgroundColor: APP_COLORS.dangerBg,
	},
	text: { flex: 1, fontSize: 13, lineHeight: 18, fontWeight: '700', color: APP_COLORS.ink },
	button: {
		minHeight: 40,
		justifyContent: 'center',
		paddingHorizontal: 14,
		borderRadius: 10,
		backgroundColor: APP_COLORS.danger,
	},
	buttonText: { fontSize: 13, lineHeight: 18, fontWeight: '800', color: APP_COLORS.surface },
})
