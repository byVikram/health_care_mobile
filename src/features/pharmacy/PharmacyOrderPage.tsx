// src/features/pharmacy/PharmacyOrderPage.tsx
//
// "Medicine order": the medicines, the delivery details (patient, address, expected delivery, order id), the bill (pay on delivery), the status
// timeline from the server, Cancel order (while the pharmacy has not sent it out) and a help row. The order is the one just placed, or one opened
// from the Bookings tab, and is re-read from the server whenever the screen comes into focus, the app returns to the foreground or the patient
// pulls down, so what is shown follows what the pharmacy does. Same building blocks as the lab order screen.

import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
	ActivityIndicator,
	AppState,
	RefreshControl,
	StyleSheet,
	Text,
	TouchableOpacity,
	View,
} from 'react-native'
import { AppScrollView as ScrollView } from '../../components/common/layout/AppScroll'
import { useFocusEffect, useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import {
	AppBillSummary,
	AppButton,
	AppCancelSheet,
	type AppCancelResult,
	AppDetailRow,
	AppFooterBar,
	AppIconTile,
	AppNavRow,
	AppScreenHeader,
	AppSection,
	AppStatusTimeline,
	type AppTimelineStep,
	type BillingRow,
} from '../../components/common'
import { APP_COLORS, TONES } from '../../config/theme'
import { ROUTES } from '../../navigation/routes'
import type { AppStackParamList } from '../../navigation/types'
import { openWebUrl } from '../../utils/safeLinking'
import { showComingSoon } from '../../utils/toast'
import { contactSupport, useAppConfig } from '../dashboard/useHomeChromeData'
import { inr, longDate, stampLabel } from '../laboratory/labFormat'
import { medicineBooking } from './medicineBookingStore'
import { istDay, orderAddress, orderCode, packCount } from './pharmacyFormat'
import { cancelOrder, fetchOrder, pharmacyErrorMessage, type ApiOrder } from './pharmacyService'

type Nav = NativeStackNavigationProp<AppStackParamList>

const CANCEL_REASONS = ['Ordered by mistake', 'Need it sooner', 'Found it elsewhere', 'Doctor changed the medicines']

const num = (v: string | null | undefined) => (v == null ? 0 : Number(v))

type ContentProps = {
	order: ApiOrder
	onChange: (next: ApiOrder) => void
	refreshing: boolean
	onRefresh: () => void
}

function PharmacyOrderContent({ order, onChange, refreshing, onRefresh }: ContentProps) {
	const navigation = useNavigation<Nav>()
	const supportConfig = useAppConfig()
	const [cancelOpen, setCancelOpen] = useState(false)

	const cancelled = order.status === 'cancelled'
	const needsAttention = order.status === 'needs_attention'
	const delivered = order.status === 'delivered'
	const live = !cancelled && !delivered
	const askSupport = () => {
		if (!contactSupport(supportConfig?.support_phone || '', supportConfig?.support_email || '')) showComingSoon()
	}
	const byDay = istDay(order.expected_delivery_by)
	const by = byDay ? longDate(byDay) : null
	const total = num(order.total_amount)

	const billRows: BillingRow[] = [
		{ label: `Medicines (${order.items.length})`, value: inr(num(order.subtotal)) },
		{
			label: 'Delivery',
			value: num(order.delivery_fee) > 0 ? inr(num(order.delivery_fee)) : 'Free',
			tone: num(order.delivery_fee) > 0 ? undefined : ('free' as const),
		},
		{
			label: delivered ? 'Paid on delivery' : 'To pay on delivery',
			value: inr(total),
			tone: 'total',
			dividerBefore: true,
		},
	]

	// The progress comes from the server (a cancelled order has none: its banner says what happened). Each step may say when it was reached.
	const timeline: AppTimelineStep[] = (order.timeline ?? []).map((step) => ({
		key: step.key,
		title: step.title,
		state: step.state,
		sub: [step.sub, step.at ? stampLabel(step.at) : null].filter(Boolean).join(' · '),
	}))

	const confirmCancel = async (reason: string | null): Promise<AppCancelResult<ApiOrder>> => {
		try {
			return { ok: true, data: await cancelOrder(order.id, reason) }
		} catch (e) {
			return { ok: false, error: pharmacyErrorMessage(e) }
		}
	}

	return (
		<View style={styles.screen}>
			<AppScreenHeader
				variant="bar"
				solid
				title="Medicine order"
				subtitle={`Order ${orderCode(order.id)}`}
				onBack={() => navigation.goBack()}
				backAccessibilityLabel="Back to bookings"
			/>

			<ScrollView
				contentContainerStyle={styles.content}
				showsVerticalScrollIndicator={false}
				refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
			>
				{cancelled && (
					<View style={styles.cancelBanner}>
						<AppIconTile size={40} radius={12} backgroundColor={APP_COLORS.danger}>
							<MaterialCommunityIcons name="close" size={22} color={APP_COLORS.surface} />
						</AppIconTile>
						<View style={styles.flex}>
							<Text style={styles.cancelEyebrow}>CANCELLED</Text>
							<Text style={styles.cancelTitle}>Medicine order cancelled</Text>
							<Text style={styles.cancelSub}>
								Nothing was charged. You can order again from your prescription.
							</Text>
						</View>
					</View>
				)}
				{needsAttention && (
					<View style={styles.noteBannerWrap}>
						<View style={[styles.noteBanner, { backgroundColor: APP_COLORS.dangerBg }]}>
							<AppIconTile size={32} radius={10} backgroundColor={APP_COLORS.surface}>
								<MaterialCommunityIcons
									name="alert-circle-outline"
									size={18}
									color={APP_COLORS.danger}
								/>
							</AppIconTile>
							<View style={styles.flex}>
								<Text style={[styles.noteTitle, { color: APP_COLORS.danger }]}>
									We couldn’t complete your order
								</Text>
								<Text style={styles.noteSub}>Please call support and we’ll sort it out.</Text>
							</View>
						</View>
					</View>
				)}

				<AppSection marginTop={8} title="Medicines in this order" titleSize="sm" gap={0}>
					{order.items.map((item, i) => (
						<View key={item.drug_id} style={[styles.itemRow, i < order.items.length - 1 && styles.rowRule]}>
							<AppIconTile tone="mint" size={40} radius={12}>
								<MaterialCommunityIcons name="pill" size={20} color={APP_COLORS.primary} />
							</AppIconTile>
							<View style={styles.flex}>
								<Text style={styles.itemName}>{item.name}</Text>
								<Text style={styles.itemSub}>{packCount(item.pack, item.quantity, item.name)}</Text>
							</View>
							{item.line_total != null && (
								<Text style={styles.itemPrice}>{inr(num(item.line_total))}</Text>
							)}
						</View>
					))}
				</AppSection>

				<AppSection marginTop={0} title="Details" titleSize="sm" gap={0}>
					<AppDetailRow
						style={styles.detailRow}
						icon="truck-delivery-outline"
						label="EXPECTED DELIVERY"
						value={by ?? 'To be confirmed'}
						sub="Home delivery"
						action={
							order.tracking_link && live
								? {
										label: 'Track',
										onPress: () => void openWebUrl(order.tracking_link).catch(() => {}),
									}
								: undefined
						}
					/>
					{!!order.pharmacy_name && (
						<AppDetailRow
							style={styles.detailRow}
							icon="storefront-outline"
							label="PHARMACY"
							value={order.pharmacy_name}
							sub="Home delivery"
						/>
					)}
					<AppDetailRow
						style={styles.detailRow}
						icon="account-outline"
						label="PATIENT"
						value={order.patient_name ?? ''}
					/>
					<AppDetailRow
						style={styles.detailRow}
						icon="home-outline"
						label="DELIVERY ADDRESS"
						value={order.address_line ?? ''}
						sub={orderAddress({ ...order, address_line: null })}
					/>
					{!!order.notes && (
						<AppDetailRow
							style={styles.detailRow}
							icon="note-text-outline"
							label="YOUR NOTE"
							value={order.notes}
						/>
					)}
					<AppDetailRow
						style={styles.detailRow}
						icon="clipboard-text-outline"
						label="ORDER ID"
						value={orderCode(order.id)}
						sub={order.created_at ? `Placed on ${longDate(order.created_at.slice(0, 10))}` : undefined}
						divider={false}
					/>
				</AppSection>

				<AppSection marginTop={0} title="Payment" titleSize="sm" gap={10}>
					<AppBillSummary variant="flat" dashedDividers rowGap={10} rows={billRows} />
				</AppSection>

				{timeline.length > 0 && (
					<AppSection marginTop={0} title="Status" titleSize="sm">
						<AppStatusTimeline steps={timeline} />
					</AppSection>
				)}

				{live && order.can_cancel && (
					<View style={styles.cancelRow}>
						<TouchableOpacity
							onPress={() => setCancelOpen(true)}
							style={styles.cancelBtn}
							accessibilityRole="button"
						>
							<Text style={styles.cancelBtnText}>Cancel order</Text>
						</TouchableOpacity>
					</View>
				)}

				<View style={styles.help}>
					<AppNavRow
						title="Need help with this order?"
						subtitle="Chat with Karolahealth support"
						leading={{
							children: (
								<MaterialCommunityIcons
									name="chat-processing-outline"
									size={20}
									color={TONES.lilac.ink}
								/>
							),
							tone: 'lilac',
							size: 36,
							radius: 10,
						}}
						onPress={askSupport}
						minHeight={60}
						titleStyle={styles.helpTitle}
					/>
				</View>
			</ScrollView>

			<AppFooterBar>
				{needsAttention ? (
					<AppButton
						variant="outline"
						size="lg"
						style={styles.flex}
						icon="phone-outline"
						onPress={askSupport}
					>
						Contact support
					</AppButton>
				) : (
					<AppButton variant="outline" size="lg" style={styles.flex} onPress={() => navigation.goBack()}>
						Back to bookings
					</AppButton>
				)}
			</AppFooterBar>

			<AppCancelSheet<ApiOrder>
				visible={cancelOpen}
				title="Cancel this order?"
				subtitle="Nothing was charged, so there is nothing to refund"
				reasons={CANCEL_REASONS}
				onClose={() => setCancelOpen(false)}
				confirmLabel="Cancel order"
				onConfirm={confirmCancel}
				successTitle="Order cancelled"
				onDone={(result) => {
					setCancelOpen(false)
					if (result?.data) onChange(result.data)
				}}
			/>
		</View>
	)
}

/** The order is re-read from the server on every focus, when the app returns, and on pull-down; with no placed order there is nothing to show. */
export default function PharmacyOrderPage() {
	const navigation = useNavigation<Nav>()
	const route = useRoute<RouteProp<AppStackParamList, typeof ROUTES.STACK.PHARMACY_ORDER>>()
	const orderId = route.params?.orderId
	// Opened from the Bookings tab or the success screen: load that order. Otherwise the one just placed, from the store.
	const [order, setOrder] = useState<ApiOrder | null>(() => (orderId ? null : medicineBooking.get().order))
	const [failed, setFailed] = useState(false)
	const [refreshing, setRefreshing] = useState(false)
	const apiId = orderId ?? order?.id
	// Nothing more changes on a cancelled or delivered order, so those are not re-read on their own (pulling down still does).
	const settled = order?.status === 'cancelled' || order?.status === 'delivered'
	const hasOrder = useRef(order != null)
	hasOrder.current = order != null
	// Only the newest read counts: a slower, older answer must not overwrite a newer one.
	const latest = useRef(0)

	const refresh = useCallback(async () => {
		if (!apiId) return
		const ticket = ++latest.current
		try {
			const api = await fetchOrder(apiId)
			if (ticket !== latest.current) return
			setOrder(api)
			setFailed(false)
		} catch {
			// A failed re-read keeps what is shown; only a first load with nothing to show is an error.
			if (ticket === latest.current && !hasOrder.current) setFailed(true)
		}
	}, [apiId])

	useFocusEffect(
		useCallback(() => {
			if (!settled) void refresh()
		}, [refresh, settled])
	)

	// Coming back to the app on this screen (it stays focused while the app is in the background) is also a look.
	useEffect(() => {
		const sub = AppState.addEventListener('change', (state) => {
			if (state === 'active' && !settled) void refresh()
		})
		return () => sub.remove()
	}, [refresh, settled])

	// A cancellation the patient has just made is newer than any read still in flight.
	const change = (next: ApiOrder) => {
		latest.current++
		setOrder(next)
	}

	const pullToRefresh = async () => {
		setRefreshing(true)
		await refresh()
		setRefreshing(false)
	}

	useEffect(() => {
		if (!orderId && !order) navigation.navigate(ROUTES.MAIN.TABS, { screen: ROUTES.MAIN.HOME })
	}, [orderId, order, navigation])

	if (failed) {
		return (
			<View style={styles.loading}>
				<Text style={styles.loadingText}>We couldn’t load this order. Please try again.</Text>
				<AppButton size="md" onPress={() => navigation.goBack()}>
					Go back
				</AppButton>
			</View>
		)
	}
	if (!order) {
		return orderId ? (
			<View style={styles.loading}>
				<ActivityIndicator color={APP_COLORS.primary} />
			</View>
		) : null
	}
	return <PharmacyOrderContent order={order} onChange={change} refreshing={refreshing} onRefresh={pullToRefresh} />
}

const styles = StyleSheet.create({
	screen: { flex: 1, backgroundColor: APP_COLORS.pageBg },
	detailRow: { paddingVertical: 6 },
	loading: {
		flex: 1,
		alignItems: 'center',
		justifyContent: 'center',
		gap: 12,
		padding: 24,
		backgroundColor: APP_COLORS.pageBg,
	},
	loadingText: { fontSize: 14, color: APP_COLORS.inkMuted, textAlign: 'center' },
	content: { gap: 8, paddingBottom: 16 },
	flex: { flex: 1, minWidth: 0 },

	cancelBanner: {
		marginHorizontal: 16,
		marginTop: 16,
		padding: 16,
		borderRadius: 14,
		backgroundColor: APP_COLORS.dangerBg,
		flexDirection: 'row',
		alignItems: 'flex-start',
		gap: 12,
	},
	cancelEyebrow: { fontSize: 11, lineHeight: 14, fontWeight: '800', letterSpacing: 0.66, color: APP_COLORS.danger },
	cancelTitle: { fontSize: 17, lineHeight: 22, fontWeight: '800', color: APP_COLORS.ink },
	cancelSub: { fontSize: 13, lineHeight: 18, color: APP_COLORS.inkMuted },
	noteBannerWrap: { marginHorizontal: 16, marginTop: 16 },
	noteBanner: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 12 },
	noteTitle: { fontSize: 14, lineHeight: 20, fontWeight: '800' },
	noteSub: { fontSize: 12, lineHeight: 16, color: APP_COLORS.ink },

	itemRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
	rowRule: { borderBottomWidth: 1, borderBottomColor: APP_COLORS.divider },
	itemName: { fontSize: 15, lineHeight: 20, fontWeight: '700', color: APP_COLORS.ink },
	itemSub: { fontSize: 12, lineHeight: 16, color: APP_COLORS.inkMuted },
	itemPrice: { fontSize: 14, fontWeight: '800', color: APP_COLORS.ink },

	cancelRow: { paddingTop: 4, paddingHorizontal: 16, alignItems: 'center' },
	cancelBtn: { height: 44, paddingHorizontal: 12, justifyContent: 'center' },
	cancelBtnText: { fontSize: 14, fontWeight: '700', color: APP_COLORS.danger },
	help: {
		marginHorizontal: 16,
		paddingHorizontal: 14,
		borderRadius: 12,
		backgroundColor: APP_COLORS.surface,
		borderWidth: 1,
		borderColor: APP_COLORS.divider,
	},
	helpTitle: { fontSize: 14, lineHeight: 20, fontWeight: '700' },
})
