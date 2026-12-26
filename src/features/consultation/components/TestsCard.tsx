// src/features/consultation/components/TestsCard.tsx
//
// "Tests" of Today's consultation: search the lab catalogue and add a test, or add what was typed; each ordered test is a row with its
// sample line and a remove button. The list is held by the page and goes out as data and as a line of the notes (see consultationRx.ts).

import React, { useState } from 'react'
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { AppSoftCard } from '../../../components/common'
import { APP_COLORS } from '../../../config/theme'
import { newTest, type RxTest } from '../consultationRx'
import { MIN_TEST_QUERY, searchLabTests, useCatalogueSearch } from '../consultationCatalogue'
import { RxSearchField } from './RxControls'

type Props = {
	tests: RxTest[]
	onChange: (tests: RxTest[]) => void
}

export function TestsCard({ tests, onChange }: Props) {
	const [query, setQuery] = useState('')
	// The list opens when the search box is touched and shows the catalogue's first page; typing narrows it.
	const [open, setOpen] = useState(false)
	const search = useCatalogueSearch(query, MIN_TEST_QUERY, searchLabTests, open || query.trim().length > 0)
	const suggestions = search.results.filter((s) => !tests.some((t) => t.testId === s.testId))
	const typed = query.trim()
	const noHit =
		typed.length > 1 &&
		!search.loading &&
		suggestions.length === 0 &&
		!tests.some((t) => t.key === newTest(typed).key)

	const add = (test: RxTest) => {
		if (!test.name || tests.some((t) => t.key === test.key)) return
		onChange([...tests, test])
		setQuery('')
		setOpen(false)
	}

	return (
		<AppSoftCard radius={14} padding={14} style={styles.card} accessibilityLabel="Tests">
			<View style={styles.head}>
				<Text style={styles.title}>Tests</Text>
				<Text style={styles.count}>{tests.length ? `${tests.length} ordered` : 'None yet'}</Text>
			</View>

			<View>
				<RxSearchField
					value={query}
					onChangeText={setQuery}
					onFocus={() => setOpen(true)}
					placeholder="Search test to order"
				/>

				{search.loading && <Text style={styles.hint}>Searching…</Text>}
				{search.failed && (
					<Text style={styles.hint}>Could not load tests ({search.reason}). You can add what you typed.</Text>
				)}
				{suggestions.length > 0 && (
					<View style={styles.suggestions}>
						{suggestions.map((s, i) => (
							<TouchableOpacity
								key={s.testId}
								onPress={() => add(newTest(s.name, s))}
								style={[styles.suggestion, i > 0 && styles.rule]}
								accessibilityRole="button"
								accessibilityLabel={`Add ${s.name}`}
							>
								<Text style={styles.suggestionName}>
									<Text style={styles.bold}>{s.hit}</Text>
									{s.rest}
								</Text>
								{!!s.meta && <Text style={styles.muted}>{s.meta}</Text>}
							</TouchableOpacity>
						))}
					</View>
				)}
				{noHit && (
					<TouchableOpacity
						onPress={() => add(newTest(typed))}
						style={styles.addTyped}
						accessibilityRole="button"
					>
						<Text style={styles.addTypedText}>Add “{typed}” as typed</Text>
					</TouchableOpacity>
				)}
			</View>

			{tests.length === 0 && !typed && <Text style={styles.empty}>No tests yet. Search above to add one.</Text>}

			{tests.length > 0 && (
				<View style={styles.ordered}>
					{tests.map((t, i) => (
						<View key={t.key} style={[styles.orderedRow, i > 0 && styles.orderedRule]}>
							<View style={styles.orderedText}>
								<Text style={styles.name}>{t.name}</Text>
								<Text style={styles.muted}>{t.meta}</Text>
							</View>
							<TouchableOpacity
								onPress={() => onChange(tests.filter((x) => x.key !== t.key))}
								style={styles.iconBtn}
								accessibilityRole="button"
								accessibilityLabel={`Remove ${t.name}`}
							>
								<MaterialCommunityIcons name="close" size={18} color={APP_COLORS.inkMuted} />
							</TouchableOpacity>
						</View>
					))}
				</View>
			)}
		</AppSoftCard>
	)
}

const styles = StyleSheet.create({
	card: { gap: 10 },
	head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
	title: { fontSize: 15, lineHeight: 20, fontWeight: '800', color: APP_COLORS.ink },
	count: { fontSize: 12, fontWeight: '700', color: APP_COLORS.inkMuted },
	muted: { fontSize: 12, lineHeight: 16, color: APP_COLORS.inkMuted },
	hint: { marginTop: 6, fontSize: 12, lineHeight: 16, color: APP_COLORS.inkMuted },
	empty: { fontSize: 13, lineHeight: 18, color: APP_COLORS.inkMuted },
	bold: { fontWeight: '800' },

	suggestions: {
		marginTop: 6,
		borderRadius: 10,
		borderWidth: 1,
		borderColor: '#E3EAEB',
		backgroundColor: '#FFFFFF',
		overflow: 'hidden',
		shadowColor: APP_COLORS.shadow,
		shadowOffset: { width: 0, height: 10 },
		shadowOpacity: 0.12,
		shadowRadius: 12,
		elevation: 4,
	},
	suggestion: { minHeight: 44, paddingVertical: 8, paddingHorizontal: 12, backgroundColor: '#FFFFFF' },
	rule: { borderTopWidth: 1, borderTopColor: '#EEF2F3' },
	suggestionName: { fontSize: 14, lineHeight: 19, color: APP_COLORS.ink },
	addTyped: {
		marginTop: 6,
		height: 40,
		borderRadius: 9,
		borderWidth: 1,
		borderStyle: 'dashed',
		borderColor: '#9FB4B6',
		backgroundColor: '#FFFFFF',
		alignItems: 'center',
		justifyContent: 'center',
	},
	addTypedText: { fontSize: 13, fontWeight: '800', color: APP_COLORS.primary },

	ordered: { borderRadius: 12, backgroundColor: APP_COLORS.pageBg },
	orderedRow: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 8,
		paddingVertical: 10,
		paddingLeft: 12,
		paddingRight: 6,
	},
	orderedRule: { borderTopWidth: 1, borderTopColor: '#E3EAEB' },
	orderedText: { flex: 1, minWidth: 0 },
	name: { fontSize: 15, lineHeight: 20, fontWeight: '700', color: APP_COLORS.ink },
	iconBtn: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
})
