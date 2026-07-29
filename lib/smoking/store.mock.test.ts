import { describe, expect, it } from "vitest";
import { createMockStore } from "./store.mock";
import type { Spot } from "./types";

/** Minimal-but-complete Spot fixture — only the fields tests care about vary. */
const makeSpot = (overrides: Partial<Spot> = {}): Spot => ({
	id: "SMK-11215-0001",
	name: "테스트 흡연구역",
	aka: null,
	category: "outdoor_designated",
	facility_form: null,
	host_facility_type: null,
	host_facility_type_code: null,
	region: {
		sido_code: "11",
		sido: "서울특별시",
		sigungu_code: "11215",
		sigungu: "광진구",
		region_key: "서울특별시_광진구",
		emd: null,
	},
	address: {
		road: null,
		jibun: null,
		display: "서울특별시 광진구 아무개로 1",
		precision: "road",
		postcode: null,
	},
	lat: null,
	lng: null,
	geocode_status: "pending",
	geocode_query: null,
	detail: null,
	area_sqm: null,
	unit_count: null,
	installed_at: null,
	operator: null,
	phone: null,
	image: null,
	source: {
		dataset: "테스트 데이터셋",
		provider: "테스트청",
		source_id: "test-001",
		reference_date: "2026-01-01",
	},
	flags: null,
	merged_from: null,
	...overrides,
});

// 서울시청 origin — the app's geolocation fallback (design-spec.md §2).
const ORIGIN = { lat: 37.5665, lng: 126.978 };

// Sigungu 1 (11215 광진구): outdoor spot A ~56m away, outdoor spot B ~557m
// away, indoor spot C ~11m away (closest of all, but off by default).
const spotA = makeSpot({
	id: "SMK-11215-0001",
	name: "강남역 8번출구 흡연구역",
	category: "outdoor_designated",
	lat: 37.567,
	lng: 126.978,
	geocode_status: "source",
	address: { ...makeSpot().address, display: "서울특별시 광진구 아무개로 1" },
});
const spotB = makeSpot({
	id: "SMK-11215-0002",
	name: "강남 스타벅스 옆 흡연부스",
	category: "outdoor_booth",
	lat: 37.5715,
	lng: 126.978,
	geocode_status: "source",
	address: { ...makeSpot().address, display: "서울특별시 광진구 아무개로 2" },
});
const spotC = makeSpot({
	id: "SMK-11215-0003",
	name: "지타워 PC방 흡연실",
	category: "indoor_smoking_room",
	lat: 37.5666,
	lng: 126.978,
	geocode_status: "source",
	address: { ...makeSpot().address, display: "서울특별시 광진구 아무개로 3" },
});

// Sigungu 2 (11140 중구): outdoor spot D far away (~11km, outside radius),
// unspecified spot E with a failed geocode (no coords at all).
const spotD = makeSpot({
	id: "SMK-11140-0001",
	name: "구청 앞 흡연구역",
	category: "outdoor_designated",
	lat: 37.6665,
	lng: 126.978,
	geocode_status: "source",
	region: {
		sido_code: "11",
		sido: "서울특별시",
		sigungu_code: "11140",
		sigungu: "중구",
		region_key: "서울특별시_중구",
		emd: null,
	},
	address: { ...makeSpot().address, display: "서울특별시 중구 다른로 10" },
});
const spotE = makeSpot({
	id: "SMK-11140-0002",
	name: "설명형 주소 흡연구역",
	category: "unspecified",
	lat: null,
	lng: null,
	geocode_status: "failed",
	region: {
		sido_code: "11",
		sido: "서울특별시",
		sigungu_code: "11140",
		sigungu: "중구",
		region_key: "서울특별시_중구",
		emd: null,
	},
	address: { ...makeSpot().address, display: "서울특별시 중구 어딘가 부근" },
});

// Deliberately scrambled order — the store must sort, not just pass through.
const RAW_SPOTS = [spotB, spotD, spotA, spotE, spotC];

describe("createMockStore.nearby", () => {
	it("returns only within-radius spots, sorted by distance ascending, with default categories (indoor off)", async () => {
		const store = createMockStore(RAW_SPOTS);
		const results = await store.nearby(ORIGIN.lat, ORIGIN.lng, 1000);
		expect(results.map((spot) => spot.id)).toEqual([spotA.id, spotB.id]);
		expect(results[0].distanceM).toBeLessThan(results[1].distanceM);
	});

	it("includes indoor spots when explicitly requested via categories", async () => {
		const store = createMockStore(RAW_SPOTS);
		const results = await store.nearby(ORIGIN.lat, ORIGIN.lng, 1000, [
			"outdoor_designated",
			"outdoor_booth",
			"indoor_smoking_room",
		]);
		expect(results.map((spot) => spot.id)).toEqual([
			spotC.id,
			spotA.id,
			spotB.id,
		]);
	});

	it("is category-filtered", async () => {
		const store = createMockStore(RAW_SPOTS);
		const results = await store.nearby(ORIGIN.lat, ORIGIN.lng, 1000, [
			"outdoor_booth",
		]);
		expect(results.map((spot) => spot.id)).toEqual([spotB.id]);
	});

	it("excludes spots with no coordinates, even if their category is in range", async () => {
		const store = createMockStore(RAW_SPOTS);
		const results = await store.nearby(ORIGIN.lat, ORIGIN.lng, 50_000, [
			"outdoor_designated",
			"outdoor_booth",
			"indoor_smoking_room",
			"unspecified",
		]);
		expect(results.map((spot) => spot.id)).not.toContain(spotE.id);
	});

	it("respects the radius", async () => {
		const store = createMockStore(RAW_SPOTS);
		const results = await store.nearby(ORIGIN.lat, ORIGIN.lng, 100);
		expect(results.map((spot) => spot.id)).toEqual([spotA.id]);
	});
});

describe("createMockStore.inBounds", () => {
	// A tight box around sigungu 1's spots (A/B/C) that excludes D (~11km
	// north) — E has no coordinates so it's excluded regardless of bounds.
	const BOUNDS = {
		minLat: 37.56,
		maxLat: 37.575,
		minLng: 126.97,
		maxLng: 126.985,
	};

	it("returns only spots within bounds, excluding out-of-bounds and coordless, with default categories (indoor off)", async () => {
		const store = createMockStore(RAW_SPOTS);
		const results = await store.inBounds(BOUNDS);
		// outdoor_booth (B) sorts before outdoor_designated (A) — same order rule
		// as the "includes indoor" case below.
		expect(results.map((spot) => spot.id)).toEqual([spotB.id, spotA.id]);
	});

	it("includes indoor spots when requested, sorted by category then name (kit smoking_areas_in_bounds order)", async () => {
		const store = createMockStore(RAW_SPOTS);
		const results = await store.inBounds(BOUNDS, [
			"outdoor_designated",
			"outdoor_booth",
			"indoor_smoking_room",
		]);
		// indoor_smoking_room < outdoor_booth < outdoor_designated (string order).
		expect(results.map((spot) => spot.id)).toEqual([
			spotC.id,
			spotB.id,
			spotA.id,
		]);
	});

	it("sorts by name within the same category", async () => {
		const spotZulu = makeSpot({
			id: "SMK-11215-0010",
			name: "Zulu 흡연구역",
			category: "outdoor_designated",
			lat: 37.566,
			lng: 126.976,
			geocode_status: "source",
		});
		const spotAlpha = makeSpot({
			id: "SMK-11215-0011",
			name: "Alpha 흡연구역",
			category: "outdoor_designated",
			lat: 37.565,
			lng: 126.975,
			geocode_status: "source",
		});
		const store = createMockStore([spotZulu, spotAlpha]);
		const results = await store.inBounds(BOUNDS, ["outdoor_designated"]);
		expect(results.map((spot) => spot.id)).toEqual([spotAlpha.id, spotZulu.id]);
	});

	it("excludes spots outside the bounds rectangle", async () => {
		const store = createMockStore(RAW_SPOTS);
		const results = await store.inBounds(BOUNDS, [
			"outdoor_designated",
			"outdoor_booth",
			"indoor_smoking_room",
			"unspecified",
		]);
		expect(results.map((spot) => spot.id)).not.toContain(spotD.id);
	});
});

describe("createMockStore.search", () => {
	it("matches by name, case-insensitively", async () => {
		const store = createMockStore(RAW_SPOTS);
		const results = await store.search("pc");
		expect(results.map((spot) => spot.id)).toEqual([spotC.id]);
	});

	it("matches by address_display", async () => {
		const store = createMockStore(RAW_SPOTS);
		const results = await store.search("다른로");
		expect(results.map((spot) => spot.id)).toEqual([spotD.id]);
	});

	it("caps results at 20", async () => {
		const manySpots = Array.from({ length: 25 }, (_, i) =>
			makeSpot({
				id: `SMK-11215-${String(i).padStart(4, "0")}`,
				name: `카페 흡연존 ${i}`,
				lat: 37.5665 + i * 0.0001,
				lng: 126.978,
				geocode_status: "source",
			}),
		);
		const store = createMockStore(manySpots);
		expect(await store.search("카페")).toHaveLength(20);
	});
});

describe("createMockStore.byRegion", () => {
	it("lists both sigungu with correct outdoor/indoor counts", async () => {
		const store = createMockStore(RAW_SPOTS);
		const regions = await store.byRegion();
		expect(regions).toHaveLength(2);

		const gwangjin = regions.find((r) => r.sigunguCode === "11215");
		expect(gwangjin).toMatchObject({
			sigungu: "광진구",
			total: 3,
			outdoor: 2,
			indoor: 1,
		});

		const junggu = regions.find((r) => r.sigunguCode === "11140");
		expect(junggu).toMatchObject({
			sigungu: "중구",
			total: 2,
			outdoor: 1,
			indoor: 0,
		});
	});
});
