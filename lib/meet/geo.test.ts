import { expect, it } from "vitest";
import { centroid } from "./geo";

it("mean of points", () => {
	expect(
		centroid([
			{ lat: 0, lng: 0 },
			{ lat: 2, lng: 4 },
		]),
	).toEqual({ lat: 1, lng: 2 });
});

it("null when empty", () => {
	expect(centroid([])).toBeNull();
});
