// src/features/pharmacy/pharmacyFormat.ts
//
// Small display helpers shared by the medicine order screens.

import { DOW_LABELS, MONTH_SHORT } from '../../utils/date'
import { clinicDateIso, clinicTodayIso } from '../doctor/scheduleUtils'
import type { ApiOrder } from './pharmacyService'

/** A lab or medicine order's id as the patient reads it: the id itself ("7K3Q-9M2X-4D8R"); an older order's UUID is shortened. */
export const orderCode = (id: string) => (id.length === 36 ? `KH-${id.slice(0, 8).toUpperCase()}` : id)

/** "12 Main Road, Bengaluru 560035" from the order's address parts. */
export const orderAddress = (o: Pick<ApiOrder, 'address_line' | 'city' | 'pincode'>) =>
	[o.address_line, [o.city, o.pincode].filter(Boolean).join(' ')].filter(Boolean).join(', ')

const unitFromName = (name?: string | null) => {
	const found = /\b(tablet|capsule|sachet|lozenge)s?\b/i.exec(name ?? '')
	return found ? `${found[1].toLowerCase()}s` : ''
}

/**
 * How much of a medicine is ordered, in the pack's own words: "2 strips of 10 tablets · 20 tablets in all".
 * `pack` is the text the API sends ("strip of 10"); LabStack often leaves the unit out, so it is taken from the medicine's name
 * ("... Tablet" -> tablets) when `name` is given. When the pack cannot be read the count is still shown ("2 × bottle"), and when
 * LabStack lists no pack at all only the number of packs is (the cart adds that the size is not listed).
 */
export const packCount = (pack: string | null | undefined, quantity: number, name?: string | null) => {
	const text = (pack ?? '').trim()
	if (!text) return `${quantity} ${quantity === 1 ? 'pack' : 'packs'}`
	const m = /^(.*?)\s*\bof\s+(\d+(?:\.\d+)?)\s*(.*)$/i.exec(text)
	if (!m || !m[1].trim()) return `${quantity} × ${text}`
	const noun = m[1].trim().toLowerCase()
	const per = Number(m[2])
	const unit = m[3].trim() || unitFromName(name)
	const plural = quantity === 1 ? noun : /(s|x|ch|sh)$/.test(noun) ? `${noun}es` : `${noun}s`
	const each = [m[2], unit].filter(Boolean).join(' ')
	const total =
		quantity > 1 && per > 0 ? ` · ${[+(per * quantity).toFixed(2), unit].filter(Boolean).join(' ')} in all` : ''
	return `${quantity} ${plural} of ${each}${total}`
}

/** The clinic (IST) calendar day, "YYYY-MM-DD", of an instant the API sends in UTC; null when there is none. Never cut the UTC text: between
 * midnight and 5:30 AM IST that is the day before. */
export const istDay = (iso: string | null | undefined) => {
	const at = iso ? Date.parse(iso) : NaN
	return Number.isNaN(at) ? null : clinicDateIso(new Date(at))
}

/** "Thu 24 Dec, 11:25 PM" ("Today, 11:25 PM") for an instant the API sends in UTC, read on the clinic's (IST) clock. */
export const expectedBy = (iso: string | null | undefined) => {
	const at = iso ? Date.parse(iso) : NaN
	if (Number.isNaN(at)) return null
	const ist = new Date(at + 330 * 60 * 1000)
	const day =
		ist.toISOString().slice(0, 10) === clinicTodayIso()
			? 'Today'
			: `${DOW_LABELS[ist.getUTCDay()]} ${ist.getUTCDate()} ${MONTH_SHORT[ist.getUTCMonth()]}`
	const h = ist.getUTCHours()
	return `${day}, ${h % 12 || 12}:${String(ist.getUTCMinutes()).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`
}

/** "Amoxicillin, Paracetamol" or "Amoxicillin and 2 more": what the order holds, in a line. */
export const medicineNames = (o: Pick<ApiOrder, 'items'>) => {
	const names = o.items.map((i) => i.name)
	return names.length > 2 ? `${names.slice(0, 2).join(', ')} and ${names.length - 2} more` : names.join(', ')
}
