import type { TaskItem } from "./types";

/** Sum of every task's durationSec — the preset's planned total. */
export const totalPlanSec = (tasks: TaskItem[]): number =>
	tasks.reduce((sum, task) => sum + task.durationSec, 0);

/** Human-readable plan duration: "1시간 5분", "20분", "45초". */
export const formatPlan = (sec: number): string => {
	if (sec < 60) {
		return `${sec}초`;
	}
	const totalMinutes = Math.floor(sec / 60);
	const hours = Math.floor(totalMinutes / 60);
	const minutes = totalMinutes % 60;
	if (hours > 0) {
		return minutes > 0 ? `${hours}시간 ${minutes}분` : `${hours}시간`;
	}
	return `${minutes}분`;
};

const pad = (n: number): string => n.toString().padStart(2, "0");

/** Clock display for the run screen: "MM:SS", or "+MM:SS" once past zero. */
export const formatClock = (remainingSec: number): string => {
	const abs = Math.floor(Math.abs(remainingSec));
	const minutes = Math.floor(abs / 60);
	const secs = abs % 60;
	const clock = `${pad(minutes)}:${pad(secs)}`;
	return remainingSec < 0 ? `+${clock}` : clock;
};
