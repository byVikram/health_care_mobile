import ApiService from './apiService'
import { API_ENDPOINTS } from '../constants/apiUrls'

/** A community the patient can join: a title, a short description and the link "Join" opens. */
export interface CommunityGroup {
	id: string
	name: string
	description: string
	link: string
}

export const listCommunityGroups = async (): Promise<{ success: boolean; data: CommunityGroup[] }> => {
	const res = await ApiService.get<{ success: boolean; data: CommunityGroup[] }>(API_ENDPOINTS.COMMUNITIES.LIST)
	return res.data
}
