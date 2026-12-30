// src/features/pharmacy/PharmacyCartPage.tsx
//
// "Your cart" for medicines ordered from a doctor's prescription (Bookings > Needs your action). Same shape as the lab cart: // who the medicines are for (fixed: a prescription is for one person) and the delivery address, a live check of the cart at that address (our API
// prices it and says what no pharmacy delivers there), the medicines with a stepper, the estimated bill and the footer CTA to Review.

import React, { useEffect, useState } from 'react'
import {
	ActivityIndicator,
	StyleSheet,
	Text,
	TouchableOpacity,
	View,
} from 'react-native'
import { AppScrollView as ScrollView } from '../../components/common/layout/AppScroll'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import {
	AppBillSummary,
	AppButton,
	AppDetailRow,
	AppPrescriptionCard,
	AppFooterBar,
	AppQuantityStepper,
	AppScreenHeader,
	AppSection,
	AppSegmentedControl,
	type BillingRow,
} from '../../components/common'
import { APP_COLORS } from '../../config/theme'
import { ROUTES } from '../../navigation/routes'
import type { AppStackParamList } from '../../navigation/types'
import { VisitWhoWhereSection } from '../ancillary/patient/VisitWhoWhereSection'
import { addressLine, useVisitPatientAddress } from '../ancillary/patient/useVisitPatientAddress'
import { inr, plural } from '../laboratory/labFormat'
import { drName } from '../referrals/referralService'
import { medicineBooking, useMedicineBooking, type MedicineLine, type PharmacyWhere } from './medicineBookingStore'
import { expectedBy, packCount } from './pharmacyFormat'
import {
	fetchEstimate,
	MAX_QUANTITY,
	pharmacyErrorCode,
	pharmacyErrorMessage,
	type ApiEstimate,
} from './pharmacyService'

type Nav = NativeStackNavigationProp<AppStackParamList>

const num = (v: string | null | undefined) => (v == null ? 0 : Number(v))

const WHERE_OPTIONS: {
	value: PharmacyWhere
	label: string
}[] = [
	{ value: 'delivery', label: 'Home Delivery' },
	{ value: 'pickup', label: 'Pick up' },
]

/** The server's price for the cart at the address; re-runs when the cart, the address or the "ask again" counter changes. */
function useCartEstimate(addressId: string | null, lines: MedicineLine[], version: number, enabled: boolean) {
	const [loading, setLoading] = useState(false)
	const [error, setError] = useState<{ message: string; blocking: boolean } | null>(null)
	const [tick, setTick] = useState(0)
	const linesKey = lines.map((l) => `${l.drugId}:${l.quantity}`).join(',')

	useEffect(() => {
		// eslint-disable-next-line react-hooks/set-state-in-effect
		setError(null)
		if (!enabled || !addressId || !linesKey) {
			setLoading(false)
			return
		}
		let active = true
		const run = async () => {
			setLoading(true)
			try {
				const estimate: ApiEstimate = await fetchEstimate(
					addressId,
					linesKey.split(',').map((pair) => {
						const [drugId, quantity] = pair.split(':')
						return { drugId, quantity: Number(quantity) }
					})
				)
				if (active) medicineBooking.set({ estimate })
			} catch (e) {
				// A pincode nobody delivers to is not a hiccup: Retry would not help, changing the address does.
				if (active)
					setError({ message: pharmacyErrorMessage(e), blocking: pharmacyErrorCode(e) === 'NOT_SERVICEABLE' })
			} finally {
				if (active) setLoading(false)
			}
		}
		void run()
		return () => {
			active = false
		}
	}, [addressId, linesKey, version, tick, enabled])

	return { loading, error, retry: () => setTick((n) => n + 1) }
}

export default function PharmacyCartPage() {
	const navigation = useNavigation<Nav>()
	const booking = useMedicineBooking()
	const who = useVisitPatientAddress(booking.patientKey, booking.addressId)
	const { member, address } = who
	const fromVisit = !!booking.appointmentId
	// "Attached" only when the server holds the visit's page: a visit the doctor saved no page for has nothing to attach.
	const attached = fromVisit && booking.prescriptionPage
	const isPickup = booking.where === 'pickup'

	// Keep the store in step with who / where is chosen here (review and the order screens read it).
	useEffect(() => {
		medicineBooking.set({
			patientKey: who.patientKey,
			patientName: member?.name ?? '',
			patientRelation: member?.relation ?? 'Self',
			// Until the saved addresses have loaded `address` is null: keep what the store already holds.
			...(address ? { addressId: address.id, addressTag: address.label, addressLine: addressLine(address) } : {}),
		})
	}, [who.patientKey, member?.name, member?.relation, address])

	const { lines, estimate } = booking
	const { loading, error, retry } = useCartEstimate(booking.addressId, lines, booking.estimateVersion, !isPickup)
	const countLabel = plural(lines.length, 'medicine', 'medicines')
	const priced = new Map((estimate?.items ?? []).map((i) => [i.drug_id, i]))
	const unavailable = new Set(estimate?.unavailable ?? [])
	const unavailableNames = lines.filter((l) => unavailable.has(l.drugId)).map((l) => l.name)

	const status = (() => {
		if (isPickup) return null
		if (!booking.addressId) return { kind: 'info' as const, text: 'Choose an address to check delivery.' }
		if (loading) return { kind: 'loading' as const, text: 'Checking delivery to your address…' }
		if (error) return { kind: 'error' as const, text: error.message, retry: !error.blocking }
		if (!estimate) return null
		if (unavailableNames.length > 0) {
			return {
				kind: 'warn' as const,
				text: `Not available at your address: ${unavailableNames.join(', ')}. Remove ${unavailableNames.length === 1 ? 'it' : 'them'} to continue.`,
			}
		}
		if (!estimate.pay_on_delivery) {
			return { kind: 'warn' as const, text: 'Payment on delivery is not available for this address yet.' }
		}
		if (!estimate.can_order)
			return { kind: 'warn' as const, text: 'These medicines can’t be delivered to your address right now.' }
		return { kind: 'ok' as const, text: 'Delivery available at your address.' }
	})()

	const canContinue =
		!isPickup &&
		lines.length > 0 &&
		!loading &&
		!error &&
		!!estimate?.can_order &&
		estimate.pay_on_delivery &&
		!(estimate.prescription_required && !attached) &&
		!!estimate.total

	const billRows: BillingRow[] =
		estimate?.can_order && !isPickup
			? [
					{ label: `Medicines (${countLabel})`, value: inr(num(estimate.subtotal)) },
					{
						label: 'Delivery charge',
						value: num(estimate.delivery_fee) > 0 ? inr(num(estimate.delivery_fee)) : 'Free',
						tone: num(estimate.delivery_fee) > 0 ? undefined : ('free' as const),
					},
					{
						label: 'To pay on delivery',
						value: inr(num(estimate.total)),
						tone: 'total' as const,
						dividerBefore: true,
					},
				]
			: []

	const goBackToBookings = () => navigation.goBack()
	const goNext = () => navigation.navigate(ROUTES.STACK.PHARMACY_REVIEW)

	return (
		<View style={styles.screen}>
			<AppScreenHeader
				variant="bar"
				solid
				title="Your cart"
				subtitle={`${countLabel} · Step 1 of 2`}
				onBack={goBackToBookings}
				backAccessibilityLabel="Back to bookings"
			/>

			<ScrollView
				contentContainerStyle={styles.content}
				showsVerticalScrollIndicator={false}
				keyboardShouldPersistTaps="handled"
			>
				{/* How the order is received */}
				<AppSection marginTop={0} accessibilityLabel="Delivery type" gap={4} style={styles.whereSection}>
					<AppSegmentedControl<PharmacyWhere>
						shape="rounded"
						accessibilityLabel="How would you like to receive your medicines?"
						options={WHERE_OPTIONS}
						value={booking.where}
						onChange={(v) => medicineBooking.set({ where: v })}
						style={styles.whereToggle}
					/>
				</AppSection>

				<VisitWhoWhereSection
					who={who}
					noun="delivery partner"
					note={booking.note}
					onNoteChange={(v) => medicineBooking.set({ note: v })}
					addressHint={
						isPickup
							? 'Pharmacies near this address will be shown here'
							: 'Medicines will be delivered here'
					}
					patientLabel="MEDICINES FOR"
					addressLabel={isPickup ? 'YOUR ADDRESS' : 'DELIVERY ADDRESS'}
					lockPatient={fromVisit}
				/>

				{/* Delivery check at the address */}
				{lines.length > 0 && !!status && (
					<View
						style={[
							styles.status,
							status.kind === 'warn' || status.kind === 'error' ? styles.statusWarn : styles.statusOk,
						]}
						accessibilityRole="text"
						accessibilityLiveRegion="polite"
					>
						{status.kind === 'loading' && <ActivityIndicator size="small" color={APP_COLORS.primary} />}
						<Text
							style={[
								styles.statusText,
								{
									color:
										status.kind === 'warn' || status.kind === 'error'
											? APP_COLORS.warning
											: APP_COLORS.success,
								},
							]}
						>
							{status.text}
						</Text>
						{status.kind === 'error' && status.retry && (
							<TouchableOpacity onPress={retry} accessibilityRole="button" style={styles.retry}>
								<Text style={styles.retryText}>Retry</Text>
							</TouchableOpacity>
						)}
					</View>
				)}

				{/* Pick up is not built yet: say so, and offer the way that works */}
				{isPickup && lines.length > 0 && (
					<View
						style={[styles.status, styles.statusWarn]}
						accessibilityRole="text"
						accessibilityLiveRegion="polite"
					>
						<Text style={[styles.statusText, { color: APP_COLORS.warning }]}>
							Picking up from a pharmacy isn’t available yet. Choose Home Delivery to order these
							medicines.
						</Text>
						<TouchableOpacity
							onPress={() => medicineBooking.set({ where: 'delivery' })}
							accessibilityRole="button"
							style={styles.retry}
						>
							<Text style={styles.retryText}>Use delivery</Text>
						</TouchableOpacity>
					</View>
				)}

				{/* Medicines in your cart */}
				<AppSection marginTop={0} title="Medicines in your cart" gap={0}>
					{lines.length > 0 ? (
						lines.map((line, i) => {
							const quote = priced.get(line.drugId)
							const gone = unavailable.has(line.drugId)
							const price = quote?.line_total != null ? inr(num(quote.line_total)) : null
							return (
								<View key={line.drugId} style={[styles.itemRow, i > 0 && styles.rowRule]}>
									<View style={styles.flex}>
										<Text style={styles.itemName}>{line.name}</Text>
										<Text style={styles.itemSub}>
											{gone ? (
												<Text style={styles.itemGone}>Not available at your address</Text>
											) : (
												<>
													{`${packCount(line.pack || quote?.pack, line.quantity, line.name)}${line.pack || quote?.pack ? '' : ' · pack size not listed'} · `}
													{price ? (
														<Text style={styles.itemPrice}>{price}</Text>
													) : (
														'Price at checkout'
													)}
												</>
											)}
										</Text>
										{!gone && !!quote?.needs_prescription && (
											<Text style={attached ? styles.itemRxOk : styles.itemRx}>
												{attached ? 'Prescription attached' : 'Prescription required'}
											</Text>
										)}
									</View>
									<AppQuantityStepper
										value={line.quantity}
										min={0}
										max={MAX_QUANTITY}
										itemLabel={line.name}
										onChange={(n) => medicineBooking.setQuantity(line.drugId, n)}
									/>
								</View>
							)
						})
					) : (
						<View style={styles.empty}>
							<Text style={styles.emptyTitle}>Your cart is empty</Text>
							<Text style={styles.emptySub}>
								Open a prescription from Bookings to order its medicines.
							</Text>
							<AppButton size="md" onPress={goBackToBookings}>
								Back to bookings
							</AppButton>
						</View>
					)}
				</AppSection>

				{/* The doctor's prescription that goes with the order */}
				{attached && !!estimate?.prescription_required && (
					<AppSection marginTop={0} accessibilityLabel="Prescription" gap={0}>
						<AppPrescriptionCard
							subtitle={[
								booking.doctorName ? drName(booking.doctorName) : null,
								booking.prescribedLabel && `Prescribed ${booking.prescribedLabel}`,
							]
								.filter(Boolean)
								.join(' · ')}
							onView={() =>
								navigation.navigate(ROUTES.STACK.VISIT_SUMMARY, {
									appointmentId: booking.appointmentId!,
								})
							}
						/>
					</AppSection>
				)}

				{/* Who delivers, when, and the prescription */}
				{estimate?.can_order && !isPickup && (
					<AppSection marginTop={0} title="Delivery details" titleSize="sm" gap={0}>
						{!!estimate.pharmacy_name && (
							<AppDetailRow
								style={styles.detailRow}
								icon="storefront-outline"
								label="DELIVERED BY"
								value={estimate.pharmacy_name}
							/>
						)}
						<AppDetailRow
							style={styles.detailRow}
							icon="truck-delivery-outline"
							label="EXPECTED DELIVERY"
							value={expectedBy(estimate.expected_delivery_by) ?? 'To be confirmed'}
						/>
						{!(attached && estimate.prescription_required) && (
							<AppDetailRow
								style={styles.detailRow}
								icon="file-document-outline"
								label="PRESCRIPTION"
								value={estimate.prescription_required ? 'Required' : 'Not needed'}
								sub={
									estimate.prescription_required
										? fromVisit
											? 'We can’t find your doctor’s prescription page for this visit yet. Please contact support.'
											: 'You will need to attach it to order'
										: undefined
								}
								iconColor={estimate.prescription_required ? APP_COLORS.warning : APP_COLORS.primary}
							/>
						)}
					</AppSection>
				)}

				{/* Bill details */}
				{billRows.length > 0 && (
					<AppSection marginTop={0} accessibilityLabel="Bill details" gap={12}>
						<Text style={styles.billTitle} accessibilityRole="header">
							Estimate
						</Text>
						<AppBillSummary
							variant="flat"
							dashedDividers
							rowGap={8}
							rows={billRows}
							note={{
								text: 'You pay the delivery partner when the medicines arrive. The final amount is checked again when you place the order.',
								backgroundColor: APP_COLORS.pageBg,
								textColor: APP_COLORS.inkMuted,
							}}
						/>
					</AppSection>
				)}
			</ScrollView>

			{lines.length > 0 && (
				<AppFooterBar direction="column">
					<AppButton size="lg" disabled={!canContinue} onPress={goNext}>
						Review order
					</AppButton>
				</AppFooterBar>
			)}
		</View>
	)
}

const styles = StyleSheet.create({
	screen: { flex: 1, backgroundColor: APP_COLORS.pageBg },
	content: { gap: 8, paddingBottom: 8 },
	flex: { flex: 1, minWidth: 0 },

	whereSection: { paddingTop: 12, paddingBottom: 4 },
	whereToggle: { marginTop: 12, marginBottom: 4 },

	status: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 8,
		marginHorizontal: 16,
		paddingVertical: 10,
		paddingHorizontal: 12,
		borderRadius: 8,
	},
	statusOk: { backgroundColor: APP_COLORS.successBg },
	statusWarn: { backgroundColor: APP_COLORS.warningBg },
	statusText: { flex: 1, fontSize: 13, lineHeight: 18, fontWeight: '600' },
	retry: { minHeight: 32, justifyContent: 'center', paddingHorizontal: 4 },
	retryText: { fontSize: 13, fontWeight: '800', color: APP_COLORS.primary },

	itemRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
	rowRule: { borderTopWidth: 1, borderTopColor: APP_COLORS.divider },
	itemName: { fontSize: 15, lineHeight: 20, fontWeight: '600', color: APP_COLORS.ink },
	itemSub: { fontSize: 13, lineHeight: 18, color: APP_COLORS.inkMuted },
	itemPrice: { fontWeight: '700', color: APP_COLORS.ink },
	itemGone: { fontWeight: '700', color: APP_COLORS.danger },
	itemRxOk: { fontSize: 12, lineHeight: 16, fontWeight: '700', color: APP_COLORS.success },
	itemRx: { fontSize: 12, lineHeight: 16, fontWeight: '700', color: APP_COLORS.warning },
	detailRow: { paddingVertical: 6 },
	empty: { alignItems: 'center', gap: 8, paddingVertical: 24 },
	emptyTitle: { fontSize: 18, lineHeight: 26, fontWeight: '600', color: APP_COLORS.ink },
	emptySub: { fontSize: 14, lineHeight: 20, color: APP_COLORS.inkMuted, textAlign: 'center' },
	billTitle: { fontSize: 18, lineHeight: 26, fontWeight: '700', color: APP_COLORS.ink },
})
