import { expect, it } from "vitest";
import {
	elapsedSec,
	overSec,
	pause,
	remainingSec,
	skip,
	start,
	startRun,
} from "./engine";
import type { Preset } from "./types";

const P: Preset = {
	id: "p",
	name: "준비",
	createdAt: "",
	tasks: [
		{ id: "t1", name: "샤워", durationSec: 1200 },
		{ id: "t2", name: "화장", durationSec: 1800 },
	],
};

it("idle → start accrues elapsed from now", () => {
	const r0 = startRun("p");
	expect(r0.status).toBe("idle");
	const r1 = start(r0, 1_000_000);
	expect(r1.status).toBe("running");
	expect(elapsedSec(r1, 1_000_000 + 30_000)).toBe(30);
	expect(remainingSec(P.tasks[0], r1, 1_000_000 + 30_000)).toBe(1170);
});

it("pause freezes elapsed, resume continues", () => {
	const r = start(startRun("p"), 0);
	const paused = pause(r, 10_000); // 10s in
	expect(paused.status).toBe("paused");
	expect(elapsedSec(paused, 999_999)).toBe(10); // frozen regardless of now
	const resumed = start(paused, 100_000);
	expect(elapsedSec(resumed, 100_000 + 5_000)).toBe(15); // 10 + 5
});

it("overtime after zero", () => {
	const r = start(startRun("p"), 0);
	expect(overSec(P.tasks[0], r, 1_260_000)).toBe(60); // 1200s task, 1260s elapsed → +60
});

it("skip advances index and resets elapsed; last → done", () => {
	const r = start(startRun("p"), 0);
	const s1 = skip(r, P, 50_000);
	expect(s1.index).toBe(1);
	expect(s1.status).toBe("running");
	expect(elapsedSec(s1, 50_000)).toBe(0);
	const s2 = skip(s1, P, 60_000);
	expect(s2.status).toBe("done");
});

it("skip accumulates completedSec with each finished task's elapsed", () => {
	const r = start(startRun("p"), 0);
	const s1 = skip(r, P, 50_000); // task 1 ran 50s uninterrupted
	expect(s1.completedSec).toBe(50);
	const s2 = skip(s1, P, 50_000 + 60_000); // task 2 ran 60s uninterrupted
	expect(s2.status).toBe("done");
	expect(s2.completedSec).toBe(110); // 50 + 60, not just the last task's 60
});

it("skip after a mid-task pause/resume uses real elapsed, not a stale baseline", () => {
	// task 1: runs 70s straight, then skipped.
	const r = start(startRun("p"), 0);
	const s1 = skip(r, P, 70_000);
	expect(s1.completedSec).toBe(70);

	// task 2: runs 30s, paused, resumed, runs another 40s (70s real total),
	// then skipped. Regression case for the double-count bug — completedSec
	// must reflect the task's true elapsed (70), not `elapsedBeforeSec` (the
	// 30s pause-time baseline) plus something added on top of it elsewhere.
	// `s1` is already running (startedAt: 70_000) from the skip above.
	const paused = pause(s1, 70_000 + 30_000);
	expect(paused.elapsedBeforeSec).toBe(30);
	const resumed = start(paused, 70_000 + 40_000);
	const s2 = skip(resumed, P, 70_000 + 40_000 + 40_000);
	expect(s2.status).toBe("done");
	expect(s2.completedSec).toBe(70 + 70); // task1 (70) + task2's real 70, not 70+30
});
