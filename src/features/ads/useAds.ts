import { useEffect, useState } from 'react'
import { useNavigation } from '@react-navigation/native'

import { getAds, trackAdClick, type Ad, type AdPlacement } from '../../services/adService'
import { openWebUrl } from '../../utils/safeLinking'
import { resolveOfferRoute } from '../dashboard/offerTargets'

/** The ads showing in a place; empty while loading and when they cannot be loaded (a screen is complete without them). */
export const useAds = (placement: AdPlacement, refreshToken?: number): Ad[] => {
	const [ads, setAds] = useState<Ad[]>([])

	useEffect(() => {
		let active = true
		const load = async () => {
			try {
				const found = await getAds(placement)
				if (active) setAds(found)
			} catch {
				if (active) setAds([])
			}
		}
		void load()
		return () => {
			active = false
		}
	}, [placement, refreshToken])

	return ads
}

/** Counts the tap and opens what the ad points at: a web address, or one of the allowed screens. */
export const useOpenAd = () => {
	const navigation = useNavigation<any>()
	return async (ad: Ad) => {
		trackAdClick(ad.public_id).catch(() => undefined)
		const target = ad.target
		if (!target) return
		try {
			if (target.type === 'url' && target.url) {
				await openWebUrl(target.url)
			} else if (target.type === 'route' && target.route) {
				const next = resolveOfferRoute(target.route, target.params)
				if (next) navigation.navigate(next.name, next.params)
			}
		} catch {
			// Unknown route / unopenable link: nothing to do.
		}
	}
}

/** The ad that goes under row `index` of a feed of `length` rows: one after every third row, or after the last row of a
 * list shorter than that. */
export const adAfterRow = (ads: Ad[], index: number, length: number): Ad | undefined => {
	if (length < 3) return index === length - 1 ? ads[0] : undefined
	return index % 3 === 2 ? ads[(index - 2) / 3] : undefined
}
