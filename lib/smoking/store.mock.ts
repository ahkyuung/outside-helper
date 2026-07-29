// Mock SpotStore — design-spec.md §6. Computes the kit's 4 RPCs
// (sql/002_functions.sql: smoking_areas_nearby / _in_bounds / _search /
// _by_region) as pure functions over the bundled dataset, after running it
// through applyMockGeocode so every spot that can have coordinates does.

import { haversineM } from "./geo";
import { applyMockGeocode } from "./geocode";
import type { SpotStore } from "./store";
import {
	type Bounds,
	type Category,
	DEFAULT_CATEGORIES,
	type RegionAgg,
	type Spot,
	type SpotWithDistance,
} from "./types";

const SEARCH_MAX_ROWS = 20;

type GeocodedSpot = Spot & { lat: number; lng: number };

/** Type-narrowing filter — spots without coordinates can't be placed on a
 * map or have a distance, so nearby/inBounds/search all exclude them
 * (kit sql/002_functions.sql: every RPC requires `lat is not null`). */
const hasCoords = (spot: Spot): spot is GeocodedSpot =>
	spot.lat !== null && spot.lng !== null;

/** `RegionAgg.outdoor` groups the two open-air categories (design/smoking-
 * guidelines.md §1); `unspecified` counts toward `total` only. */
const isOutdoor = (category: Category): boolean =>
	category === "outdoor_designated" || category === "outdoor_booth";

/** Creates a SpotStore backed by an in-memory spot list — no fetch, so unit
 * tests can inject hand-made spots directly. Every method is async per the
 * `SpotStore` interface (store.ts) even though there's nothing to await
 * here — it resolves immediately. */
export const createMockStore = (rawSpots: Spot[]): SpotStore => {
	const spots = applyMockGeocode(rawSpots);

	const nearby = async (
		lat: number,
		lng: number,
		radiusM: number,
		categories: Category[] = DEFAULT_CATEGORIES,
	): Promise<SpotWithDistance[]> =>
		spots
			.filter(hasCoords)
			.filter((spot) => categories.includes(spot.category))
			.map((spot) => ({
				...spot,
				distanceM: haversineM({ lat, lng }, spot),
			}))
			.filter((spot) => spot.distanceM <= radiusM)
			.sort((a, b) => a.distanceM - b.distanceM);

	const inBounds = async (
		bounds: Bounds,
		categories: Category[] = DEFAULT_CATEGORIES,
	): Promise<Spot[]> =>
		spots
			.filter(hasCoords)
			.filter(
				(spot) =>
					spot.lat >= bounds.minLat &&
					spot.lat <= bounds.maxLat &&
					spot.lng >= bounds.minLng &&
					spot.lng <= bounds.maxLng,
			)
			.filter((spot) => categories.includes(spot.category))
			// kit sql/002_functions.sql smoking_areas_in_bounds: `order by s.category, s.name`.
			.sort(
				(a, b) =>
					a.category.localeCompare(b.category) || a.name.localeCompare(b.name),
			);

	const search = async (q: string): Promise<Spot[]> => {
		const needle = q.toLowerCase();
		return (
			spots
				.filter(hasCoords)
				.filter(
					(spot) =>
						spot.name.toLowerCase().includes(needle) ||
						spot.address.display.toLowerCase().includes(needle),
				)
				// TODO: match kit's similarity(name,q) ranking when wiring Supabase —
				// the mock keeps simple array-order matches under the cap instead of
				// the kit's smoking_areas_search pg_trgm similarity ordering.
				.slice(0, SEARCH_MAX_ROWS)
		);
	};

	const byRegion = async (): Promise<RegionAgg[]> => {
		const bySigunguCode = new Map<string, RegionAgg>();
		for (const spot of spots) {
			const { sigungu_code: sigunguCode, sido, sigungu } = spot.region;
			const agg = bySigunguCode.get(sigunguCode) ?? {
				sigunguCode,
				sido,
				sigungu,
				total: 0,
				outdoor: 0,
				indoor: 0,
			};
			agg.total += 1;
			if (isOutdoor(spot.category)) {
				agg.outdoor += 1;
			} else if (spot.category === "indoor_smoking_room") {
				agg.indoor += 1;
			}
			bySigunguCode.set(sigunguCode, agg);
		}
		return [...bySigunguCode.values()].sort((a, b) =>
			a.sigunguCode.localeCompare(b.sigunguCode),
		);
	};

	return { nearby, inBounds, search, byRegion };
};
