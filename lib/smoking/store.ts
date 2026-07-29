// SpotStore seam — design-spec.md §6. Everything above this interface talks
// to `getStore()`, never to the bundled JSON or a future Supabase client
// directly, so the backing implementation can be swapped without touching
// callers (the Cycle 1 list/search UI). Reproduces the kit's 4 RPCs
// (sql/002_functions.sql) as async methods over the mock-geocoded dataset.
//
// Every method is async — not just `getStore()` — even though the mock
// implementation has no I/O to await. A real Supabase-backed store has to
// `await supabase.rpc(...)` inside each of these, so keeping the interface
// sync here would force every call site to change the moment Supabase is
// wired, defeating the seam's "swap without touching callers" purpose
// (Cycle 0 review). `getStore()` itself caches its fetch in a module-level
// promise so repeated calls don't re-fetch.

import { createMockStore } from "./store.mock";
import { createSupabaseStore } from "./store.supabase";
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
	): Promise<SpotWithDistance[]>;
	/** Spots inside a map viewport rectangle, with coords only. */
	inBounds(bounds: Bounds, categories?: Category[]): Promise<Spot[]>;
	/** Name/address_display case-insensitive contains match, max 20 results. */
	search(q: string): Promise<Spot[]>;
	/** Per-시군구 totals — covered-region list + outdoor/indoor counts. */
	byRegion(): Promise<RegionAgg[]>;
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
 * Returns the active SpotStore, cached at module scope. When Supabase is
 * configured (`NEXT_PUBLIC_SUPABASE_URL` present) it talks to the live RPCs;
 * otherwise it falls back to the bundled mock dataset. Callers never notice
 * which backing store answered.
 */
export const getStore = (): Promise<SpotStore> => {
	if (!cachedStore) {
		cachedStore = process.env.NEXT_PUBLIC_SUPABASE_URL
			? Promise.resolve(createSupabaseStore())
			: (async () => createMockStore(await loadRawSpots()))();
	}
	return cachedStore;
};
