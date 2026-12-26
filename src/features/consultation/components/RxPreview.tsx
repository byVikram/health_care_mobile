// src/features/consultation/components/RxPreview.tsx
//
// "Preview · check before sending": the prescription card as the patient will receive it, shown before Sign & send. Display only.
// It is the SAME card the backend draws as the stored image (app/utils/prescription_image.py) and the page the doctor writes on
// (PrescriptionPaper.tsx): clinic bar, doctor and the Rx mark, patient strip, MEDICINES, TESTS ADVISED, CLINICAL NOTES, FOLLOW-UP with the
// "Digitally signed", footer. A section with nothing in it is left out, as on the saved page. Keep the three in step when the layout changes; the
// colours, footer text and validity come from the backend settings (see config/prescription.ts).

import React from 'react'
import { Image, StyleSheet, View } from 'react-native'
import { APP_COLORS } from '../../../config/theme'
import { DosePattern } from './DosePattern'
import { RxFonts, RxText as Text } from './RxText'
import { PRESCRIPTION_COLORS as C, prescriptionFooter, type PrescriptionLook } from '../../../config/prescription'
import {
	composeRxNotes,
	durationText,
	splitClinic,
	splitMedicineName,
	type RxMedicine,
	type RxReferral,
	type RxTest,
} from '../consultationRx'

type Props = {
	clinicName: string
	doctorName: string
	qualifications?: string | null
	designation?: string | null
	/** "Vikram K. · 34 yrs, M" */
	patientLine: string
	dateLabel: string
	meds: RxMedicine[]
	tests: RxTest[]
	referral: RxReferral | null
	/** The typed notes. */
	notes: string
	/** The handwritten page (a data URL) that goes with the notes. */
	sketch: string | null
	/** "After 1 month · Sat 25 Oct", or "No follow-up". */
	followUp: string
	look: PrescriptionLook
}

const doctorTitle = (name: string) => (/^dr\.?\s/i.test(name.trim()) ? name.trim() : `Dr. ${name.trim()}`)

/** A dashed rule that also draws on Android (a dashed border only does on a box with all four sides). */
function Dashed() {
	return (
		<View style={styles.dashedClip}>
			<View style={styles.dashed} />
		</View>
	)
}

export function RxPreview(props: Props) {
	return (
		<RxFonts>
			<RxPreviewCard {...props} />
		</RxFonts>
	)
}

function RxPreviewCard({
	clinicName,
	doctorName,
	qualifications,
	designation,
	patientLine,
	dateLabel,
	meds,
	tests,
	referral,
	notes,
	sketch,
	followUp,
	look,
}: Props) {
	const { clinic, area } = splitClinic(clinicName)
	// The notes as the server gets them: what was typed, then the referral line.
	const notesText = composeRxNotes({ notes, referral })
	const hasMeds = meds.length > 0
	const hasTests = tests.length > 0
	const hasNotes = !!notesText || !!sketch
	const footer = prescriptionFooter(look)
	const labelStyle = [styles.label, { color: look.accentColor }]

	return (
		<View style={styles.wrap}>
			<View style={styles.banner} accessibilityRole="summary">
				<Text style={styles.bannerText}>Preview · check before sending</Text>
			</View>

			<View style={styles.paper}>
				<View style={[styles.clinicBar, { backgroundColor: look.headerColor }]}>
					<Text style={styles.clinic} numberOfLines={1}>
						{(clinic || 'KarolaHealth').toUpperCase()}
					</Text>
					{!!area && (
						<Text style={styles.area} numberOfLines={1}>
							{area}
						</Text>
					)}
				</View>

				<View style={styles.doctorRow}>
					<View style={styles.doctorText}>
						<Text style={styles.doctor}>{doctorTitle(doctorName)}</Text>
						{!!qualifications && <Text style={styles.small}>{qualifications}</Text>}
						{!!designation && <Text style={styles.small}>{designation}</Text>}
					</View>
					<Text accessibilityElementsHidden style={[styles.rx, { color: look.accentColor }]}>
						R<Text style={styles.rxX}>x</Text>
					</Text>
				</View>

				<View style={styles.patientRow}>
					<View style={styles.patientCol}>
						<Text style={labelStyle}>PATIENT</Text>
						<Text style={styles.strong}>{patientLine || '-'}</Text>
					</View>
					<View style={styles.dateCol}>
						<Text style={labelStyle}>DATE</Text>
						<Text style={styles.strong}>{dateLabel}</Text>
					</View>
				</View>

				{hasMeds && (
					<View style={styles.medsBlock}>
						<Text style={labelStyle}>MEDICINES</Text>
						{meds.map((m, i) => {
							const { brand, strength } = splitMedicineName(m.name)
							return (
								<View key={m.id}>
									<View style={styles.medRow}>
										<Text style={styles.medNo}>{i + 1}.</Text>
										<View style={styles.flex}>
											<Text style={styles.drug}>
												{brand}
												{!!strength && <Text style={styles.strength}> {strength}</Text>}
											</Text>
											<Text style={styles.small}>{m.food}</Text>
										</View>
										<View style={styles.medRight}>
											<DosePattern doses={m.doses} style={styles.pattern} />
											<Text style={styles.small}>{durationText(m.duration)}</Text>
										</View>
									</View>
									{i < meds.length - 1 && <Dashed />}
								</View>
							)
						})}
					</View>
				)}

				{hasTests && (
					<View style={[styles.block, hasMeds && styles.rule]}>
						<Text style={labelStyle}>TESTS ADVISED</Text>
						{tests.map((t, i) => (
							<View key={t.key}>
								<View style={styles.testRow}>
									<Text style={styles.medNo}>{i + 1}.</Text>
									<Text style={[styles.drug, styles.flex]}>{t.name.trim()}</Text>
								</View>
								{i < tests.length - 1 && <Dashed />}
							</View>
						))}
					</View>
				)}

				{hasNotes && (
					<View style={[styles.block, (hasMeds || hasTests) && styles.rule]}>
						<Text style={labelStyle}>CLINICAL NOTES</Text>
						{!!notesText && <Text style={styles.noteBody}>{notesText}</Text>}
						{!!sketch && (
							<Image
								source={{ uri: sketch }}
								style={styles.sketch}
								resizeMode="contain"
								accessibilityLabel="Handwritten notes"
							/>
						)}
					</View>
				)}

				<View style={[styles.followRow, styles.rule]}>
					<View style={styles.flex}>
						<Text style={labelStyle}>FOLLOW-UP</Text>
						<Text style={styles.strong}>{followUp}</Text>
					</View>
					<Text style={[styles.signed, { color: look.accentColor }]}>Digitally signed</Text>
				</View>

				{!!footer && (
					<View style={styles.footer}>
						<Text style={styles.footerText}>{footer}</Text>
					</View>
				)}
			</View>
		</View>
	)
}

const styles = StyleSheet.create({
	wrap: { gap: 12 },
	banner: {
		flexDirection: 'row',
		alignItems: 'center',
		paddingVertical: 10,
		paddingHorizontal: 12,
		borderRadius: 12,
		backgroundColor: APP_COLORS.mint,
	},
	bannerText: { flex: 1, fontSize: 13, lineHeight: 18, fontWeight: '700', color: APP_COLORS.ink },
	paper: {
		borderRadius: 6,
		backgroundColor: C.paper,
		overflow: 'hidden',
		shadowColor: APP_COLORS.shadow,
		shadowOffset: { width: 0, height: 6 },
		shadowOpacity: 0.12,
		shadowRadius: 10,
		elevation: 3,
	},
	flex: { flex: 1, minWidth: 0 },
	rule: { borderTopWidth: 1, borderTopColor: C.border },

	clinicBar: {
		paddingVertical: 12,
		paddingHorizontal: 16,
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-between',
		gap: 12,
	},
	clinic: { flexShrink: 1, fontSize: 13, lineHeight: 18, fontWeight: '800', letterSpacing: 0.5, color: '#FFFFFF' },
	area: { fontSize: 11, lineHeight: 15, color: C.location },

	doctorRow: {
		paddingVertical: 14,
		paddingHorizontal: 16,
		flexDirection: 'row',
		alignItems: 'flex-start',
		justifyContent: 'space-between',
		gap: 8,
	},
	doctorText: { flex: 1, minWidth: 0 },
	doctor: { fontSize: 15, lineHeight: 20, fontWeight: '800', color: C.ink },
	rx: { fontSize: 30, lineHeight: 34, fontWeight: '800' },
	rxX: { fontSize: 17, lineHeight: 20 },

	patientRow: {
		paddingVertical: 10,
		paddingHorizontal: 16,
		flexDirection: 'row',
		gap: 12,
		backgroundColor: C.panel,
		borderTopWidth: 1,
		borderBottomWidth: 1,
		borderColor: C.border,
	},
	patientCol: { flex: 1.4, minWidth: 0 },
	dateCol: { flex: 1, minWidth: 0 },
	label: { fontSize: 10, lineHeight: 13, fontWeight: '800', letterSpacing: 0.8 },
	strong: { fontSize: 12, lineHeight: 16, fontWeight: '800', color: C.ink },
	small: { fontSize: 11, lineHeight: 15, color: C.muted },

	medsBlock: { paddingTop: 10, paddingHorizontal: 16, paddingBottom: 4, gap: 2 },
	medRow: { flexDirection: 'row', gap: 4, paddingVertical: 9 },
	medNo: { width: 20, fontSize: 13, lineHeight: 18, fontWeight: '800', color: C.muted },
	drug: { fontSize: 13, lineHeight: 18, fontWeight: '800', color: C.ink },
	strength: { fontWeight: '400', color: C.muted },
	medRight: { alignItems: 'flex-end' },
	pattern: { fontSize: 13, lineHeight: 18, fontWeight: '800', color: C.ink },
	dashedClip: { height: 1, overflow: 'hidden' },
	dashed: { height: 3, borderWidth: 1, borderStyle: 'dashed', borderColor: C.border, borderRadius: 1 },

	block: { paddingVertical: 10, paddingHorizontal: 16, gap: 2 },
	testRow: { flexDirection: 'row', gap: 4, paddingVertical: 7 },
	noteBody: { fontSize: 12, lineHeight: 17, color: C.ink },
	sketch: { width: '100%', height: 160, borderRadius: 6, backgroundColor: C.paper },

	followRow: {
		paddingVertical: 10,
		paddingHorizontal: 16,
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-between',
		gap: 12,
	},
	signed: { fontSize: 12, lineHeight: 16, fontWeight: '800' },

	footer: {
		paddingVertical: 8,
		paddingHorizontal: 16,
		alignItems: 'center',
		backgroundColor: C.panel,
		borderTopWidth: 1,
		borderTopColor: C.border,
	},
	footerText: { fontSize: 10, lineHeight: 14, color: C.muted, textAlign: 'center' },
})
