// src/features/pharmacy/PharmacyReviewPage.tsx
//
// "Review & order" for medicines (step 2 of 2): what is ordered, for whom and where, the bill and "Pay on delivery". "Place order" sends the
// cart with the price the patient saw; the server re-prices it (a moved price or a medicine that went comes back as a 409 and the cart asks for a
// fresh estimate) and attaches the prescription page the doctor saved with the visit.

import React, { useEffect, useState } from 'react'
import {
	StyleSheet,
	Text,
	View,
} from 'react-native'
import { AppScrollView as ScrollView } from '../../components/common/layout/AppScroll'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import {
	AppBillSummary,
	AppButton,
	AppFooterBar,
	AppIconTile,
	AppScreenHeader,
	AppSection,
	AppTextLink,
	type BillingRow,
} from '../../components/common'
import { APP_COLORS } from '../../config/theme'
import { ROUTES } from '../../navigation/routes'
import type { AppStackParamList } from '../../navigation/types'
import { showStatusModal } from '../../services/apiService'
import { VisitWhoWhereSection } from '../ancillary/patient/VisitWhoWhereSection'
import { addressLine, useVisitPatientAddress } from '../ancillary/patient/useVisitPatientAddress'
import { commaDate, inr, plural } from '../laboratory/labFormat'
import { medicineBooking, useMedicineBooking } from './medicineBookingStore'
import { istDay, packCount } from './pharmacyFormat'
import { pharmacyErrorCode, pharmacyErrorMessage, placeOrder } from './pharmacyService'

type Nav = NativeStackNavigationProp<AppStackParamList>

const num = (v: string | null | undefined) => (v == null ? 0 : Number(v))

export default function PharmacyReviewPage() {
	const navigation = useNavigation<Nav>()
	const booking = useMedicineBooking()
	const who = useVisitPatientAddress(booking.patientKey, booking.addressId)
	const [placing, setPlacing] = useState(false)
	const { member, address } = who

	// Keep the store in step with who / where is shown here (the success and order screens read it).
	useEffect(() => {
		medicineBooking.set({
			patientKey: who.patientKey,
			patientName: member?.name ?? '',
			patientRelation: member?.relation ?? 'Self',
			...(address ? { addressTag: address.label, addressLine: addressLine(address) } : {}),
		})
	}, [who.patientKey, member?.name, member?.relation, address])

	const { lines, estimate } = booking
	const countLabel = plural(lines.length, 'medicine', 'medicines')
	const total = num(estimate?.total)
	// A prescription medicine needs its prescription: ordered from a visit the server attaches it; there is no other way in yet.
	const prescriptionMissing =
		!!estimate?.prescription_required && !(booking.appointmentId && booking.prescriptionPage)
	const ready = lines.length > 0 && !!estimate?.can_order && !!estimate.total && !prescriptionMissing

	const billRows: BillingRow[] = estimate
		? [
				{ label: `Medicines (${countLabel})`, value: inr(num(estimate.subtotal)) },
				{
					label: 'Delivery',
					value: num(estimate.delivery_fee) > 0 ? inr(num(estimate.delivery_fee)) : 'Free',
					tone: num(estimate.delivery_fee) > 0 ? undefined : ('free' as const),
				},
				{ label: 'To pay on delivery', value: inr(total), tone: 'total' as const, dividerBefore: true },
			]
		: []

	// A cart with no estimate (opened without the cart screen, or the price moved): back to the cart, which asks again.
	useEffect(() => {
		if (!estimate && !placing && navigation.canGoBack()) navigation.goBack()
	}, [estimate, placing, navigation])

	const placeNow = async () => {
		const b = medicineBooking.get()
		if (!b.addressId || !b.estimate?.total || placing) return
		setPlacing(true)
		try {
			const api = await placeOrder({
				patientId: who.patientPublicId,
				addressId: b.addressId,
				lines: b.lines.map((l) => ({ drugId: l.drugId, quantity: l.quantity })),
				expectedTotal: b.estimate.total,
				note: b.note,
				appointmentId: b.appointmentId,
			})
			medicineBooking.set({ order: api })
			// Reset (not push): back from the confirmation must not return here and place a second order.
			navigation.reset({
				index: 1,
				routes: [{ name: ROUTES.MAIN.TABS }, { name: ROUTES.STACK.PHARMACY_SUCCESS }],
			})
		} catch (e) {
			const code = pharmacyErrorCode(e)
			const moved = code === 'PRICE_CHANGED' || code === 'UNAVAILABLE' || code === 'NOT_SERVICEABLE'
			showStatusModal({
				status: 'error',
				title: moved ? 'Your cart needs a look' : 'Couldn’t place the order',
				description: pharmacyErrorMessage(e),
				submitText: 'OK',
			})
			// The price or stock moved: the cart screen (back) checks it again.
			if (moved) medicineBooking.refreshEstimate()
		} finally {
			setPlacing(false)
		}
	}

	return (
		<View style={styles.screen}>
			<AppScreenHeader
				variant="bar"
				solid
				title="Review & order"
				subtitle="Medicines · home delivery"
				onBack={() => navigation.goBack()}
				backAccessibilityLabel="Back"
			/>

			<ScrollView
				contentContainerStyle={styles.content}
				showsVerticalScrollIndicator={false}
				keyboardShouldPersistTaps="handled"
			>
				<View style={styles.banner}>
					<AppIconTile
						size={32}
						radius={10}
						backgroundColor={APP_COLORS.surface}
						iconColor={APP_COLORS.success}
					>
						<MaterialCommunityIcons name="truck-delivery-outline" size={18} color={APP_COLORS.success} />
					</AppIconTile>
					<View style={styles.flex}>
						<Text style={styles.bannerTitle}>
							{estimate?.pharmacy_name
								? `Delivered by ${estimate.pharmacy_name}`
								: 'Delivered to your door'}
						</Text>
						<Text style={styles.bannerSub}>
							{istDay(estimate?.expected_delivery_by)
								? `Expected by ${commaDate(istDay(estimate?.expected_delivery_by)!)} · pay when it arrives`
								: 'Pay when it arrives'}
						</Text>
					</View>
				</View>

				{/* Medicines */}
				<AppSection
					marginTop={0}
					title="Medicines"
					titleSize="sm"
					right={
						<AppTextLink label="Edit" size="sm" trailingIcon="none" onPress={() => navigation.goBack()} />
					}
				>
					{lines.map((line) => {
						const quote = estimate?.items.find((i) => i.drug_id === line.drugId)
						return (
							<View key={line.drugId} style={styles.row}>
								<AppIconTile tone="mint" size={40} radius={10}>
									<MaterialCommunityIcons name="pill" size={20} color={APP_COLORS.primary} />
								</AppIconTile>
								<View style={styles.flex}>
									<Text style={styles.rowName}>{line.name}</Text>
									<Text style={styles.rowSub}>{packCount(line.pack, line.quantity, line.name)}</Text>
								</View>
								{quote?.line_total != null && (
									<Text style={styles.price}>{inr(num(quote.line_total))}</Text>
								)}
							</View>
						)
					})}
				</AppSection>

				{/* Prescription */}
				{!!booking.appointmentId && (
					<AppSection marginTop={0} title="Prescription" titleSize="sm" gap={0}>
						<View style={styles.row}>
							<AppIconTile backgroundColor={APP_COLORS.successBg} size={40} radius={10}>
								<MaterialCommunityIcons
									name="file-document-check-outline"
									size={20}
									color={APP_COLORS.success}
								/>
							</AppIconTile>
							<View style={styles.flex}>
								<Text style={styles.rowName}>From your doctor’s visit</Text>
								<Text style={styles.rowSub}>We send it with your order. Nothing to upload.</Text>
							</View>
						</View>
					</AppSection>
				)}

				{/* Who + where */}
				<VisitWhoWhereSection
					who={who}
					noun="delivery partner"
					note={booking.note}
					onNoteChange={(v) => medicineBooking.set({ note: v })}
					addressHint="Medicines will be delivered here"
					patientLabel="MEDICINES FOR"
					addressLabel="DELIVERY ADDRESS"
					lockAddress
					lockPatient={!!booking.appointmentId}
				/>

				{/* Bill */}
				{billRows.length > 0 && (
					<AppSection marginTop={0} title="Bill" titleSize="sm" gap={10}>
						<AppBillSummary variant="flat" dashedDividers rowGap={8} rows={billRows} />
					</AppSection>
				)}

				{/* Payment */}
				<AppSection marginTop={0} title="Payment" titleSize="sm" gap={0}>
					<View style={styles.row}>
						<AppIconTile backgroundColor={APP_COLORS.successBg} size={40} radius={10}>
							<MaterialCommunityIcons name="cash" size={20} color={APP_COLORS.success} />
						</AppIconTile>
						<View style={styles.flex}>
							<Text style={styles.rowName}>Pay on delivery</Text>
							<Text
								style={styles.rowSub}
							>{`Keep ${inr(total)} ready for the delivery partner · nothing to pay now`}</Text>
						</View>
					</View>
				</AppSection>

				{prescriptionMissing && (
					<View style={styles.warn}>
						<Text style={styles.warnText}>
							{booking.appointmentId
								? 'We can’t find your doctor’s prescription page for this visit yet. Please contact support.'
								: 'These medicines need a prescription. Open them from your doctor’s visit in Bookings.'}
						</Text>
					</View>
				)}
			</ScrollView>

			<AppFooterBar direction="column">
				<AppButton
					size="lg"
					loading={placing}
					disabled={placing || !ready}
					onPress={() => void placeNow()}
					accessibilityLabel={`Place order for ${countLabel}, ${inr(total)}, pay on delivery`}
				>
					Place order
				</AppButton>
			</AppFooterBar>
		</View>
	)
}

const styles = StyleSheet.create({
	screen: { flex: 1, backgroundColor: APP_COLORS.pageBg },
	content: { gap: 8, paddingBottom: 16 },
	flex: { flex: 1, minWidth: 0 },
	banner: {
		marginHorizontal: 16,
		marginTop: 12,
		flexDirection: 'row',
		alignItems: 'center',
		gap: 10,
		padding: 12,
		borderRadius: 12,
		backgroundColor: APP_COLORS.successBg,
	},
	bannerTitle: { fontSize: 14, lineHeight: 20, fontWeight: '800', color: APP_COLORS.success },
	bannerSub: { fontSize: 12, lineHeight: 16, color: APP_COLORS.ink },
	row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
	rowName: { fontSize: 15, lineHeight: 20, fontWeight: '700', color: APP_COLORS.ink },
	rowSub: { fontSize: 12, lineHeight: 16, color: APP_COLORS.inkMuted },
	price: { fontSize: 14, fontWeight: '800', color: APP_COLORS.ink },
	warn: { marginHorizontal: 16, padding: 12, borderRadius: 8, backgroundColor: APP_COLORS.warningBg },
	warnText: { fontSize: 13, lineHeight: 18, fontWeight: '600', color: APP_COLORS.warning },
})
