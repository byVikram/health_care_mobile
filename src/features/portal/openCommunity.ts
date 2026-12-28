// src/features/portal/openCommunity.ts
//
// "Join": a community is a link (a WhatsApp or Telegram group and the like) that opens outside the app.
import Toast from 'react-native-toast-message'

import { openWebUrl } from '../../utils/safeLinking'

export async function openCommunity(link: string): Promise<void> {
	try {
		await openWebUrl(link)
	} catch {
		Toast.show({ type: 'error', text1: 'Couldn’t open the link', text2: 'Please try again.' })
	}
}
