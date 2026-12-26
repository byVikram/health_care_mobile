// src/features/consultation/components/DosePattern.tsx
//
// "1 – 0 – 1" for a medicine: the dose of the morning, afternoon and night. A half is a smaller "1/2" beside the whole number
// ("1 1/2", "1/2"), so a mixed dose does not run together at this size. The saved page draws it the same way
// (backend app/utils/prescription_image.py `_draw_pattern`). Display only.

import React from 'react'
import { StyleProp, StyleSheet, TextStyle } from 'react-native'
import type { RxMedicine, RxTime } from '../consultationRx'
import { RxText as Text } from './RxText'

/** A half is drawn at this share of the dose's size (the backend's FRACTION_SCALE). */
const FRACTION_SCALE = 0.72

const ORDER: RxTime[] = ['m', 'a', 'n']

type Props = {
	doses: RxMedicine['doses']
	style?: StyleProp<TextStyle>
}

export function DosePattern({ doses, style }: Props) {
	const size = StyleSheet.flatten(style)?.fontSize ?? 13
	const fraction = { fontSize: Math.round(size * FRACTION_SCALE) }
	return (
		<Text style={style} accessibilityLabel={ORDER.map((t) => doses[t]).join(', ')}>
			{ORDER.map((time, i) => {
				const dose = doses[time]
				const whole = Math.floor(dose)
				const half = dose - whole >= 0.5
				return (
					<Text key={time}>
						{i > 0 && ' – '}
						{half && !whole ? '' : whole}
						{half && !!whole && ' '}
						{half && <Text style={fraction}>1/2</Text>}
					</Text>
				)
			})}
		</Text>
	)
}
