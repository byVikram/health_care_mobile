// src/features/consultation/consultationCatalogue.ts
//
// What the doctor searches in "Today's consultation": medicines from LabStack (GET /api/pharmacy/drugs/search) and tests from the lab
// catalogue (GET /api/laboratory/catalogue?kind=test). Both are read through the backend; this app never talks to LabStack. A failed search
// shows inline in the card (and the doctor can still add what they typed), so neither call raises the global error dialog.

import { useEffect, useState } from 'react'
import ApiService from '../../services/apiService'
import { API_ENDPOINTS } from '../../constants/apiUrls'
import { fetchCatalogue } from '../laboratory/labService'
import { splitHit, type MedicineSuggestion, type TestSuggestion } from './consultationRx'

/** A medicine search needs at least this many characters (the server refuses fewer). */
export const MIN_DRUG_QUERY = 3
/** The Tests list opens with the first page of the catalogue before anything is typed, as the patient's lab list does. */
export const MIN_TEST_QUERY = 0
const DEBOUNCE_MS = 300

type ApiDrug = { id: string; name: string; salt?: string | null; pack?: string | null }
type DrugList = { items: ApiDrug[] }

export async function searchDrugs(query: string): Promise<MedicineSuggestion[]> {
	const res = await ApiService.get<{ data: DrugList }>(API_ENDPOINTS.PHARMACY.DRUG_SEARCH, {
		skipGlobalError: true,
		params: { query: query.trim(), page: 1, page_size: 12 },
	})
	return (res.data.data.items ?? []).map((d) => ({
		drugId: d.id,
		name: d.name,
		meta: [d.salt, d.pack].filter(Boolean).join(' · '),
		...splitHit(d.name, query),
	}))
}

export async function searchLabTests(query: string): Promise<TestSuggestion[]> {
	// Tests AND packages, packages first, as the patient's lab list does; the kind is saved with the prescription.
	const list = await fetchCatalogue({ query: query.trim(), limit: 10 })
	return list.items.map((t) => ({
		testId: t.id,
		kind: t.kind,
		name: t.display_name || t.name,
		meta:
			t.kind === 'package'
				? ['Package', t.tests_count ? `${t.tests_count} tests` : ''].filter(Boolean).join(' · ')
				: [t.category, t.sample_types?.[0]].filter(Boolean).join(' · '),
		...splitHit(t.display_name || t.name, query),
	}))
}

export type CatalogueSearch<T> = { results: T[]; loading: boolean; failed: boolean; reason: string }

/** Why a search failed, in the server's own words when it gave any ("not configured", "unavailable"), else a plain fallback. */
function failureReason(err: unknown): string {
	const e = err as { response?: { status?: number; data?: { message?: string } }; message?: string }
	const status = e?.response?.status
	const message = e?.response?.data?.message || e?.message
	return [status ? `Error ${status}` : 'No answer from the server', message].filter(Boolean).join(': ')
}

/**
 * Runs `fetcher` for the typed text once the doctor pauses typing, ignoring answers that arrive after the text changed. Below `minLength`
 * nothing is searched and the list is empty.
 */
export function useCatalogueSearch<T>(
	query: string,
	minLength: number,
	fetcher: (query: string) => Promise<T[]>,
	/** False: nothing is searched (the list is empty) until it turns true, e.g. until the search box is opened. */
	enabled = true
): CatalogueSearch<T> {
	const [state, setState] = useState<CatalogueSearch<T>>({ results: [], loading: false, failed: false, reason: '' })
	const text = query.trim()

	useEffect(() => {
		if (!enabled || text.length < minLength) {
			setState({ results: [], loading: false, failed: false, reason: '' })
			return
		}
		let active = true
		setState((s) => ({ ...s, loading: true, failed: false, reason: '' }))
		const timer = setTimeout(async () => {
			try {
				const results = await fetcher(text)
				if (active) setState({ results, loading: false, failed: false, reason: '' })
			} catch (err) {
				if (__DEV__) console.warn('[consultationCatalogue] search failed', failureReason(err))
				if (active) setState({ results: [], loading: false, failed: true, reason: failureReason(err) })
			}
		}, DEBOUNCE_MS)
		return () => {
			active = false
			clearTimeout(timer)
		}
		// `fetcher` is a module-level function: only the text and the threshold start a new search.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [text, minLength, enabled])

	return state
}
