import type { Slot } from "./types";

const pad2 = (n: number) => n.toString().padStart(2, "0");

// Anchor at UTC noon so date-only arithmetic never drifts across a DST/offset
// boundary; only the calendar date (Y/M/D) is ever read back out.
const parseDateAtUtcNoon = (dateStr: string): Date => {
	const [year, month, day] = dateStr.split("-").map(Number);
	return new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
};

const formatDate = (d: Date): string => {
	const year = d.getUTCFullYear();
	const month = pad2(d.getUTCMonth() + 1);
	const day = pad2(d.getUTCDate());
	return `${year}-${month}-${day}`;
};

/**
 * Generates one Slot per (date, time-of-day) cell inside the 만남주 range.
 * Days are inclusive of both `meetStart` and `meetEnd`; hours run
 * `[dailyStartHour, dailyEndHour)` stepped by `slotMinutes`.
 */
export const generateSlots = (
	meetStart: string,
	meetEnd: string,
	dailyStartHour: number,
	dailyEndHour: number,
	slotMinutes: number,
): Slot[] => {
	const slots: Slot[] = [];
	const end = parseDateAtUtcNoon(meetEnd);

	for (
		const day = parseDateAtUtcNoon(meetStart);
		day.getTime() <= end.getTime();
		day.setUTCDate(day.getUTCDate() + 1)
	) {
		const date = formatDate(day);
		for (
			let minutesFromMidnight = dailyStartHour * 60;
			minutesFromMidnight < dailyEndHour * 60;
			minutesFromMidnight += slotMinutes
		) {
			const hour = Math.floor(minutesFromMidnight / 60);
			const minute = minutesFromMidnight % 60;
			slots.push({
				date,
				hour,
				minute,
				iso: `${date}T${pad2(hour)}:${pad2(minute)}:00`,
			});
		}
	}

	return slots;
};

/** Groups a flat slot list into per-date columns, preserving first-seen order. */
export const slotColumns = (
	slots: Slot[],
): { date: string; slots: Slot[] }[] => {
	const columns: { date: string; slots: Slot[] }[] = [];
	const columnIndexByDate = new Map<string, number>();

	for (const slot of slots) {
		const existingIndex = columnIndexByDate.get(slot.date);
		if (existingIndex === undefined) {
			columnIndexByDate.set(slot.date, columns.length);
			columns.push({ date: slot.date, slots: [slot] });
		} else {
			columns[existingIndex].slots.push(slot);
		}
	}

	return columns;
};
