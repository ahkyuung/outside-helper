import { describe, expect, it } from "vitest";
import { roomInputSchema } from "./schema";

const validInput = {
	name: "저녁 약속",
	headcount: 4,
	meetStart: "2026-08-01",
	meetEnd: "2026-08-03",
	dailyStartHour: 9,
	dailyEndHour: 24,
	slotMinutes: 60,
};

describe("roomInputSchema", () => {
	it("accepts a valid room input", () => {
		expect(roomInputSchema.safeParse(validInput).success).toBe(true);
	});

	it("accepts input with headcount omitted", () => {
		const { headcount, ...rest } = validInput;
		expect(roomInputSchema.safeParse(rest).success).toBe(true);
	});

	it("rejects an empty name", () => {
		expect(roomInputSchema.safeParse({ ...validInput, name: "" }).success).toBe(
			false,
		);
	});

	it("rejects a name longer than 60 chars", () => {
		expect(
			roomInputSchema.safeParse({ ...validInput, name: "가".repeat(61) })
				.success,
		).toBe(false);
	});

	it("rejects headcount outside 1..100", () => {
		expect(
			roomInputSchema.safeParse({ ...validInput, headcount: 0 }).success,
		).toBe(false);
		expect(
			roomInputSchema.safeParse({ ...validInput, headcount: 101 }).success,
		).toBe(false);
	});

	it("rejects meetEnd before meetStart", () => {
		const result = roomInputSchema.safeParse({
			...validInput,
			meetStart: "2026-08-05",
			meetEnd: "2026-08-01",
		});
		expect(result.success).toBe(false);
	});

	it("rejects a range spanning more than 31 days", () => {
		const result = roomInputSchema.safeParse({
			...validInput,
			meetStart: "2026-08-01",
			meetEnd: "2026-09-15", // 45 days
		});
		expect(result.success).toBe(false);
	});

	it("accepts a range spanning exactly 31 days", () => {
		const result = roomInputSchema.safeParse({
			...validInput,
			meetStart: "2026-08-01",
			meetEnd: "2026-08-31",
		});
		expect(result.success).toBe(true);
	});

	it("rejects dailyEndHour <= dailyStartHour", () => {
		expect(
			roomInputSchema.safeParse({
				...validInput,
				dailyStartHour: 12,
				dailyEndHour: 12,
			}).success,
		).toBe(false);
		expect(
			roomInputSchema.safeParse({
				...validInput,
				dailyStartHour: 12,
				dailyEndHour: 9,
			}).success,
		).toBe(false);
	});

	it("rejects a slotMinutes value outside {30, 60}", () => {
		expect(
			roomInputSchema.safeParse({ ...validInput, slotMinutes: 15 }).success,
		).toBe(false);
	});

	it("rejects a calendar-invalid date (Feb 30)", () => {
		expect(
			roomInputSchema.safeParse({ ...validInput, meetStart: "2026-02-30" })
				.success,
		).toBe(false);
	});

	it("rejects a slash-separated date", () => {
		expect(
			roomInputSchema.safeParse({ ...validInput, meetStart: "2026/08/01" })
				.success,
		).toBe(false);
	});

	it("rejects a full datetime string", () => {
		expect(
			roomInputSchema.safeParse({
				...validInput,
				meetStart: "2026-08-01T00:00:00Z",
			}).success,
		).toBe(false);
	});
});
