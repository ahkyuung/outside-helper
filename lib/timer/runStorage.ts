// Persisted run session — getready-timer-design.md §4: a single in-progress
// RunState survives a reload. Saved on every RunState change, cleared once
// the run finishes or the user closes the screen. localStorage key
// `getready.run`. Mirrors store.local.ts's shape-check-and-drop approach for
// corrupt/hand-edited storage rather than throwing.

import type { RunState } from "./types";

const STORAGE_KEY = "getready.run";

const RUN_STATUSES: RunState["status"][] = [
	"idle",
	"running",
	"paused",
	"done",
];

const isRunState = (value: unknown): value is RunState =>
	typeof value === "object" &&
	value !== null &&
	typeof (value as RunState).presetId === "string" &&
	typeof (value as RunState).index === "number" &&
	((value as RunState).startedAt === null ||
		typeof (value as RunState).startedAt === "number") &&
	typeof (value as RunState).elapsedBeforeSec === "number" &&
	typeof (value as RunState).completedSec === "number" &&
	RUN_STATUSES.includes((value as RunState).status);

export const saveRun = (run: RunState): void => {
	localStorage.setItem(STORAGE_KEY, JSON.stringify(run));
};

/** The saved run, or `null` if there isn't one or it doesn't shape-check. */
export const loadRun = (): RunState | null => {
	const raw = localStorage.getItem(STORAGE_KEY);
	if (!raw) {
		return null;
	}
	try {
		const parsed: unknown = JSON.parse(raw);
		return isRunState(parsed) ? parsed : null;
	} catch {
		return null;
	}
};

export const clearRun = (): void => {
	localStorage.removeItem(STORAGE_KEY);
};
