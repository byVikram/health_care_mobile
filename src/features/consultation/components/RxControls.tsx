// src/features/consultation/components/RxControls.tsx
//
// Two small controls the Consultation design draws its own way, shared by the cards of Today's consultation:
//   TrackSwitch: a segmented switch on a tinted track (the two page tabs, Type / Scribble, before / after food, days / weeks / months).
//   RxSearchField: the 44px search box of the Medicines and Tests cards.
// The common AppSegmentedControl and AppSearchBar are not used here: their track, border and label colours differ from the design.
// Display only.

import React from 'react'
import { StyleProp, StyleSheet, Text, TextInput, TouchableOpacity, View, ViewStyle } from 'react-native'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { APP_COLORS } from '../../../config/theme'

type IconName = keyof typeof MaterialCommunityIcons.glyphMap

export type TrackOption<T extends string> = { value: T; label: string; icon?: IconName }

type TrackProps<T extends string> = {
	options: TrackOption<T>[]
	value: T
	onChange: (value: T) => void
	/** Track colour: the design uses mint for the page tabs, grey for the rest. */
	trackColor: string
	/** Segment height; the track adds its padding. */
	height: number
	/** Segment radius; the track is 3px rounder. */
	radius: number
	fontSize: number
	/** Padding / gap between segments. */
	inset?: number
	/** Label colour of the segments that are not selected. */
	idleColor?: string
	tabs?: boolean
	accessibilityLabel?: string
	style?: StyleProp<ViewStyle>
}

export function TrackSwitch<T extends string>({
	options,
	value,
	onChange,
	trackColor,
	height,
	radius,
	fontSize,
	inset = 4,
	idleColor = APP_COLORS.inkMuted,
	tabs = false,
	accessibilityLabel,
	style,
}: TrackProps<T>) {
	return (
		<View
			accessibilityRole={tabs ? 'tablist' : 'radiogroup'}
			accessibilityLabel={accessibilityLabel}
			style={[
				styles.track,
				{ backgroundColor: trackColor, padding: inset, gap: inset, borderRadius: radius + 3 },
				style,
			]}
		>
			{options.map((o) => {
				const on = o.value === value
				const color = on ? APP_COLORS.ink : idleColor
				return (
					<TouchableOpacity
						key={o.value}
						activeOpacity={0.85}
						onPress={() => onChange(o.value)}
						accessibilityRole={tabs ? 'tab' : 'radio'}
						accessibilityState={tabs ? { selected: on } : { checked: on }}
						style={[styles.segment, { height, borderRadius: radius }, on && styles.segmentOn]}
					>
						{!!o.icon && <MaterialCommunityIcons name={o.icon} size={16} color={color} />}
						<Text style={{ fontSize, fontWeight: '700', color }} numberOfLines={1}>
							{o.label}
						</Text>
					</TouchableOpacity>
				)
			})}
		</View>
	)
}

type SearchProps = {
	value: string
	onChangeText: (text: string) => void
	placeholder: string
	onFocus?: () => void
}

export function RxSearchField({ value, onChangeText, placeholder, onFocus }: SearchProps) {
	return (
		<View style={styles.search}>
			<MaterialCommunityIcons name="magnify" size={20} color={APP_COLORS.inkMuted} />
			<TextInput
				value={value}
				onChangeText={onChangeText}
				onFocus={onFocus}
				placeholder={placeholder}
				placeholderTextColor={APP_COLORS.inkMuted}
				autoCorrect={false}
				autoCapitalize="none"
				returnKeyType="search"
				style={styles.searchInput}
				accessibilityLabel={placeholder}
			/>
		</View>
	)
}

const styles = StyleSheet.create({
	track: { flexDirection: 'row' },
	segment: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
	segmentOn: {
		backgroundColor: '#FFFFFF',
		shadowColor: APP_COLORS.shadow,
		shadowOffset: { width: 0, height: 1 },
		shadowOpacity: 0.12,
		shadowRadius: 3,
		elevation: 1,
	},
	search: {
		height: 44,
		paddingHorizontal: 12,
		borderRadius: 10,
		borderWidth: 1,
		borderColor: '#9AAFB2',
		backgroundColor: '#FFFFFF',
		flexDirection: 'row',
		alignItems: 'center',
		gap: 8,
	},
	searchInput: { flex: 1, minWidth: 0, padding: 0, fontSize: 15, color: APP_COLORS.ink },
})
