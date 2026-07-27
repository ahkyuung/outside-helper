import { expect, it } from "vitest";
import { aggregate, quantizeLevel } from "./aggregate";

const av = (participantId: string, iso: string) => ({
	participantId,
	roomId: "r",
	slotStart: iso,
});

it("counts overlaps and finds peak", () => {
	const a = aggregate([av("p1", "S1"), av("p2", "S1"), av("p1", "S2")]);
	expect(a.countBySlot.S1).toBe(2);
	expect(a.countBySlot.S2).toBe(1);
	expect(a.peak).toEqual({ iso: "S1", count: 2 });
});

it("quantizes a raw count against participantCount into the 0-4 display bucket", () => {
	expect(quantizeLevel(2, 2)).toBe(4); // all participants
	expect(quantizeLevel(1, 2)).toBe(2); // partial (1 of 2 → mid bucket, non-zero, non-peak)
	expect(quantizeLevel(0, 2)).toBe(0);
});
