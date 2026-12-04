// src/features/health-feed/HealthQuestionsPage.tsx
//
// "Health questions" from the Health feeds design: the shared solid teal header with a search field, topic chips, a count + sort
// row, question cards (topic pill, who asked, 2-line preview, answered / waiting status), an empty state and a fixed "Ask a free
// question" button that opens the ask sheet.
//
// The SERVER does the filtering (GET /api/qa): the search words (`search`), the chosen topic (`tag`), the order (`sort`) and the
// paging (`page`, `limit`, with the next page loaded as the list is scrolled). The count is the server's `meta.total` for the
// filtered list, and the topic chips are the topics the public questions really have (GET /api/qa/tags). Nothing is filtered or
// sorted on the phone.

import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
	ActivityIndicator,
	FlatList,
	Pressable,
	RefreshControl,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from 'react-native'
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AppPathIcon } from '../../components/common'
import { APP_COLORS } from '../../config/theme'
import { ROUTES } from '../../navigation/routes'
import type { AppStackParamList } from '../../navigation/types'
import {
	listHealthQuestions,
	listQuestionTags,
	type PatientQuestion,
	type QuestionSort,
} from '../../services/qaService'
import { AskQuestionSheet } from './AskQuestionSheet'
import { FeedHeader } from './FeedHeader'
import { MyQuestionsLink } from './MyQuestionsLink'
import { QuestionCard } from './QuestionCard'
import { FEED_ICONS, askerLine } from './feedTheme'

export { askerLine }

type Nav = NativeStackNavigationProp<AppStackParamList>

const ALL_LABEL = 'All'
const PAGE_SIZE = 20
const SEARCH_DELAY_MS = 300

/** The topic chips; null when they cannot load (the chips are an extra: the list works without them). */
const fetchTopics = async (): Promise<string[] | null> => {
	try {
		return await listQuestionTags()
	} catch {
		return null
	}
}

export default function HealthQuestionsPage() {
	const navigation = useNavigation<Nav>()
	const route = useRoute<RouteProp<AppStackParamList, typeof ROUTES.STACK.PATIENT_QUESTIONS_LIST>>()
	const insets = useSafeAreaInsets()

	const [rows, setRows] = useState<PatientQuestion[]>([])
	const [total, setTotal] = useState(0)
	const [page, setPage] = useState(1)
	const [pages, setPages] = useState(1)
	const [topics, setTopics] = useState<string[]>([])
	const [loading, setLoading] = useState(true)
	const [loadingMore, setLoadingMore] = useState(false)
	const [refreshing, setRefreshing] = useState(false)
	const [query, setQuery] = useState('') // what is typed
	const [search, setSearch] = useState('') // what is sent, once typing pauses
	const [topic, setTopic] = useState<string | null>(null) // null = every topic
	const [sort, setSort] = useState<QuestionSort>('newest')
	const [error, setError] = useState(false)
	const [askOpen, setAskOpen] = useState(!!route.params?.openAskModal)

	// Only the newest request may change the screen: a slow answer for "co" must not replace the one for "cough", and a pull-to-refresh
	// or a freshly posted question takes over from the load that was running.
	const latest = useRef(0)
	const mounted = useRef(true)

	useEffect(() => {
		mounted.current = true
		return () => {
			mounted.current = false
		}
	}, [])

	useEffect(() => {
		const t = setTimeout(() => setSearch(query.trim()), SEARCH_DELAY_MS)
		return () => clearTimeout(t)
	}, [query])

	// Loads one page. A fresh list ('replace') ends the spinner itself, only when it is the newest request; a superseded one never
	// touches the screen. A failed fresh list clears the list, so nothing from the previous filter stays under the new one.
	const loadPage = useCallback(
		async (pageNo: number, mode: 'replace' | 'append') => {
			const id = ++latest.current
			try {
				const res = await listHealthQuestions(
					search || undefined,
					pageNo,
					PAGE_SIZE,
					undefined,
					topic ?? undefined,
					sort
				)
				if (id !== latest.current || !mounted.current) return
				if (!res.success) throw new Error('questions failed')
				setRows((prev) => {
					if (mode === 'replace') return res.data
					const seen = new Set(prev.map((q) => q.id)) // a question posted meanwhile shifts the pages: never show one twice
					return [...prev, ...res.data.filter((q) => !seen.has(q.id))]
				})
				setPage(pageNo)
				setPages(res.meta?.pages ?? 1)
				setTotal(res.meta?.total ?? res.data.length)
				if (mode === 'replace') {
					setError(false)
					setLoading(false)
				}
			} catch {
				if (id !== latest.current || !mounted.current) return
				// A page that fails to append is simply asked for again on the next scroll; only a fresh list shows the error.
				if (mode === 'replace') {
					setRows([])
					setTotal(0)
					setPage(1)
					setPages(1)
					setError(true)
					setLoading(false)
				}
			}
		},
		[search, topic, sort]
	)

	const refreshTopics = useCallback(async () => {
		const found = await fetchTopics()
		if (found && mounted.current) setTopics(found)
	}, [])

	useEffect(() => {
		let active = true
		const run = async () => {
			const found = await fetchTopics()
			if (active && found) setTopics(found)
		}
		void run()
		return () => {
			active = false
		}
	}, [])

	// A new search, topic or order starts the list again from the first page, on the server.
	useEffect(() => {
		const run = async () => {
			setLoading(true)
			await loadPage(1, 'replace')
		}
		void run()
	}, [loadPage])

	const onRefresh = async () => {
		setRefreshing(true)
		try {
			await Promise.all([loadPage(1, 'replace'), refreshTopics()])
		} finally {
			if (mounted.current) setRefreshing(false)
		}
	}

	const loadMore = async () => {
		if (loading || loadingMore || refreshing || page >= pages) return
		setLoadingMore(true)
		try {
			await loadPage(page + 1, 'append')
		} finally {
			if (mounted.current) setLoadingMore(false)
		}
	}

	const openThread = (q: PatientQuestion) =>
		navigation.navigate(ROUTES.STACK.PATIENT_QUESTION_DETAIL, { questionId: q.id, question: q })

	// A chosen topic that the server no longer lists (its last question was hidden) stays on screen as a chip, so the filter is visible
	// and can be switched off.
	const chipTopics = topic !== null && !topics.includes(topic) ? [topic, ...topics] : topics

	return (
		<View style={styles.page}>
			<FeedHeader
				title="Health questions"
				subtitle="Answered by verified doctors"
				onBack={() => (navigation.canGoBack() ? navigation.goBack() : undefined)}
				search={{
					value: query,
					onChange: setQuery,
					context: 'healthQuestionsFeed',
				}}
				paddingBottom={14}
				solid
			/>

			<FlatList
				data={loading ? [] : rows}
				keyExtractor={(q) => q.id}
				refreshControl={
					<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={APP_COLORS.primary} />
				}
				contentContainerStyle={{ paddingBottom: 96 + insets.bottom }}
				showsVerticalScrollIndicator={false}
				keyboardShouldPersistTaps="handled"
				onEndReached={() => void loadMore()}
				onEndReachedThreshold={0.4}
				ListHeaderComponent={
					<View>
						<View style={styles.myQuestions}>
							<MyQuestionsLink onPress={() => navigation.navigate(ROUTES.STACK.PATIENT_MY_QUESTIONS)} />
						</View>
						{chipTopics.length > 0 && (
							<ScrollView
								horizontal
								showsHorizontalScrollIndicator={false}
								contentContainerStyle={styles.chips}
								accessibilityRole="radiogroup"
							>
								{[null, ...chipTopics].map((t) => {
									const on = t === topic
									return (
										<Pressable
											key={t === null ? 'all-topics' : `topic:${t}`}
											accessibilityRole="radio"
											accessibilityState={{ selected: on }}
											onPress={() => setTopic(t)}
											style={[styles.chip, on && styles.chipOn]}
										>
											<Text
												numberOfLines={1}
												style={[styles.chipText, { color: on ? '#FFFFFF' : APP_COLORS.ink }]}
											>
												{t ?? ALL_LABEL}
											</Text>
										</Pressable>
									)
								})}
							</ScrollView>
						)}
						<View style={styles.countRow}>
							<Text style={styles.count}>
								{loading ? ' ' : `${total} ${total === 1 ? 'question' : 'questions'}`}
							</Text>
							<Pressable
								onPress={() => setSort(sort === 'newest' ? 'most_answered' : 'newest')}
								accessibilityRole="button"
								accessibilityLabel={`Sort by, ${sort === 'newest' ? 'Newest' : 'Most answered'}`}
								style={styles.sort}
							>
								<Text style={styles.sortText}>{sort === 'newest' ? 'Newest' : 'Most answered'}</Text>
								<AppPathIcon d="M6 9l6 6 6-6" size={16} strokeWidth={2.2} color={APP_COLORS.ink} />
							</Pressable>
						</View>
					</View>
				}
				ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
				renderItem={({ item }) => <QuestionCard q={item} onPress={() => openThread(item)} />}
				ListFooterComponent={
					loadingMore ? (
						<ActivityIndicator style={{ marginVertical: 16 }} color={APP_COLORS.primary} />
					) : undefined
				}
				ListEmptyComponent={
					loading ? (
						<ActivityIndicator style={{ marginTop: 40 }} color={APP_COLORS.primary} />
					) : error ? (
						<View style={styles.empty}>
							<Text style={styles.emptyTitle}>Couldn’t load questions</Text>
							<Text style={styles.emptyText}>Check your connection and pull down to try again.</Text>
						</View>
					) : (
						<View style={styles.empty}>
							<Text style={styles.emptyTitle}>No questions found</Text>
							<Text style={styles.emptyText}>Try another word, or ask your own question.</Text>
						</View>
					)
				}
			/>

			<View pointerEvents="box-none" style={[styles.fabWrap, { bottom: Math.max(16, insets.bottom + 8) }]}>
				<Pressable onPress={() => setAskOpen(true)} accessibilityRole="button" style={styles.fab}>
					<AppPathIcon d={FEED_ICONS.plus} size={20} strokeWidth={2.4} color="#FFFFFF" />
					<Text style={styles.fabText}>Ask a free question</Text>
				</Pressable>
			</View>

			<AskQuestionSheet
				visible={askOpen}
				onClose={() => setAskOpen(false)}
				onPosted={() => {
					void loadPage(1, 'replace')
					void refreshTopics()
				}}
				onViewQuestion={(id) => navigation.navigate(ROUTES.STACK.PATIENT_QUESTION_DETAIL, { questionId: id })}
			/>
		</View>
	)
}

const styles = StyleSheet.create({
	page: { flex: 1, backgroundColor: APP_COLORS.pageBg },
	myQuestions: { paddingHorizontal: 16, paddingTop: 14 },
	chips: { gap: 8, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 },
	chip: {
		height: 36,
		paddingHorizontal: 14,
		borderRadius: 9999,
		borderWidth: 1,
		borderColor: APP_COLORS.divider,
		backgroundColor: '#FFFFFF',
		alignItems: 'center',
		justifyContent: 'center',
	},
	chipOn: { backgroundColor: APP_COLORS.primary, borderColor: APP_COLORS.primary },
	chipText: { fontSize: 13, fontWeight: '700' },
	countRow: {
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-between',
		paddingHorizontal: 16,
		paddingTop: 12,
		paddingBottom: 10,
	},
	count: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: APP_COLORS.inkMuted },
	sort: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 4,
		height: 32,
		paddingLeft: 12,
		paddingRight: 8,
		borderRadius: 9999,
		borderWidth: 1,
		borderColor: APP_COLORS.divider,
		backgroundColor: '#FFFFFF',
	},
	sortText: { fontSize: 13, fontWeight: '700', color: APP_COLORS.ink },
	empty: { alignItems: 'center', paddingHorizontal: 32, paddingVertical: 48, gap: 4 },
	emptyTitle: { fontSize: 16, lineHeight: 22, fontWeight: '800', color: APP_COLORS.ink },
	emptyText: { fontSize: 13, lineHeight: 19, textAlign: 'center', color: APP_COLORS.inkMuted },
	fabWrap: { position: 'absolute', left: 16, right: 16 },
	fab: {
		height: 52,
		borderRadius: 12,
		backgroundColor: APP_COLORS.primary,
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'center',
		gap: 8,
		shadowColor: APP_COLORS.ink,
		shadowOpacity: 0.25,
		shadowRadius: 12,
		shadowOffset: { width: 0, height: 6 },
		elevation: 6,
	},
	fabText: { fontSize: 16, fontWeight: '800', color: '#FFFFFF' },
})
