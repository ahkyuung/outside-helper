import { describe, expect, it } from "vitest";
import { haversineM } from "./geo";

describe("haversineM", () => {
	it("computes known distance", () => {
		// 서울시청 → 강남역 ≈ 8.7km (±5%)
		const d = haversineM(
			{ lat: 37.5665, lng: 126.978 },
			{ lat: 37.4979, lng: 127.0276 },
		);
		expect(d).toBeGreaterThan(8200);
		expect(d).toBeLessThan(9200);
	});

	it("zero for same point", () => {
		expect(haversineM({ lat: 37.5, lng: 127 }, { lat: 37.5, lng: 127 })).toBe(
			0,
		);
	});
});
