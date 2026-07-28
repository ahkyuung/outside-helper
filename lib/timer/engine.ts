// Timer engine — pure, `now` (epoch ms) injected. No Date.now() in here;
// the UI ticks and passes `now` in. getready-timer-design.md §5.

import type { Preset, RunState, TaskItem } from "./types";

/** Elapsed seconds for the current task, given the run and the current time. */
export const elapsedSec = (run: RunState, now: number): number =>
	run.elapsedBeforeSec +
	(run.startedAt != null ? (now - run.startedAt) / 1000 : 0);

/** Seconds left on the current task (negative once past zero). */
export const remainingSec = (
	task: TaskItem,
	run: RunState,
	now: number,
): number => task.durationSec - elapsedSec(run, now);

/** Seconds over the current task's duration (0 while not yet overtime). */
export const overSec = (task: TaskItem, run: RunState, now: number): number =>
	Math.max(0, -remainingSec(task, run, now));

/** A fresh, not-yet-started run for the given preset. */
export const startRun = (presetId: string): RunState => ({
	presetId,
	index: 0,
	startedAt: null,
	elapsedBeforeSec: 0,
	completedSec: 0,
	status: "idle",
});

/** Start (from idle) or resume (from paused) the current task. */
export const start = (run: RunState, now: number): RunState => ({
	...run,
	status: "running",
	startedAt: now,
});

/** Pause the current task, freezing the elapsed time accrued so far. */
export const pause = (run: RunState, now: number): RunState => ({
	...run,
	status: "paused",
	startedAt: null,
	elapsedBeforeSec: elapsedSec(run, now),
});

/**
 * Advance to the next task, resetting elapsed; done once past the last task.
 * `completedSec` accumulates the FINISHING task's real elapsed exactly once
 * here — computed from `run` (the pre-skip state) via `elapsedSec`, which
 * already accounts for any pause/resume the task went through, not just the
 * time since its last resume. Both branches add it: skipping past the last
 * task still needs the last task's own time folded in before `done`.
 */
export const skip = (run: RunState, preset: Preset, now: number): RunState => {
	const finished = elapsedSec(run, now);
	const next = run.index + 1;
	if (next >= preset.tasks.length) {
		return {
			...run,
			status: "done",
			startedAt: null,
			completedSec: run.completedSec + finished,
		};
	}
	return {
		...run,
		index: next,
		elapsedBeforeSec: 0,
		startedAt: run.status === "running" ? now : null,
		completedSec: run.completedSec + finished,
	};
};
