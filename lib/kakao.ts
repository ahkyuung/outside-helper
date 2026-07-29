import "server-only";

interface GeoPoint {
	lat: number;
	lng: number;
}

interface StationResult {
	name: string;
	distanceM: number;
}

// Rough Seoul metro-area bounding box, used only to keep the mock geocoder's
// output plausible-looking.
const SEOUL_BBOX = {
	minLat: 37.45,
	maxLat: 37.65,
	minLng: 126.85,
	maxLng: 127.15,
};

// ~12 major Seoul subway stations (approximate coordinates), used only for
// the mock nearest-station lookup.
const SEOUL_STATIONS: (GeoPoint & { name: string })[] = [
	{ name: "강남역", lat: 37.4979, lng: 127.0276 },
	{ name: "홍대입구역", lat: 37.5572, lng: 126.9254 },
	{ name: "성수역", lat: 37.5447, lng: 127.0559 },
	{ name: "잠실역", lat: 37.5133, lng: 127.1 },
	{ name: "여의도역", lat: 37.5219, lng: 126.9245 },
	{ name: "종로3가역", lat: 37.5703, lng: 126.991 },
	{ name: "신촌역", lat: 37.5559, lng: 126.9368 },
	{ name: "이태원역", lat: 37.5344, lng: 126.9946 },
	{ name: "건대입구역", lat: 37.5403, lng: 127.0698 },
	{ name: "사당역", lat: 37.4766, lng: 126.9816 },
	{ name: "왕십리역", lat: 37.5613, lng: 127.0374 },
	{ name: "서울역", lat: 37.5547, lng: 126.9707 },
];

// Simple deterministic string hash (djb2-like) — good enough to scatter mock
// coordinates across the bbox, not a cryptographic hash.
const hashString = (input: string): number => {
	let hash = 5381;
	for (let i = 0; i < input.length; i++) {
		hash = ((hash << 5) + hash + input.charCodeAt(i)) >>> 0;
	}
	return hash;
};

const mockGeocode = (address: string): GeoPoint => {
	const hash = hashString(address);
	const latFraction = (hash % 1000) / 1000;
	const lngFraction = (Math.floor(hash / 1000) % 1000) / 1000;
	return {
		lat:
			SEOUL_BBOX.minLat + latFraction * (SEOUL_BBOX.maxLat - SEOUL_BBOX.minLat),
		lng:
			SEOUL_BBOX.minLng + lngFraction * (SEOUL_BBOX.maxLng - SEOUL_BBOX.minLng),
	};
};

const EARTH_RADIUS_M = 6_371_000;

const haversineDistanceM = (a: GeoPoint, b: GeoPoint): number => {
	const toRad = (deg: number) => (deg * Math.PI) / 180;
	const dLat = toRad(b.lat - a.lat);
	const dLng = toRad(b.lng - a.lng);
	const h =
		Math.sin(dLat / 2) ** 2 +
		Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
	return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
};

const mockNearestStation = (lat: number, lng: number): StationResult => {
	const here = { lat, lng };
	const [first, ...rest] = SEOUL_STATIONS;
	let nearest = first;
	let nearestDistanceM = haversineDistanceM(here, first);

	for (const station of rest) {
		const distanceM = haversineDistanceM(here, station);
		if (distanceM < nearestDistanceM) {
			nearest = station;
			nearestDistanceM = distanceM;
		}
	}

	return { name: nearest.name, distanceM: Math.round(nearestDistanceM) };
};

const KAKAO_ADDRESS_SEARCH_URL =
	"https://dapi.kakao.com/v2/local/search/address.json";
const KAKAO_KEYWORD_SEARCH_URL =
	"https://dapi.kakao.com/v2/local/search/keyword.json";
const KAKAO_CATEGORY_SEARCH_URL =
	"https://dapi.kakao.com/v2/local/search/category.json";
const SUBWAY_STATION_CATEGORY_CODE = "SW8";

// Runs one Kakao Local search endpoint (address.json / keyword.json — both
// return documents with x=lng, y=lat) and returns the first hit's coords.
// KAKAO_REST_API_KEY is server-only; never expose it to the client.
const firstKakaoPoint = async (
	baseUrl: string,
	query: string,
): Promise<GeoPoint | null> => {
	const url = new URL(baseUrl);
	url.searchParams.set("query", query);
	const res = await fetch(url, {
		headers: { Authorization: `KakaoAK ${process.env.KAKAO_REST_API_KEY}` },
	});
	if (!res.ok) {
		return null;
	}
	const data = await res.json();
	const first = data.documents?.[0];
	return first ? { lat: Number(first.y), lng: Number(first.x) } : null;
};

// Address match first (precise for real road/jibun addresses); fall back to
// keyword/place search so landmarks and place names ("강남역", "스타벅스 …",
// "용산구청") resolve too.
const geocodeViaKakao = async (address: string): Promise<GeoPoint | null> =>
	(await firstKakaoPoint(KAKAO_ADDRESS_SEARCH_URL, address)) ??
	(await firstKakaoPoint(KAKAO_KEYWORD_SEARCH_URL, address));

// TODO: real Kakao REST wiring (user, tomorrow) — verify response shape
// against the live Kakao Local API once KAKAO_REST_API_KEY is set.
const nearestStationViaKakao = async (
	lat: number,
	lng: number,
): Promise<StationResult | null> => {
	const url = new URL(KAKAO_CATEGORY_SEARCH_URL);
	url.searchParams.set("category_group_code", SUBWAY_STATION_CATEGORY_CODE);
	url.searchParams.set("x", String(lng));
	url.searchParams.set("y", String(lat));
	url.searchParams.set("sort", "distance");
	const res = await fetch(url, {
		headers: { Authorization: `KakaoAK ${process.env.KAKAO_REST_API_KEY}` },
	});
	if (!res.ok) {
		return null;
	}
	const data = await res.json();
	const first = data.documents?.[0];
	if (!first) {
		return null;
	}
	return { name: first.place_name, distanceM: Number(first.distance) };
};

/**
 * Geocodes a Korean address. Uses the real Kakao Local REST API when
 * KAKAO_REST_API_KEY is set server-side; otherwise falls back to a
 * deterministic mock (hash → coords inside the Seoul bbox) so the app
 * builds/tests/runs with no external connection.
 */
export const geocode = async (address: string): Promise<GeoPoint | null> => {
	if (!address.trim()) {
		return null;
	}
	if (process.env.KAKAO_REST_API_KEY) {
		return geocodeViaKakao(address);
	}
	return mockGeocode(address);
};

/**
 * Finds the nearest subway station (Kakao category SW8) to a point. Same
 * real/mock split as geocode().
 */
export const nearestStation = async (
	lat: number,
	lng: number,
): Promise<StationResult | null> => {
	if (process.env.KAKAO_REST_API_KEY) {
		return nearestStationViaKakao(lat, lng);
	}
	return mockNearestStation(lat, lng);
};
