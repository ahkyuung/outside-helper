// Timer domain types — timer-guidelines.md §7, getready-timer-design.md §4.

export interface TaskItem {
	id: string;
	name: string;
	durationSec: number; // minimum 60 (1분)
}

export interface Preset {
	id: string;
	name: string;
	tasks: TaskItem[];
	createdAt: string;
}

export interface RunState {
	presetId: string;
	index: number; // current task
	startedAt: number | null; // epoch ms the current task started; null = paused
	elapsedBeforeSec: number; // accumulated elapsed while paused
	completedSec: number; // sum of every FINISHED task's real elapsed (set by engine.ts `skip`)
	status: "idle" | "running" | "paused" | "done";
}
