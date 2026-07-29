import { describe, expect, it } from "vitest";
import { applyMockGeocode, mockGeocode } from "./geocode";
import type { Spot } from "./types";

const SEOUL_BBOX = {
	minLat: 37.42,
	maxLat: 37.7,
	minLng: 126.8,
	maxLng: 127.18,
};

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
		road: "서울특별시 광진구 워커힐로 177",
		jibun: null,
		display: "서울특별시 광진구 워커힐로 177",
		precision: "road",
		postcode: null,
	},
	lat: null,
	lng: null,
	geocode_status: "pending",
	geocode_query: "서울특별시 광진구 워커힐로 177",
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

describe("mockGeocode", () => {
	it("is deterministic for the same id", () => {
		const spot = makeSpot({ id: "SMK-11215-0001" });
		expect(mockGeocode(spot)).toEqual(mockGeocode(spot));
	});

	it("gives different ids different coords", () => {
		const a = mockGeocode(makeSpot({ id: "SMK-11215-0001" }));
		const b = mockGeocode(makeSpot({ id: "SMK-11215-0002" }));
		expect(a).not.toEqual(b);
	});

	it("stays within the Seoul-metro bounding box", () => {
		const ids = ["SMK-11140-0001", "SMK-26140-0042", "SMK-47850-0007"];
		for (const id of ids) {
			const coords = mockGeocode(makeSpot({ id }));
			expect(coords).not.toBeNull();
			expect(coords?.lat).toBeGreaterThanOrEqual(SEOUL_BBOX.minLat);
			expect(coords?.lat).toBeLessThanOrEqual(SEOUL_BBOX.maxLat);
			expect(coords?.lng).toBeGreaterThanOrEqual(SEOUL_BBOX.minLng);
			expect(coords?.lng).toBeLessThanOrEqual(SEOUL_BBOX.maxLng);
		}
	});

	it("returns null for geocode_status 'failed'", () => {
		const spot = makeSpot({ geocode_status: "failed" });
		expect(mockGeocode(spot)).toBeNull();
	});
});

describe("applyMockGeocode", () => {
	it("fills lat/lng and sets geocode_status to 'geocoded' for a pending spot", () => {
		const spot = makeSpot({ geocode_status: "pending", lat: null, lng: null });
		const [result] = applyMockGeocode([spot]);
		expect(result.geocode_status).toBe("geocoded");
		expect(result.lat).not.toBeNull();
		expect(result.lng).not.toBeNull();
	});

	it("leaves an already-sourced spot's real coords untouched", () => {
		const spot = makeSpot({
			geocode_status: "source",
			lat: 35.1,
			lng: 129.05,
		});
		const [result] = applyMockGeocode([spot]);
		expect(result.geocode_status).toBe("source");
		expect(result.lat).toBe(35.1);
		expect(result.lng).toBe(129.05);
	});

	it("drops coords for a failed spot", () => {
		const spot = makeSpot({ geocode_status: "failed", lat: null, lng: null });
		const [result] = applyMockGeocode([spot]);
		expect(result.geocode_status).toBe("failed");
		expect(result.lat).toBeNull();
		expect(result.lng).toBeNull();
	});
});
