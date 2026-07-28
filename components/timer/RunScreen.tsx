"use client";

import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { fireStepAlert, unlockAudio } from "@/lib/timer/alert";
import { totalPlanSec } from "@/lib/timer/duration";
import { pause, remainingSec, skip, start, startRun } from "@/lib/timer/engine";
import { clearRun, loadRun, saveRun } from "@/lib/timer/runStorage";
import type { Preset, RunState } from "@/lib/timer/types";
import { ControlBar } from "./ControlBar";
import { DoneSummary } from "./DoneSummary";
import { NextUp } from "./NextUp";
import { StepProgress } from "./StepProgress";
import { TimerDisplay } from "./TimerDisplay";

const TICK_MS = 250;
const FLASH_MS = 400;

interface RunScreenProps {
	preset: Preset;
}

/** A saved run only restores if it belongs to this preset and its index
 * still exists — a preset edited (fewer steps) after a run was saved
 * shouldn't resurrect a now out-of-range task. */
const initialRun = (preset: Preset): RunState => {
	const saved = loadRun();
	return saved &&
		saved.presetId === preset.id &&
		saved.index < preset.tasks.length
		? saved
		: startRun(preset.id);
};

/**
 * 실행 화면 — timer-guidelines.md §4.3. Timestamp-based per the plan: a
 * 250ms tick only ever advances a `now` timestamp, and every displayed value
 * (`remainingSec`/`elapsedSec`) is recomputed from it through the pure engine
 * on each render. The finished-tasks total (`run.completedSec`) lives in
 * `RunState` itself, set by `engine.ts`'s `skip` — nothing is shadow-tracked
 * in component state, so a throttled/backgrounded tab or a reload stays
 * accurate, and `DoneSummary`'s total can't drift from what actually ran.
 */
export const RunScreen = ({ preset }: RunScreenProps) => {
	const router = useRouter();
	const [run, setRun] = useState<RunState>(() => initialRun(preset));
	const [now, setNow] = useState(() => Date.now());
	const [isFlashing, setIsFlashing] = useState(false);
	// Previous tick's remaining seconds, to detect the running→overtime
	// crossing as an edge (fire once) rather than on every tick it's true.
	const prevRemainingRef = useRef<number | null>(null);
	// The pending "turn the flash back off" timeout, so it can be cancelled
	// if the tick effect tears down (task change/pause/unmount) before it fires.
	const flashTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	useEffect(() => {
		saveRun(run);
		if (run.status === "done") {
			clearRun();
		}
	}, [run]);

	useEffect(() => {
		if (run.status !== "running") {
			return;
		}
		const task = preset.tasks[run.index];
		const interval = setInterval(() => {
			const nowMs = Date.now();
			const remaining = remainingSec(task, run, nowMs);
			if (
				prevRemainingRef.current !== null &&
				prevRemainingRef.current > 0 &&
				remaining <= 0
			) {
				fireStepAlert();
				setIsFlashing(true);
				flashTimeoutRef.current = setTimeout(
					() => setIsFlashing(false),
					FLASH_MS,
				);
			}
			prevRemainingRef.current = remaining;
			setNow(nowMs);
		}, TICK_MS);
		return () => {
			clearInterval(interval);
			if (flashTimeoutRef.current !== null) {
				clearTimeout(flashTimeoutRef.current);
				flashTimeoutRef.current = null;
			}
		};
	}, [run, preset]);

	const currentTask = preset.tasks[run.index];
	const isLastTask = run.index === preset.tasks.length - 1;

	const handleStart = () => {
		unlockAudio();
		setRun(start(run, Date.now()));
	};

	const handlePause = () => {
		if (flashTimeoutRef.current !== null) {
			clearTimeout(flashTimeoutRef.current);
			flashTimeoutRef.current = null;
		}
		setIsFlashing(false);
		setRun(pause(run, Date.now()));
	};

	const handleSkip = () => {
		prevRemainingRef.current = null;
		if (flashTimeoutRef.current !== null) {
			clearTimeout(flashTimeoutRef.current);
			flashTimeoutRef.current = null;
		}
		setIsFlashing(false);
		setRun(skip(run, preset, Date.now()));
	};

	const handleClose = () => {
		clearRun();
		router.push("/timer");
	};

	if (run.status === "done") {
		return (
			<DoneSummary
				expectedSec={totalPlanSec(preset.tasks)}
				actualSec={run.completedSec}
			/>
		);
	}

	return (
		<main className="relative min-h-screen pb-32 pt-14">
			{isFlashing ? (
				<div
					aria-hidden
					data-testid="flash-overlay"
					className="pointer-events-none fixed inset-0 z-50 bg-red/25"
				/>
			) : null}
			<button
				type="button"
				aria-label="닫기"
				onClick={handleClose}
				className="fixed left-5 top-5 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-label-primary shadow-sm active:opacity-60"
			>
				<X size={20} strokeWidth={1.8} />
			</button>

			<p className="px-5 text-center text-[13px] font-semibold text-label-secondary">
				{preset.name}
			</p>

			<div className="mt-6">
				<StepProgress tasks={preset.tasks} current={run.index} />
			</div>

			<div className="flex flex-col items-center justify-center gap-6 px-5 py-16">
				<TimerDisplay
					taskName={currentTask.name}
					remainingSec={remainingSec(currentTask, run, now)}
					durationSec={currentTask.durationSec}
				/>
				<NextUp
					nextTask={isLastTask ? undefined : preset.tasks[run.index + 1]}
				/>
			</div>

			<ControlBar
				status={run.status}
				isLastTask={isLastTask}
				onStart={handleStart}
				onPause={handlePause}
				onSkip={handleSkip}
			/>
		</main>
	);
};
