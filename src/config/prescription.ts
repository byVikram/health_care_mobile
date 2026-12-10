// The prescription card: one format, drawn in three places that must look the same.
//   - the backend, as the stored image the patient receives (health_care_backend/app/utils/prescription_image.py),
//   - the page the doctor scribbles on (features/consultation/components/PrescriptionPaper.tsx),
//   - the "Preview · check before sending" card (features/consultation/components/RxPreview.tsx).
// The look that can be configured (the two colours, the footer text and the validity) belongs to the backend settings PRESCRIPTION_* and
// comes down with GET /api/lookup/app-config (`prescription`); the values below are only what is shown until it has answered, or when it
// cannot. Change the layout in all three places together.

export const PRESCRIPTION_PAGE = {
	/** The design's page, in its own units; every size is scaled by (real width / designWidth). */
	designWidth: 326,
	designHeight: 461,
} as const

/** The card's font: Roboto Regular / Bold from assets/fonts, the same files the backend draws the saved page with (see RxText.tsx). */
export const PRESCRIPTION_FONTS = { regular: 'Roboto-Regular', bold: 'Roboto-Bold' } as const

/** The fixed colours of the card (not configurable): the same values as the backend page. */
export const PRESCRIPTION_COLORS = {
	ink: '#12373E',
	subtle: '#3D4F52',
	muted: '#5B6B6E',
	panel: '#F2F7F7',
	border: '#E3EAEB',
	/** The area on the right of the clinic bar. */
	location: '#9FD3D1',
	paper: '#FFFFFF',
} as const

/** The configurable look: GET /api/lookup/app-config -> prescription. */
export type PrescriptionLook = {
	headerColor: string
	accentColor: string
	footerText: string
	/** "Valid for N days"; 0 leaves it off. */
	validityDays: number
}

export const DEFAULT_PRESCRIPTION_LOOK: PrescriptionLook = {
	headerColor: '#12373E',
	accentColor: '#2B6F71',
	footerText: 'Issued via Karolahealth',
	validityDays: 30,
}

type LookFromServer =
	{ header_color?: string; accent_color?: string; footer_text?: string; validity_days?: number } | null | undefined

const isColor = (value: unknown): value is string => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)

/** The look the server sent, field by field over the defaults (an old server, or a bad value, leaves the default). */
export function prescriptionLookFrom(config: LookFromServer): PrescriptionLook {
	const d = DEFAULT_PRESCRIPTION_LOOK
	return {
		headerColor: isColor(config?.header_color) ? config.header_color : d.headerColor,
		accentColor: isColor(config?.accent_color) ? config.accent_color : d.accentColor,
		footerText: typeof config?.footer_text === 'string' ? config.footer_text : d.footerText,
		validityDays:
			typeof config?.validity_days === 'number' && config.validity_days >= 0
				? Math.floor(config.validity_days)
				: d.validityDays,
	}
}

/** "Issued via Karolahealth · Valid for 30 days" (either part may be missing). */
export const prescriptionFooter = (look: PrescriptionLook): string =>
	[look.footerText.trim(), look.validityDays > 0 ? `Valid for ${look.validityDays} days` : '']
		.filter(Boolean)
		.join(' · ')
