// Mock geocode — design-spec.md §5. The bundled dataset has no coordinates
// for 862 of its 1,114 records (geocode_status 'pending'); this assigns each
// one a deterministic synthetic point so the list/nearby UI has something to
// sort and measure against. The point is a function of the spot's own
// sigungu_code + id, so it's stable across reloads without being persisted
// anywhere.
//
// Every record in this branch's dataset is either 'pending' (no coords) or
// 'source' (real coords from the original CSV, scattered nationwide) — never
// 'failed' — but the schema documents 'failed' (descriptive-only addresses
// that couldn't be geocoded, kit SCHEMA.md §2) and `applyMockGeocode` handles
// it by leaving the spot coordinate-less rather than inventing a point.
//
// The synthetic point is deliberately confined to a Seoul-metro bounding box
// regardless of the spot's real region (design-spec.md §5) — this is a mock
// approximation, not a claim of accuracy; it goes away once real coordinates
// replace it.
import type { Spot } from "./types";

const SEOUL_BBOX = {
	minLat: 37.42,
	maxLat: 37.7,
	minLng: 126.8,
	maxLng: 127.18,
};

/** ±this many degrees of jitter around a sigungu's base point (~1.1km at this latitude). */
const JITTER_DEG = 0.01;

/**
 * Deterministic string → [0, 1) hash (DJB2-derived). Not cryptographic —
 * just needs to scatter distinct inputs across the unit interval so the
 * same spot always maps to the same synthetic coordinate.
 */
const hashToUnit = (input: string): number => {
	let hash = 5381;
	for (let i = 0; i < input.length; i += 1) {
		hash = (hash * 33 + input.charCodeAt(i)) | 0;
	}
	return (hash >>> 0) / 0xffffffff;
};

/** Base point for a sigungu, placed inside the bbox shrunk by the jitter
 * amplitude on every side — so base ± jitter always lands back inside the
 * full bbox. */
const basePoint = (sigunguCode: string): { lat: number; lng: number } => {
	const latSpan = SEOUL_BBOX.maxLat - SEOUL_BBOX.minLat - 2 * JITTER_DEG;
	const lngSpan = SEOUL_BBOX.maxLng - SEOUL_BBOX.minLng - 2 * JITTER_DEG;
	return {
		lat:
			SEOUL_BBOX.minLat +
			JITTER_DEG +
			hashToUnit(`${sigunguCode}:lat`) * latSpan,
		lng:
			SEOUL_BBOX.minLng +
			JITTER_DEG +
			hashToUnit(`${sigunguCode}:lng`) * lngSpan,
	};
};

/** Small per-spot offset from its sigungu's base point, in [-JITTER_DEG, JITTER_DEG]. */
const jitter = (id: string): { lat: number; lng: number } => ({
	lat: (hashToUnit(`${id}:lat`) * 2 - 1) * JITTER_DEG,
	lng: (hashToUnit(`${id}:lng`) * 2 - 1) * JITTER_DEG,
});

/**
 * Deterministic synthetic coordinates for one spot: a base point derived
 * from `region.sigungu_code`, jittered by a small offset derived from `id`.
 * `null` for `geocode_status === 'failed'` — those addresses are
 * descriptive-only and don't get a synthetic point (kit §8: don't invent
 * locations for data that couldn't be located).
 *
 * //TODO: replace with real Kakao geocode (lat/lng from the address) when wired.
 */
export const mockGeocode = (
	spot: Spot,
): { lat: number; lng: number } | null => {
	if (spot.geocode_status === "failed") {
		return null;
	}
	const base = basePoint(spot.region.sigungu_code);
	const offset = jitter(spot.id);
	return { lat: base.lat + offset.lat, lng: base.lng + offset.lng };
};

/**
 * Fills in coordinates for spots that don't have any yet. Spots already
 * carrying real coordinates (`geocode_status` 'source' or 'geocoded') are
 * left untouched; 'pending' spots get a mock point and become 'geocoded';
 * 'failed' spots are left coordinate-less.
 */
export const applyMockGeocode = (spots: Spot[]): Spot[] =>
	spots.map((spot) => {
		if (
			spot.geocode_status === "source" ||
			spot.geocode_status === "geocoded"
		) {
			return spot;
		}
		const coords = mockGeocode(spot);
		if (!coords) {
			return { ...spot, lat: null, lng: null };
		}
		return {
			...spot,
			lat: coords.lat,
			lng: coords.lng,
			geocode_status: "geocoded",
		};
	});
