// SpotStore seam — design-spec.md §6. Everything above this interface talks
// to `getStore()`, never to the bundled JSON or a future Supabase client
// directly, so the backing implementation can be swapped without touching
// callers (the Cycle 1 list/search UI). Reproduces the kit's 4 RPCs
// (sql/002_functions.sql) as pure methods over the mock-geocoded dataset.
//
// `nearby`/`inBounds`/`search`/`byRegion` are synchronous once a store
// exists — only obtaining the store is async, since it has to fetch+parse
// public/data/smoking_areas.json first. `getStore()` caches that fetch in a
// module-level promise so repeated calls don't re-fetch.

import { createMockStore } from "./store.mock";
import type {
	Bounds,
	Category,
	RegionAgg,
	Spot,
	SpotWithDistance,
} from "./types";

export interface SpotStore {
	/** Spots within `radiusM` meters of (lat,lng), nearest first, with coords only. */
	nearby(
		lat: number,
		lng: number,
		radiusM: number,
		categories?: Category[],
	): SpotWithDistance[];
	/** Spots inside a map viewport rectangle, with coords only. */
	inBounds(bounds: Bounds, categories?: Category[]): Spot[];
	/** Name/address_display case-insensitive contains match, max 20 results. */
	search(q: string): Spot[];
	/** Per-시군구 totals — covered-region list + outdoor/indoor counts. */
	byRegion(): RegionAgg[];
}

const DATA_URL = "/data/smoking_areas.json";

let cachedStore: Promise<SpotStore> | null = null;

const loadRawSpots = async (): Promise<Spot[]> => {
	const response = await fetch(DATA_URL);
	if (!response.ok) {
		throw new Error(`Failed to load ${DATA_URL}: ${response.status}`);
	}
	return (await response.json()) as Spot[];
};

/**
 * Loads the bundled dataset and returns a mock-backed SpotStore, caching the
 * fetch at module scope. Mock-only for now (Supabase is a //TODO stub in
 * store.supabase.ts) — swap the body for `createSupabaseStore()` once the
 * RPCs are live; callers never notice the difference.
 */
export const getStore = (): Promise<SpotStore> => {
	if (!cachedStore) {
		cachedStore = loadRawSpots().then((rawSpots) => createMockStore(rawSpots));
	}
	return cachedStore;
};
