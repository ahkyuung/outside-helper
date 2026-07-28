import { expect, it } from "vitest";
import { formatClock, formatPlan, totalPlanSec } from "./duration";

it("totals task durations", () => {
	expect(
		totalPlanSec([
			{ id: "a", name: "x", durationSec: 1200 },
			{ id: "b", name: "y", durationSec: 1800 },
		]),
	).toBe(3000);
});

it("formats plan durations", () => {
	expect(formatPlan(3000)).toBe("50분");
	expect(formatPlan(3900)).toBe("1시간 5분");
	expect(formatPlan(45)).toBe("45초");
});

it("formats clock with overtime sign", () => {
	expect(formatClock(65)).toBe("01:05");
	expect(formatClock(0)).toBe("00:00");
	expect(formatClock(-72)).toBe("+01:12");
});
