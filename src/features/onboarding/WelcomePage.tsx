// src/features/onboarding/WelcomePage.tsx
//
// The first screen of a NEW account, right after its OTP is verified (RegisterPage): the auth hero with the greeting, then "Set up
// your profile" with the steps the Profile tab will ask for (patient, doctor, healthcare provider; any other role just gets the
// button), and a pinned "Set up my profile" that carries on to the Profile tab. A patient can also "Skip for now" to the home tabs.
// The words come from welcomeContent.ts. It is shown once: a later launch goes straight to the tabs. Everything drawn here is a
// shared component.

import React from 'react'
import {
	StyleSheet,
	Text,
} from 'react-native'
import { AppScrollView as ScrollView } from '../../components/common/layout/AppScroll'
import {
	AppButton,
	AppFooterBar,
	AppNavRow,
	AppSection,
	AppSoftCard,
	AppTag,
	AppTextLink,
} from '../../components/common'
import { APP_COLORS } from '../../config/theme'
import { useAuth } from '../../context/AuthContext'
import { ROUTES } from '../../navigation/routes'
import type { AppStackScreenProps } from '../../navigation/types'
import { AuthHero } from '../auth/components/AuthKit'
import { welcomeContent } from './welcomeContent'

export default function WelcomePage({ navigation }: AppStackScreenProps<typeof ROUTES.STACK.WELCOME>) {
	const { role, user } = useAuth()
	const content = welcomeContent(role, user?.name)

	// Nothing is left behind the welcome screen, so both ways out replace it (back never returns here).
	const setUp = () =>
		navigation.reset({ index: 0, routes: [{ name: ROUTES.MAIN.TABS, params: { screen: ROUTES.MAIN.PROFILE } }] })
	const skip = () => navigation.reset({ index: 0, routes: [{ name: ROUTES.MAIN.TABS }] })

	return (
		<>
			<AuthHero title={content.greeting} subtitle={content.subtitle} height={188} />
			<ScrollView style={styles.page} showsVerticalScrollIndicator={false}>
				<AppSection title="Set up your profile" titleSize="sm" gap={6} marginTop={0}>
					<Text style={styles.intro}>{content.intro}</Text>
					{content.items.length > 0 && (
						<AppSoftCard padding={0} radius={12}>
							{content.items.map((item, i) => (
								<AppNavRow
									key={item.title}
									leading={{ icon: item.icon, tone: 'mint' }}
									title={item.title}
									subtitle={item.text}
									trailing={false}
									minHeight={56}
									divider={i < content.items.length - 1}
									style={styles.row}
								/>
							))}
						</AppSoftCard>
					)}
					{!!content.duration && (
						<AppTag
							label={content.duration}
							icon="clock-outline"
							bg="transparent"
							ink={APP_COLORS.inkMuted}
							style={styles.duration}
						/>
					)}
				</AppSection>
			</ScrollView>

			<AppFooterBar direction="column" bottomPadding={8}>
				<AppButton size="lg" onPress={setUp}>
					Set up my profile
				</AppButton>
				{content.canSkip && (
					<AppTextLink
						label="Skip for now"
						trailingIcon="none"
						tone="primary"
						onPress={skip}
						style={styles.skip}
					/>
				)}
			</AppFooterBar>
		</>
	)
}

const styles = StyleSheet.create({
	page: { flex: 1, backgroundColor: APP_COLORS.surface },
	intro: { fontSize: 13, lineHeight: 18, color: APP_COLORS.inkMuted },
	row: { paddingHorizontal: 12 },
	duration: { paddingHorizontal: 0, marginTop: 4 },
	skip: { alignSelf: 'center' },
})
