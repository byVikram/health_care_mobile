// src/features/consultation/components/RxText.tsx
//
// Text for the prescription card (the Preview and the scribble page) in the SAME font the backend draws the saved page in: Roboto Regular
// and Bold, loaded from assets/fonts (the same files as the backend's app/assets/fonts). Without it the card would use the phone's own font
// (Samsung, Xiaomi and others differ) and the Preview would not match the page the patient receives.
//
//   <RxFonts> loads the two files once for the card inside it (until they are in, the card draws in the phone's font, as any text).
//   <RxText> is a Text that takes its face from the style: a fontWeight of 600 or more is Roboto Bold, anything else Roboto Regular. A Text
//   nested in another one (the strength inside a medicine name, the small half of a dose) inherits the face unless it sets its own weight.
// Outside an <RxFonts> an <RxText> is a plain Text.

import React, { createContext, useContext } from 'react'
import { StyleSheet, Text, type TextProps } from 'react-native'
import { useFonts } from 'expo-font'
import { PRESCRIPTION_FONTS } from '../../../config/prescription'

const FontsLoaded = createContext(false)
const InsideText = createContext(false)

export function RxFonts({ children }: { children: React.ReactNode }) {
	const [loaded] = useFonts({
		[PRESCRIPTION_FONTS.regular]: require('../../../../assets/fonts/Roboto-Regular.ttf'),
		[PRESCRIPTION_FONTS.bold]: require('../../../../assets/fonts/Roboto-Bold.ttf'),
	})
	return <FontsLoaded.Provider value={loaded}>{children}</FontsLoaded.Provider>
}

export function RxText({ style, children, ...rest }: TextProps) {
	const loaded = useContext(FontsLoaded)
	const nested = useContext(InsideText)
	const weight = StyleSheet.flatten(style)?.fontWeight
	const bold = weight === 'bold' || (weight != null && Number(weight) >= 600)
	// A nested Text with no weight of its own keeps the face of the Text around it.
	const face =
		loaded && (weight != null || !nested)
			? { fontFamily: bold ? PRESCRIPTION_FONTS.bold : PRESCRIPTION_FONTS.regular, fontWeight: 'normal' as const }
			: null
	return (
		<Text style={face ? [style, face] : style} {...rest}>
			<InsideText.Provider value>{children}</InsideText.Provider>
		</Text>
	)
}
