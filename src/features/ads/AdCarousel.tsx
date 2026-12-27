import React from 'react'
import { View } from 'react-native'

import { AppCarousel } from '../../components/common'
import type { AdPlacement } from '../../services/adService'
import AdCard from './AdCard'
import { useAds } from './useAds'

/** The ads of a place across the full width of the screen; nothing at all when there are none. */
export default function AdCarousel({ placement, refreshToken }: { placement: AdPlacement; refreshToken?: number }) {
	const ads = useAds(placement, refreshToken)
	if (ads.length === 0) return null
	return (
		<View>
			<AppCarousel
				data={ads}
				autoPlay
				accessibilityLabel="Sponsored"
				keyExtractor={(ad) => ad.public_id}
				renderItem={({ item }) => <AdCard ad={item} />}
			/>
		</View>
	)
}
