import { describe, expect, it } from "vitest";
import { generateSlots, slotColumns } from "./slots";

describe("generateSlots", () => {
	it("inclusive days × [start,end) hours", () => {
		const s = generateSlots("2026-08-01", "2026-08-02", 9, 11, 60);
		// 2 days × 2 hours (9,10) = 4
		expect(s).toHaveLength(4);
		expect(s[0]).toMatchObject({ date: "2026-08-01", hour: 9, minute: 0 });
		expect(s[1]).toMatchObject({ date: "2026-08-01", hour: 10 });
		expect(s[2]).toMatchObject({ date: "2026-08-02", hour: 9 });
	});
	it("30-min slots", () => {
		const s = generateSlots("2026-08-01", "2026-08-01", 9, 10, 30);
		expect(s.map((x) => x.minute)).toEqual([0, 30]);
	});
});
describe("slotColumns", () => {
	it("groups by date preserving order", () => {
		const cols = slotColumns(
			generateSlots("2026-08-01", "2026-08-02", 9, 10, 60),
		);
		expect(cols.map((c) => c.date)).toEqual(["2026-08-01", "2026-08-02"]);
		expect(cols[0].slots).toHaveLength(1);
	});
});
