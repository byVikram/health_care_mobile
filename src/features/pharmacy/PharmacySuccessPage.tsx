// src/features/pharmacy/PharmacySuccessPage.tsx
//
// "Your medicines are ordered": the confirmation after placing a medicine order, on the shared AppBookingSuccess layout (hero, an elevated
// ticket with the medicines, expected delivery, order id and address, "What happens next", the pay-on-delivery line, Back to home / View order).
// Reads the order placed on the Review screen.

import React, { useEffect, useState } from 'react'
import { StyleSheet } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { AppBookingSuccess, AppIconTile, AppTag } from '../../components/common'
import { APP_COLORS } from '../../config/theme'
import { ROUTES } from '../../navigation/routes'
import type { AppStackParamList } from '../../navigation/types'
import { commaDate, inr, plural } from '../laboratory/labFormat'
import { medicineBooking } from './medicineBookingStore'
import { istDay, medicineNames, orderAddress, orderCode } from './pharmacyFormat'
import type { ApiOrder } from './pharmacyService'

type Nav = NativeStackNavigationProp<AppStackParamList>

function PharmacySuccessContent({ order }: { order: ApiOrder }) {
	const navigation = useNavigation<Nav>()
	const total = Number(order.total_amount ?? 0)
	const byDay = istDay(order.expected_delivery_by)
	const by = byDay ? commaDate(byDay) : null
	const forName = order.patient_name || medicineBooking.get().patientName || 'Myself'

	const backHome = () => {
		navigation.navigate(ROUTES.MAIN.TABS, { screen: ROUTES.MAIN.HOME })
		medicineBooking.reset()
	}
	const viewOrder = () => {
		navigation.navigate(ROUTES.STACK.PHARMACY_ORDER, { orderId: order.id })
		medicineBooking.reset()
	}

	return (
		<AppBookingSuccess
			confetti={false}
			badge={`Order placed · ${inr(total)}`}
			title="Your medicines are ordered"
			subtitle={by ? `They should reach you by ${by}.` : 'We’ll tell you as soon as the pharmacy confirms.'}
			ticket={{
				header: {
					leading: (
						<AppIconTile tone="mint" size={48} radius={14}>
							<MaterialCommunityIcons name="pill" size={26} color={APP_COLORS.primary} />
						</AppIconTile>
					),
					title: plural(order.items.length, 'medicine', 'medicines'),
					subtitle: medicineNames(order),
					subtitleColor: APP_COLORS.inkMuted,
					trailing: (
						<AppTag
							label="Placed"
							tone="confirmed"
							shape="pill"
							style={styles.pill}
							textStyle={styles.pillText}
						/>
					),
				},
				fields: [
					{ label: 'Delivery by', value: by ?? 'To be confirmed', sub: 'Home delivery', emphasis: true },
					{ label: 'Order ID', value: orderCode(order.id), sub: `For ${forName}` },
					...(order.pharmacy_name
						? [{ label: 'Pharmacy', value: order.pharmacy_name, sub: 'Home delivery', full: true }]
						: []),
					{
						label: 'Where',
						value: order.address_line ?? '',
						sub: orderAddress({ ...order, address_line: null }) || undefined,
						full: true,
					},
				],
			}}
			stepsTitle="What happens next"
			steps={[
				{ title: 'The pharmacy confirms', body: 'We’ll notify you when your order is confirmed and packed.' },
				{ title: 'On its way', body: 'The delivery partner will call before arriving.' },
				{ title: 'Pay on delivery', body: `Keep ${inr(total)} ready when it arrives.` },
			]}
			paymentText={`${inr(total)} to pay on delivery`}
			secondary={{ label: 'Back to home', onPress: backHome }}
			primary={{ label: 'View order', onPress: viewOrder }}
		/>
	)
}

/**
 * The order is read once on mount: "Back to home" clears the store, and this screen must not re-render with an empty order while the
 * transition runs. Opened without a placed order (nothing to show), it goes back instead of inventing one.
 */
export default function PharmacySuccessPage() {
	const navigation = useNavigation<Nav>()
	const [order] = useState(() => medicineBooking.get().order)
	useEffect(() => {
		if (!order) navigation.navigate(ROUTES.MAIN.TABS, { screen: ROUTES.MAIN.HOME })
	}, [order, navigation])
	if (!order) return null
	return <PharmacySuccessContent order={order} />
}

const styles = StyleSheet.create({
	pill: { alignSelf: 'center' },
	pillText: { fontWeight: '800' },
})
