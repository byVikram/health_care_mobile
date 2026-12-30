// Puts the hospital's pin on the map without a map view: the phone's current position, or a place searched by name / address.

import React, { useEffect, useState } from 'react'
import {
	ActivityIndicator,
	Pressable,
	StyleSheet,
	Text,
	View,
} from 'react-native'
import { AppScrollView as ScrollView } from '../../../components/common/layout/AppScroll'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { AppBottomSheet, AppButton, AppSearchBar } from '../../../components/common'
import { getCurrentLocation, searchPlaces, type PlaceResult } from '../../../services/locationService'
import { APP_COLORS } from '../../../config/theme'

export type Pin = { latitude: number; longitude: number }

type Props = {
	visible: boolean
	onClose: () => void
	onPick: (pin: Pin) => void
}

const SEARCH_DELAY_MS = 500

export function PinSheet({ visible, onClose, onPick }: Props) {
	const [query, setQuery] = useState('')
	const [found, setFound] = useState<{ query: string; places: PlaceResult[] }>({ query: '', places: [] })
	const [locating, setLocating] = useState(false)
	const [error, setError] = useState<string | null>(null)

	const text = query.trim()
	const searching = text.length >= 3 && found.query !== text

	useEffect(() => {
		if (text.length < 3) return
		const controller = new AbortController()
		const timer = setTimeout(() => {
			const search = async () => {
				const places = await searchPlaces(text, controller.signal)
				if (!controller.signal.aborted) setFound({ query: text, places })
			}
			void search()
		}, SEARCH_DELAY_MS)
		return () => {
			clearTimeout(timer)
			controller.abort()
		}
	}, [text])

	const close = () => {
		setQuery('')
		setError(null)
		onClose()
	}

	const pick = (pin: Pin) => {
		onPick(pin)
		close()
	}

	const pickCurrent = async () => {
		setLocating(true)
		setError(null)
		try {
			const here = await getCurrentLocation({ promptForSettings: true })
			pick({ latitude: here.latitude, longitude: here.longitude })
		} catch {
			setError('Could not get your location. Allow location access, or search for the address.')
		} finally {
			setLocating(false)
		}
	}

	return (
		<AppBottomSheet
			visible={visible}
			onClose={close}
			title="Location on map"
			subtitle="Stand at the hospital entrance, or search the address"
			appearance="modern"
		>
			<View style={styles.body}>
				<AppButton
					variant="outline"
					size="md"
					icon="crosshairs-gps"
					loading={locating}
					onPress={() => void pickCurrent()}
				>
					Use my current location
				</AppButton>
				{error ? <Text style={styles.error}>{error}</Text> : null}
				<AppSearchBar
					placeholder="Search hospital name or street"
					hints={[]}
					value={query}
					onChangeText={setQuery}
					tone="onLight"
					voice={false}
					showMicrophone={false}
				/>
				{searching ? <ActivityIndicator color={APP_COLORS.primary} /> : null}
				<ScrollView style={styles.results} keyboardShouldPersistTaps="handled">
					{text.length >= 3 && !searching && found.places.length === 0 ? (
						<Text style={styles.empty}>No places found. Try a nearby landmark.</Text>
					) : null}
					{text.length >= 3 && !searching
						? found.places.map((place) => (
								<Pressable
									key={`${place.latitude},${place.longitude}`}
									style={styles.place}
									onPress={() => pick({ latitude: place.latitude, longitude: place.longitude })}
									accessibilityRole="button"
								>
									<MaterialCommunityIcons
										name="map-marker-outline"
										size={20}
										color={APP_COLORS.primary}
									/>
									<View style={styles.flex}>
										<Text style={styles.placeName} numberOfLines={1}>
											{place.name}
										</Text>
										<Text style={styles.placeArea} numberOfLines={2}>
											{place.area}
										</Text>
									</View>
								</Pressable>
							))
						: null}
				</ScrollView>
			</View>
		</AppBottomSheet>
	)
}

const styles = StyleSheet.create({
	flex: { flex: 1 },
	body: { gap: 10, paddingBottom: 8 },
	error: { fontSize: 13, lineHeight: 18, color: APP_COLORS.danger },
	results: { maxHeight: 260 },
	empty: { paddingVertical: 12, fontSize: 13, color: APP_COLORS.inkMuted, textAlign: 'center' },
	place: {
		flexDirection: 'row',
		gap: 10,
		paddingVertical: 10,
		borderBottomWidth: 1,
		borderBottomColor: APP_COLORS.divider,
	},
	placeName: { fontSize: 14, lineHeight: 20, fontWeight: '700', color: APP_COLORS.ink },
	placeArea: { fontSize: 12, lineHeight: 16, color: APP_COLORS.inkMuted },
})
