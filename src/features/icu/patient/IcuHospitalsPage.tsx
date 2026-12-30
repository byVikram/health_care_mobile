// "Find ICU beds": verified hospitals with their free ICU beds, nearest first, with search (typed or spoken), bed type
// chips and filters. The numbers refresh while the screen is open and on pull-down.

import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
	RefreshControl,
	StyleSheet,
	Text,
	View,
} from 'react-native'
import { AppFlatList as FlatList, AppScrollView as ScrollView } from '../../../components/common/layout/AppScroll'
import { useNavigation, type NavigationProp } from '@react-navigation/native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
	AppButton,
	AppChip,
	AppEmptyCard,
	AppFilterSheet,
	AppScreenHeader,
	AppSearchBar,
	LocationSelector,
	type AppFilterGroup,
	sheetErrorMessage,
} from '../../../components/common'
import { AppOptionSheet } from '../../../components/common/inputs/AppOptionSheet'
import { useAuth } from '../../../context/AuthContext'
import { ROUTES } from '../../../navigation/routes'
import type { AppStackParamList } from '../../../navigation/types'
import {
	fetchIcuHospitals,
	type BedType,
	type HospitalPage,
	type HospitalSort,
	type HospitalType,
} from '../../../services/icuService'
import { APP_COLORS } from '../../../config/theme'
import { AmbulanceBanner } from '../components/AmbulanceBanner'
import { HospitalCardSkeleton } from '../components/IcuSkeletons'
import { BED_INFO, BED_TYPES, HOSPITAL_TYPE_OPTIONS } from '../icuFormat'
import { IcuHospitalCard } from './IcuHospitalCard'
import { useLiveRefresh } from './useLiveRefresh'

const SEARCH_DELAY_MS = 400
const PAGE_SIZE = 10
const MAX_SHOWN = 50 // the server's largest page

const SORTS: { value: HospitalSort; label: string }[] = [
	{ value: 'nearest', label: 'Nearest' },
	{ value: 'beds', label: 'Most beds free' },
	{ value: 'updated', label: 'Recently updated' },
]

type Filters = { beds: BedType[]; ventilator: boolean; available: boolean; type: HospitalType | '' }

const NO_FILTERS: Filters = { beds: [], ventilator: false, available: false, type: '' }

const FILTER_GROUPS: AppFilterGroup[] = [
	{
		key: 'beds',
		label: 'Bed type',
		title: 'Bed type',
		hint: 'Shows hospitals with any of these free',
		multi: true,
		options: BED_TYPES.map((type) => ({ value: type, label: BED_INFO[type].name })),
	},
	{
		key: 'needs',
		label: 'Availability',
		title: 'Availability',
		multi: true,
		options: [
			{ value: 'available', label: 'Has ICU beds free now' },
			{ value: 'ventilator', label: 'Has a ventilator free' },
		],
	},
	{
		key: 'type',
		label: 'Hospital type',
		title: 'Hospital type',
		multi: false,
		options: [{ value: '', label: 'Any' }, ...HOSPITAL_TYPE_OPTIONS],
	},
]

export default function IcuHospitalsPage() {
	const navigation = useNavigation<NavigationProp<AppStackParamList>>()
	const insets = useSafeAreaInsets()
	const { currentLocation } = useAuth()
	const lat = currentLocation?.latitude ?? null
	const lng = currentLocation?.longitude ?? null

	const [text, setText] = useState('')
	const [search, setSearch] = useState('')
	const [filters, setFilters] = useState<Filters>(NO_FILTERS)
	const [sort, setSort] = useState<HospitalSort>('nearest')
	const [limit, setLimit] = useState(PAGE_SIZE)
	const [page, setPage] = useState<HospitalPage | null>(null)
	const [error, setError] = useState<string | null>(null)
	const [refreshing, setRefreshing] = useState(false)
	const [filtersOpen, setFiltersOpen] = useState(false)
	const [sortOpen, setSortOpen] = useState(false)

	useEffect(() => {
		const timer = setTimeout(() => setSearch(text.trim()), SEARCH_DELAY_MS)
		return () => clearTimeout(timer)
	}, [text])

	// Only the newest request may answer: an older search or filter can come back late.
	const latest = useRef(0)

	const load = useCallback(async () => {
		const request = ++latest.current
		try {
			const result = await fetchIcuHospitals({
				search,
				bedTypes: filters.beds,
				ventilator: filters.ventilator,
				available: filters.available,
				hospitalType: filters.type || null,
				lat,
				lng,
				sort,
				limit,
			})
			if (request !== latest.current) return
			setPage(result)
			setError(null)
		} catch (e) {
			if (request !== latest.current) return
			setError(sheetErrorMessage(e, 'Check your connection and try again.'))
		}
	}, [search, filters, sort, limit, lat, lng])

	useLiveRefresh(load)

	const refresh = async () => {
		setRefreshing(true)
		await load()
		setRefreshing(false)
	}

	const change = (next: Filters) => {
		setFilters(next)
		setLimit(PAGE_SIZE)
	}

	const toggleBed = (type: BedType) =>
		change({
			...filters,
			beds: filters.beds.includes(type) ? filters.beds.filter((t) => t !== type) : [...filters.beds, type],
		})

	const selected = (group: string) => {
		if (group === 'beds') return filters.beds
		if (group === 'type') return [filters.type]
		return [...(filters.available ? ['available'] : []), ...(filters.ventilator ? ['ventilator'] : [])]
	}
	const countOf = (group: string) => (group === 'type' ? (filters.type ? 1 : 0) : selected(group).length)
	const filterCount = countOf('beds') + countOf('needs') + countOf('type')

	const onSelect = (group: string, value: string) => {
		if (group === 'beds') toggleBed(value as BedType)
		else if (group === 'type') change({ ...filters, type: value as HospitalType | '' })
		else if (value === 'available') change({ ...filters, available: !filters.available })
		else change({ ...filters, ventilator: !filters.ventilator })
	}

	const items = page?.items ?? []
	const narrowed = !!search || filterCount > 0

	return (
		<View style={styles.screen}>
			<AppScreenHeader variant="bar" title="Find ICU beds">
				<View style={styles.headerStack}>
					<LocationSelector />
					<AppSearchBar context="icuHospitals" value={text} onChangeText={setText} />
				</View>
			</AppScreenHeader>

			<FlatList
				data={items}
				keyExtractor={(item) => item.id}
				contentContainerStyle={[styles.content, { paddingBottom: 24 + insets.bottom }]}
				refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
				keyboardShouldPersistTaps="handled"
				onEndReached={() => {
					if (page && items.length >= limit && page.total > items.length && limit < MAX_SHOWN) {
						setLimit((n) => Math.min(n + PAGE_SIZE, MAX_SHOWN))
					}
				}}
				onEndReachedThreshold={0.4}
				ListHeaderComponent={
					<View style={styles.top}>
						<ScrollView
							horizontal
							showsHorizontalScrollIndicator={false}
							contentContainerStyle={styles.chips}
						>
							<AppChip
								label={filterCount ? `Filters (${filterCount})` : 'Filters'}
								icon="tune-variant"
								variant="soft"
								selected={filterCount > 0}
								onPress={() => setFiltersOpen(true)}
							/>
							<AppChip
								label={SORTS.find((s) => s.value === sort)?.label ?? 'Nearest'}
								icon="sort"
								variant="soft"
								onPress={() => setSortOpen(true)}
							/>
							{BED_TYPES.map((type) => (
								<AppChip
									key={type}
									label={BED_INFO[type].short}
									variant="soft"
									selected={filters.beds.includes(type)}
									onPress={() => toggleBed(type)}
								/>
							))}
						</ScrollView>
						<AmbulanceBanner />
						<Text style={styles.section} accessibilityRole="header">
							{lat != null ? 'Hospitals near you' : 'Hospitals'}
						</Text>
						{error && page ? <Text style={styles.error}>Couldn’t refresh. {error}</Text> : null}
					</View>
				}
				ListEmptyComponent={
					page ? (
						<AppEmptyCard
							title={narrowed ? 'No hospitals match' : 'No hospitals listed yet'}
							message={
								narrowed
									? 'Try a different bed type or search. In an emergency call 108.'
									: 'Verified hospitals will appear here. In an emergency call 108.'
							}
						/>
					) : error ? (
						<View style={styles.retry}>
							<AppEmptyCard title="Couldn't load hospitals" message={error} />
							<AppButton variant="outline" size="md" onPress={() => void refresh()}>
								Try again
							</AppButton>
						</View>
					) : (
						<View style={styles.retry}>
							<HospitalCardSkeleton />
							<HospitalCardSkeleton />
							<HospitalCardSkeleton />
						</View>
					)
				}
				renderItem={({ item }) => (
					<IcuHospitalCard
						hospital={item}
						onPress={() => navigation.navigate(ROUTES.STACK.ICU_HOSPITAL_DETAIL, { hospitalId: item.id })}
					/>
				)}
			/>

			<AppFilterSheet
				visible={filtersOpen}
				groups={FILTER_GROUPS}
				selected={selected}
				count={countOf}
				onSelect={onSelect}
				onClearAll={() => change(NO_FILTERS)}
				onClose={() => setFiltersOpen(false)}
			/>
			<AppOptionSheet
				visible={sortOpen}
				onClose={() => setSortOpen(false)}
				title="Sort by"
				mode="single"
				options={SORTS}
				selected={[sort]}
				onToggle={(value) => setSort(value as HospitalSort)}
			/>
		</View>
	)
}

const styles = StyleSheet.create({
	screen: { flex: 1, backgroundColor: APP_COLORS.pageBg },
	headerStack: { gap: 10 },
	content: { padding: 16, gap: 12 },
	top: { gap: 12 },
	chips: { gap: 8 },
	section: { fontSize: 15, lineHeight: 20, fontWeight: '800', color: APP_COLORS.ink },
	error: { fontSize: 12, lineHeight: 16, color: APP_COLORS.danger },
	retry: { gap: 12 },
})
