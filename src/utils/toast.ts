import Toast from 'react-native-toast-message'

/** Placeholder feedback for design actions that have no backend yet ("Pay now", "Help", ...). */
export const showComingSoon = (text2?: string) => {
	Toast.show({ type: 'info', text1: 'Coming soon', text2 })
}

/** Same green toast the profile shows when something is saved, saying a service is not available yet. */
export const showServiceComingSoon = () => {
	Toast.show({ type: 'success', text1: 'Coming soon' })
}
