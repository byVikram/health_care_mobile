// src/utils/regex.ts
//
// Every pattern and small pure helper that decides whether USER INPUT is acceptable lives here, so a rule (email,
// mobile, pincode, name, year ...) is written once. Per-form messages stay in the forms; a message that several
// forms repeat is exported next to its rule.
//
// Not here on purpose: date/time parsing, input filters such as `.replace(/\D/g, '')`, parsing of server text and
// url helpers. Those are not rules about what a user may submit.

// ---- Email ----

/** Something@something.tld with no spaces. Deliberately loose; the server has the final say. */
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const isValidEmail = (value: string) => EMAIL_REGEX.test(value.trim())

// ---- Phone ----

/** Exactly 10 digits starting 6-9, no country code (the register and personal-details schemas). */
export const INDIAN_MOBILE_STRICT_REGEX = /^[6-9]\d{9}$/

/** 10-digit Indian mobile, optionally prefixed with 91 or +91. */
export const INDIAN_MOBILE_REGEX = /^(\+?91)?[6-9]\d{9}$/

/** 10-digit Indian mobile, with or without +91 / spaces / dashes. */
export const isValidIndianMobile = (value: string) => INDIAN_MOBILE_REGEX.test(value.replace(/[\s-]/g, ''))

/** Loose phone check used by the radiology profile: at least 10 digits once non-digits are dropped. */
export const isValidPhone = (value: string) => value.replace(/\D/g, '').length >= 10

// ---- Pincode ----

/** Six digits, any first digit (the address forms; they do not reject a leading 0). */
export const PINCODE_SIX_DIGITS_REGEX = /^\d{6}$/

export const isSixDigitPincode = (value: string) => PINCODE_SIX_DIGITS_REGEX.test(value)

/** A real Indian pincode: six digits that never start with 0. */
export const PINCODE_REGEX = /^[1-9]\d{5}$/

export const isPincode = (value?: string | null): value is string => PINCODE_REGEX.test(value ?? '')

// Geocoders return a pincode in many forms ("560 010", "560010;560011", "KA 560010") or not at all.
const PINCODE_FIND_REGEX = /(?:^|\D)([1-9]\d{2})\s?(\d{3})(?!\d)/

/** The first six-digit pincode in `raw`, or undefined. */
export const normalizePincode = (raw?: string | null): string | undefined => {
	const match = PINCODE_FIND_REGEX.exec(raw ?? '')
	return match ? `${match[1]}${match[2]}` : undefined
}

// ---- Text ----

/** True when the text has at least one letter (any language), so `12` or `!!` is not a place, name or medicine. */
export const hasLetter = (value: string) => /\p{L}/u.test(value)

/** Letters, digits, spaces and . , - ( ) / % + ' & only. */
export const MEDICINE_NAME_CHARS_REGEX = /^[\p{L}\p{N} .,\-()/%+'&]+$/u

/** Medicine name: allowed characters only, with at least one letter (not numbers only). */
export const medicineNameError = (value: string): string | null => {
	const v = value.trim()
	if (!v) return 'Enter the medicine name'
	if (!hasLetter(v)) return 'Medicine name must include letters, not only numbers'
	if (!MEDICINE_NAME_CHARS_REGEX.test(v)) return "Use only letters, numbers, spaces and . , - ( ) / % + ' &"
	return null
}

// ---- Numbers and years ----

/** Whole years of experience: one or two digits. */
export const EXPERIENCE_YEARS_REGEX = /^\d{1,2}$/

export const isValidExperienceYears = (value: string) => EXPERIENCE_YEARS_REGEX.test(value)

export const EXPERIENCE_YEARS_ERROR = 'Enter years as a number'

/** Four-digit calendar year that is not in the future. */
export const YEAR_REGEX = /^\d{4}$/

export const isValidYear = (value: string) => YEAR_REGEX.test(value) && Number(value) <= new Date().getFullYear()

export const INVALID_YEAR_ERROR = 'Enter a valid year'

// ---- Dates typed by the user ----

/** DD-MM-YYYY or YYYY-MM-DD shape only (not a calendar check). */
export const DOB_REGEX = /^(\d{2}-\d{2}-\d{4}|\d{4}-\d{2}-\d{2})$/
