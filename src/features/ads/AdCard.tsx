import React, { useEffect } from 'react'
import type { StyleProp, ViewStyle } from 'react-native'

import { AppAdBanner } from '../../components/common'
import { trackImpression, type Ad } from '../../services/adService'
import { useOpenAd } from './useAds'

/** One ad that opens what it points at. Drawing it counts as a view. */
export default function AdCard({ ad, height, style }: { ad: Ad; height?: number; style?: StyleProp<ViewStyle> }) {
	const open = useOpenAd()
	useEffect(() => trackImpression(ad.public_id), [ad.public_id])
	return (
		<AppAdBanner
			title={ad.title}
			description={ad.subtitle}
			cta={ad.cta_label}
			tag={ad.tag}
			tone={ad.tone}
			imageUrl={ad.image_url}
			height={height}
			style={style}
			onPress={() => void open(ad)}
		/>
	)
}
