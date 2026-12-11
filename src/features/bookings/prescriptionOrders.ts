// src/features/bookings/prescriptionOrders.ts
//
// What a tap on a "Needs your action" row does (Bookings tab): fetch what the doctor prescribed for THAT booking, put it in the existing
// cart and open the cart screen. Nothing is redesigned: the lab cart is LabCartPage fed by the same `labBooking` store the manual flow
// uses, so a patient who then edits, adds or removes tests, picks a lab and pays does exactly what they would after adding them by hand.
//
//   orderPrescribedLabTests    -> tests / packages go into the lab cart, then LABORATORY_SAMPLE_COLLECTION (the cart screen) opens.
//   orderPrescribedMedicines   -> there is no medicine cart screen yet (the in-house pharmacy was removed; medicines go through LabStack
//                                 and ordering is not built): says so, as the Pharmacy tile and "Book again" do. When the medicine cart
//                                 exists, this is the one place to fill it from `PrescribedMedicine[]` and open it.

import Toast from 'react-native-toast-message'
import { ROUTES } from '../../navigation/routes'
import { getPrescriptionAction } from '../../services/prescriptionActionsService'
import { showComingSoon } from '../../utils/toast'
import { labBooking, MAX_LAB_ITEMS } from '../laboratory/labBookingStore'
import { toLabItem } from '../laboratory/labCatalogue'
import { fetchCatalogueItem } from '../laboratory/labService'
import type { BookingsNavigation } from './bookingNavigation'

const joinNames = (names: string[]) =>
	names.length > 2 ? `${names.slice(0, 2).join(', ')} and ${names.length - 2} more` : names.join(' and ')

/** Puts the booking's prescribed tests and packages in the lab cart and opens it. Resolves true when the cart was opened. */
export async function orderPrescribedLabTests(navigation: BookingsNavigation, appointmentId: string): Promise<boolean> {
	let prescription
	try {
		// Fresh from the server: what is still to order, in case something was booked since the list was loaded.
		prescription = await getPrescriptionAction(appointmentId)
	} catch {
		Toast.show({ type: 'error', text1: "Couldn't open your prescription", text2: 'Please try again.' })
		return false
	}

	const prescribed = prescription.lab.items
	if (prescribed.length === 0) {
		Toast.show({
			type: 'info',
			text1: 'Already booked',
			text2: 'The tests from this prescription are already booked.',
		})
		return false
	}

	// The cart looks an item up by its id in the catalogue cache, so each one is read (and cached) before it is added.
	const loaded = await Promise.allSettled(
		prescribed.map(async (item) => {
			const detail = await fetchCatalogueItem(item.kind, item.lab_catalogue_item_id)
			return toLabItem(detail, detail).id
		})
	)
	const ids = loaded.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []))
	if (ids.length === 0) {
		Toast.show({
			type: 'error',
			text1: "Couldn't add the tests",
			text2: 'Please check your connection and try again.',
		})
		return false
	}

	// The cart is for one person: tests picked earlier for someone else, or an order already paid, are not carried into this one.
	const patientKey = prescription.patient?.public_id ?? 'self'
	const current = labBooking.get()
	if (current.order || (current.cart.length > 0 && current.patientKey !== patientKey)) labBooking.startOver()
	labBooking.set({ patientKey })

	// The cart holds at most MAX_LAB_ITEMS: what does not fit is named below (addItem alone would drop it with a generic toast).
	const names = prescribed.map((_, i) => ({ item: prescribed[i], result: loaded[i] }))
	const failedNames = names.filter((n) => n.result.status === 'rejected').map((n) => n.item.item_name)
	const fitting: string[] = []
	const overflowNames: string[] = []
	names.forEach(({ item, result }) => {
		if (result.status !== 'fulfilled') return
		const inCart = labBooking.get().cart.includes(result.value) || fitting.includes(result.value)
		if (inCart) return
		if (labBooking.get().cart.length + fitting.length < MAX_LAB_ITEMS) fitting.push(result.value)
		else overflowNames.push(item.item_name)
	})
	fitting.forEach((id) => labBooking.addItem(id))

	const notAdded = [...failedNames, ...overflowNames, ...prescription.lab.not_available]
	if (notAdded.length > 0) {
		Toast.show({
			type: 'info',
			text1: `${notAdded.length === 1 ? '1 test' : `${notAdded.length} tests`} couldn't be added`,
			text2: `${joinNames(notAdded)}: add ${notAdded.length === 1 ? 'it' : 'them'} from the catalogue if you need.`,
		})
	}
	navigation.navigate(ROUTES.STACK.LABORATORY_SAMPLE_COLLECTION, { fromPrescription: true })
	return true
}

/** Medicines: no cart screen exists yet (see the top of this file). */
export function orderPrescribedMedicines(): boolean {
	showComingSoon('Medicine delivery is coming soon in your area.')
	return false
}
