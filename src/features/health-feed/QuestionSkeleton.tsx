// src/features/health-feed/QuestionSkeleton.tsx
//
// Shimmer placeholders for the Health questions screens, drawn at the size of the real things (QuestionCard, the question
// article and an answer) so nothing moves when the data arrives.

import React from 'react'
import { StyleSheet, View } from 'react-native'
import { AppSkeleton, AppSoftCard } from '../../components/common'
import { APP_COLORS } from '../../config/theme'

const C = APP_COLORS.divider

/** One QuestionCard: topic pill + who asked, the title, two body lines and the status line. */
export function QuestionCardSkeleton({ ruled = false }: { ruled?: boolean }) {
	return (
		<AppSoftCard style={styles.card}>
			<View style={styles.top}>
				<AppSkeleton shimmer width={84} height={20} borderRadius={10} color={C} />
				<AppSkeleton shimmer width="38%" height={11} borderRadius={4} color={C} />
			</View>
			<AppSkeleton shimmer width="92%" height={15} borderRadius={5} color={C} />
			<AppSkeleton shimmer width="100%" height={12} borderRadius={4} color={C} />
			<AppSkeleton shimmer width="70%" height={12} borderRadius={4} color={C} />
			<View style={[styles.footer, ruled && styles.footerRule]}>
				<AppSkeleton shimmer width="46%" height={12} borderRadius={4} color={C} />
			</View>
		</AppSoftCard>
	)
}

/** A list of question cards (the Health questions list, My questions). */
export function QuestionListSkeleton({ count = 4, ruled = false }: { count?: number; ruled?: boolean }) {
	return (
		<View style={styles.list} accessibilityLabel="Loading questions">
			{Array.from({ length: count }, (_, i) => (
				<QuestionCardSkeleton key={i} ruled={ruled} />
			))}
		</View>
	)
}

/** A question detail screen: the big question card, then a few answers. */
export function QuestionThreadSkeleton() {
	return (
		<View style={styles.thread} accessibilityLabel="Loading question">
			<AppSoftCard style={styles.article}>
				<View style={styles.top}>
					<AppSkeleton shimmer width={84} height={20} borderRadius={10} color={C} />
					<AppSkeleton shimmer width="34%" height={11} borderRadius={4} color={C} />
				</View>
				<AppSkeleton shimmer width="90%" height={20} borderRadius={6} color={C} />
				<AppSkeleton shimmer width="60%" height={20} borderRadius={6} color={C} />
				<AppSkeleton shimmer width="100%" height={13} borderRadius={4} color={C} />
				<AppSkeleton shimmer width="100%" height={13} borderRadius={4} color={C} />
				<AppSkeleton shimmer width="75%" height={13} borderRadius={4} color={C} />
			</AppSoftCard>
			{[0, 1].map((i) => (
				<AppSoftCard key={i} style={styles.answer}>
					<View style={styles.top}>
						<AppSkeleton shimmer width={40} height={40} borderRadius={20} color={C} />
						<View style={styles.who}>
							<AppSkeleton shimmer width="50%" height={13} borderRadius={4} color={C} />
							<AppSkeleton shimmer width="35%" height={11} borderRadius={4} color={C} />
						</View>
					</View>
					<AppSkeleton shimmer width="100%" height={13} borderRadius={4} color={C} />
					<AppSkeleton shimmer width="96%" height={13} borderRadius={4} color={C} />
					<AppSkeleton shimmer width="60%" height={13} borderRadius={4} color={C} />
				</AppSoftCard>
			))}
		</View>
	)
}

const styles = StyleSheet.create({
	list: { gap: 10 },
	card: { marginHorizontal: 16, gap: 8 },
	top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
	footer: { marginTop: 2 },
	footerRule: { marginTop: 4, paddingTop: 10, borderTopWidth: 1, borderTopColor: APP_COLORS.divider },
	thread: { gap: 12, paddingTop: 16 },
	article: { marginHorizontal: 16, gap: 10 },
	answer: { marginHorizontal: 16, gap: 8 },
	who: { flex: 1, gap: 6 },
})
