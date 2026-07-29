import { expect, it } from "vitest";
import { geocode, nearestStation } from "./kakao";

// Rough Seoul metro-area bounding box.
const SEOUL_BBOX = { minLat: 37.4, maxLat: 37.7, minLng: 126.7, maxLng: 127.2 };

it("mock geocode returns finite coords inside the Seoul bbox", async () => {
	const point = await geocode("서울시 성동구");

	expect(point).not.toBeNull();
	expect(Number.isFinite(point?.lat)).toBe(true);
	expect(Number.isFinite(point?.lng)).toBe(true);
	expect(point?.lat).toBeGreaterThanOrEqual(SEOUL_BBOX.minLat);
	expect(point?.lat).toBeLessThanOrEqual(SEOUL_BBOX.maxLat);
	expect(point?.lng).toBeGreaterThanOrEqual(SEOUL_BBOX.minLng);
	expect(point?.lng).toBeLessThanOrEqual(SEOUL_BBOX.maxLng);
});

it("mock nearestStation returns a name from the fixed station list", async () => {
	const result = await nearestStation(37.55, 127.04);

	expect(result).not.toBeNull();
	expect(typeof result?.name).toBe("string");
	expect(result?.name.length).toBeGreaterThan(0);
});
