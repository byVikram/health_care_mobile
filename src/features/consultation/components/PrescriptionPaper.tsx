// src/features/consultation/components/PrescriptionPaper.tsx
//
// The doctor's prescription page: the fixed card of the design (clinic bar with the area, doctor block with the Rx mark, patient strip)
// around a blank CLINICAL NOTES body, where the doctor types or scribbles, and the footer. What they write is sent to the backend, which
// draws the same card as the stored image the patient receives (see config/prescription.ts), with the medicines, tests, follow-up and
// signature added; RxPreview.tsx shows that whole card before sending. Keep the three in step.
//
// Sizes follow the design's own units, scaled to the width this page is given. The colours, footer text and validity come from `look`.

import React, { useState } from 'react'
import { LayoutChangeEvent, StyleSheet, View } from 'react-native'
import {
	PRESCRIPTION_COLORS as C,
	PRESCRIPTION_PAGE as P,
	prescriptionFooter,
	type PrescriptionLook,
} from '../../../config/prescription'
import { splitClinic } from '../consultationRx'
import { RxFonts, RxText as Text } from './RxText'

export type PrescriptionPaperProps = {
	/** "Karolahealth Clinic · Indiranagar": the part after the dot goes on the right of the bar. */
	clinicName: string
	doctorName: string
	qualifications?: string | null
	designation?: string | null
	/** "Vikram K. · 34 yrs, M" */
	patientLine: string
	dateLabel: string
	look: PrescriptionLook
	/** Height of the blank body, in design units: it is where the canvas or the text box goes. */
	bodyHeight?: number
	children: (body: { width: number; height: number }) => React.ReactNode
}

export function PrescriptionPaper(props: PrescriptionPaperProps) {
	return (
		<RxFonts>
			<PaperPage {...props} />
		</RxFonts>
	)
}

function PaperPage({
	clinicName,
	doctorName,
	qualifications,
	designation,
	patientLine,
	dateLabel,
	look,
	bodyHeight = 214,
	children,
}: PrescriptionPaperProps) {
	const [width, setWidth] = useState<number>(P.designWidth)
	const u = width / P.designWidth
	const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width || P.designWidth)
	const doctorTitle = /^dr\.?\s/i.test(doctorName.trim()) ? doctorName.trim() : `Dr. ${doctorName.trim()}`
	const { clinic, area } = splitClinic(clinicName)
	const body = { width: width - 2, height: Math.round(bodyHeight * u) }
	const footer = prescriptionFooter(look)
	const label = (text: string) => (
		<Text
			style={{
				fontSize: 10 * u,
				lineHeight: 13 * u,
				fontWeight: '800',
				letterSpacing: 0.08 * 10 * u,
				color: look.accentColor,
			}}
		>
			{text}
		</Text>
	)

	return (
		<View onLayout={onLayout} style={[styles.page, { borderRadius: 6 * u }]}>
			<View
				style={[
					styles.band,
					{
						backgroundColor: look.headerColor,
						paddingHorizontal: 16 * u,
						paddingVertical: 12 * u,
						gap: 12 * u,
					},
				]}
			>
				<Text
					numberOfLines={1}
					style={{
						flexShrink: 1,
						fontSize: 13 * u,
						lineHeight: 18 * u,
						fontWeight: '800',
						letterSpacing: 0.5 * u,
						color: '#FFFFFF',
					}}
				>
					{(clinic || 'KarolaHealth').toUpperCase()}
				</Text>
				{!!area && (
					<Text numberOfLines={1} style={{ fontSize: 11 * u, lineHeight: 15 * u, color: C.location }}>
						{area}
					</Text>
				)}
			</View>

			<View
				style={{
					paddingHorizontal: 16 * u,
					paddingVertical: 14 * u,
					flexDirection: 'row',
					alignItems: 'flex-start',
					gap: 10 * u,
				}}
			>
				<View style={{ flex: 1, minWidth: 0 }}>
					<Text
						numberOfLines={1}
						style={{ fontSize: 15 * u, lineHeight: 20 * u, fontWeight: '800', color: C.ink }}
					>
						{doctorTitle}
					</Text>
					{!!qualifications && (
						<Text numberOfLines={1} style={{ fontSize: 11 * u, lineHeight: 15 * u, color: C.muted }}>
							{qualifications}
						</Text>
					)}
					{!!designation && (
						<Text numberOfLines={1} style={{ fontSize: 11 * u, lineHeight: 15 * u, color: C.muted }}>
							{designation}
						</Text>
					)}
				</View>
				<Text
					accessibilityElementsHidden
					style={{ fontSize: 30 * u, lineHeight: 34 * u, fontWeight: '800', color: look.accentColor }}
				>
					R<Text style={{ fontSize: 17 * u, lineHeight: 20 * u }}>x</Text>
				</Text>
			</View>

			<View style={[styles.strip, { paddingHorizontal: 16 * u, paddingVertical: 10 * u, gap: 12 * u }]}>
				<View style={{ flex: 1.4, minWidth: 0 }}>
					{label('PATIENT')}
					<Text
						numberOfLines={1}
						style={{ fontSize: 12 * u, lineHeight: 16 * u, fontWeight: '800', color: C.ink }}
					>
						{patientLine || '-'}
					</Text>
				</View>
				<View style={{ flex: 1, minWidth: 0 }}>
					{label('DATE')}
					<Text
						numberOfLines={1}
						style={{ fontSize: 12 * u, lineHeight: 16 * u, fontWeight: '800', color: C.ink }}
					>
						{dateLabel || '-'}
					</Text>
				</View>
			</View>

			<View style={{ paddingHorizontal: 16 * u, paddingTop: 10 * u, paddingBottom: 4 * u }}>
				{label('CLINICAL NOTES')}
			</View>
			<View style={{ height: body.height, backgroundColor: C.paper }}>{children(body)}</View>

			{!!footer && (
				<View style={[styles.footer, { paddingVertical: 8 * u }]}>
					<Text style={{ fontSize: 10 * u, lineHeight: 14 * u, color: C.muted, textAlign: 'center' }}>
						{footer}
					</Text>
				</View>
			)}
		</View>
	)
}

const styles = StyleSheet.create({
	page: { backgroundColor: C.paper, borderWidth: 1, borderColor: C.border, overflow: 'hidden' },
	band: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
	strip: {
		flexDirection: 'row',
		backgroundColor: C.panel,
		borderTopWidth: 1,
		borderBottomWidth: 1,
		borderColor: C.border,
	},
	footer: { alignItems: 'center', backgroundColor: C.panel, borderTopWidth: 1, borderTopColor: C.border },
})
