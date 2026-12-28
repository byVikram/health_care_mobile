// Advertisements: the ads showing in one of the four patient places, and counting views and taps.
import ApiService from './apiService'
import { API_ENDPOINTS } from '../constants/apiUrls'
import type { AdTone } from '../components/common/display/AppAdBanner'

export type AdPlacement = 'home' | 'doctors' | 'labs' | 'reads'

export type AdTarget = { type: 'route'; route: string; params?: Record<string, unknown> } | { type: 'url'; url: string }

export interface Ad {
	public_id: string
	tag?: string | null
	title: string
	subtitle?: string | null
	cta_label?: string | null
	tone?: AdTone | null
	target?: AdTarget | null
	image_url?: string | null
}

export const getAds = async (placement: AdPlacement): Promise<Ad[]> => {
	const res = await ApiService.getWithParams<{ success: boolean; data: Ad[] }>(API_ENDPOINTS.ADS.ACTIVE, {
		placement,
	})
	const data = res.data?.data
	return Array.isArray(data) ? data.filter((ad) => !!ad?.title) : []
}

export const trackAdClick = async (publicId: string): Promise<void> => {
	await ApiService.post(API_ENDPOINTS.ADS.TRACK(publicId), { event: 'click' })
}

const seen = new Set<string>()

/** Counts a view once per ad for as long as the app stays open. */
export const trackImpression = (publicId: string): void => {
	if (seen.has(publicId)) return
	seen.add(publicId)
	ApiService.post(API_ENDPOINTS.ADS.TRACK(publicId), { event: 'impression' }).catch(() => undefined)
}
