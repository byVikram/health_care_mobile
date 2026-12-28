// src/features/dashboard/components/HomeOffersSection.tsx
//
// Patient Home carousel: "Find doctors near you" is always first, then the ads of the `home` place, advancing by itself.
import React, { useMemo } from 'react'
import { useNavigation } from '@react-navigation/native'

import { AppAdBanner, AppCarousel } from '../../../components/common'
import { ROUTES } from '../../../navigation/routes'
import type { Ad } from '../../../services/adService'
import AdCard from '../../ads/AdCard'
import { useAds } from '../../ads/useAds'

type Slide = { key: string; ad?: Ad }

type Props = {
	refreshToken?: number
}

function HomeOffersSection({ refreshToken }: Props) {
	const navigation = useNavigation<any>()
	const ads = useAds('home', refreshToken)
	const slides = useMemo<Slide[]>(
		() => [{ key: 'find-doctors' }, ...ads.map((ad) => ({ key: ad.public_id, ad }))],
		[ads]
	)

	return (
		<AppCarousel
			data={slides}
			autoPlay
			autoPlayInterval={4500}
			accessibilityLabel="Offers"
			keyExtractor={(slide) => slide.key}
			renderItem={({ item }) =>
				item.ad ? (
					<AdCard ad={item.ad} />
				) : (
					<AppAdBanner
						title="Find doctors near you"
						description="Book a clinic or video consult"
						cta="Find doctors"
						tone="ink"
						onPress={() => navigation.navigate(ROUTES.STACK.DOCTOR_SEARCH)}
					/>
				)
			}
		/>
	)
}

export default React.memo(HomeOffersSection)
