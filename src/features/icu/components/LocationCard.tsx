// The design's still map card (a grid with a pin). The app has no map view: directions open the phone's maps app.

import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { APP_COLORS } from '../../../config/theme'

const LINES = [1, 2, 3, 4, 5]

export function LocationCard({ label }: { label?: string }) {
	return (
		<View style={styles.card} accessibilityRole="image" accessibilityLabel={label || 'Location'}>
			{LINES.map((i) => (
				<View key={`h${i}`} style={[styles.horizontal, { top: `${i * 17}%` }]} />
			))}
			{LINES.map((i) => (
				<View key={`v${i}`} style={[styles.vertical, { left: `${i * 17}%` }]} />
			))}
			<MaterialCommunityIcons name="map-marker" size={36} color={APP_COLORS.primary} />
			{label ? <Text style={styles.label}>{label}</Text> : null}
		</View>
	)
}

const styles = StyleSheet.create({
	card: {
		height: 132,
		borderRadius: 14,
		overflow: 'hidden',
		alignItems: 'center',
		justifyContent: 'center',
		backgroundColor: APP_COLORS.mint,
	},
	horizontal: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: APP_COLORS.divider },
	vertical: { position: 'absolute', top: 0, bottom: 0, width: 1, backgroundColor: APP_COLORS.divider },
	label: {
		marginTop: 2,
		paddingHorizontal: 8,
		borderRadius: 6,
		backgroundColor: APP_COLORS.surface,
		fontSize: 12,
		lineHeight: 18,
		fontWeight: '700',
		color: APP_COLORS.ink,
	},
})
