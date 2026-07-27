import type { Availability } from "./types";

type OverlapLevel = 0 | 1 | 2 | 3 | 4;

export interface AggregateResult {
	countBySlot: Record<string, number>;
	peak: { iso: string; count: number } | null;
	/** 0 none, 1–3 quantized partial overlap, 4 = every participant (peak). */
	level: (iso: string) => OverlapLevel;
}

/**
 * Quantizes a raw overlap count into the 0–4 display bucket (meet-scheduler-
 * guidelines.md §1). Exported so callers holding only the plain-JSON shape
 * of an aggregate (e.g. the `getAggregate` server action's
 * `{ countBySlot, participantCount }`, which can't carry `AggregateResult`'s
 * `level` closure across the client/server boundary) can still bucket a
 * count without re-deriving this formula.
 */
export const quantizeLevel = (
	count: number,
	participantCount: number,
): OverlapLevel => {
	if (count === 0) {
		return 0;
	}
	if (count === participantCount) {
		return 4;
	}
	return Math.min(
		3,
		Math.max(1, Math.round((count / participantCount) * 3)),
	) as OverlapLevel;
};

/** Counts how many participants marked each slot available, and finds the peak (most-overlapping) slot. */
export const aggregate = (
	availabilities: Availability[],
	participantCount: number,
): AggregateResult => {
	const countBySlot: Record<string, number> = {};

	for (const { slotStart } of availabilities) {
		countBySlot[slotStart] = (countBySlot[slotStart] ?? 0) + 1;
	}

	let peak: { iso: string; count: number } | null = null;
	for (const [iso, count] of Object.entries(countBySlot)) {
		if (!peak || count > peak.count) {
			peak = { iso, count };
		}
	}

	const level = (iso: string): OverlapLevel =>
		quantizeLevel(countBySlot[iso] ?? 0, participantCount);

	return { countBySlot, peak, level };
};
