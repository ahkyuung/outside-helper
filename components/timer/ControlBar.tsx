"use client";

import { Pause, Play, SkipForward } from "lucide-react";
import type { RunState } from "@/lib/timer/types";
import { cn } from "@/lib/utils";

interface ControlBarProps {
	status: RunState["status"];
	isLastTask: boolean;
	onStart: () => void;
	onPause: () => void;
	onSkip: () => void;
}

const BUTTON =
	"flex h-14 flex-1 items-center justify-center gap-1.5 rounded-btn text-[16px] font-semibold active:opacity-80 disabled:active:opacity-40";
const ACTIVE_PRIMARY = "bg-tint-blue text-white";
const ACTIVE_TINTED = "bg-blue-wash text-tint-blue";
const INACTIVE = "bg-fill-tertiary text-label-tertiary opacity-40";

/**
 * 컨트롤 바 — timer-guidelines.md §3.5. Always exactly 3 buttons in a fixed
 * order; only enabled/disabled state changes with `status` — never
 * collapsed, reordered, or relabeled beyond 넘어가기's "완료" swap on the
 * last task. Not rendered once `status === 'done'` (RunScreen swaps to
 * DoneSummary at that point), so 넘어가기 is unconditionally enabled here.
 */
export const ControlBar = ({
	status,
	isLastTask,
	onStart,
	onPause,
	onSkip,
}: ControlBarProps) => {
	const canStart = status === "idle" || status === "paused";
	const canPause = status === "running";

	return (
		<div className="fixed inset-x-5 bottom-8 flex gap-2">
			<button
				type="button"
				onClick={onStart}
				disabled={!canStart}
				className={cn(BUTTON, canStart ? ACTIVE_PRIMARY : INACTIVE)}
			>
				<Play size={18} strokeWidth={1.8} />
				시작
			</button>
			<button
				type="button"
				onClick={onPause}
				disabled={!canPause}
				className={cn(BUTTON, canPause ? ACTIVE_TINTED : INACTIVE)}
			>
				<Pause size={18} strokeWidth={1.8} />
				중단
			</button>
			<button
				type="button"
				onClick={onSkip}
				className={cn(BUTTON, ACTIVE_TINTED)}
			>
				<SkipForward size={18} strokeWidth={1.8} />
				{isLastTask ? "완료" : "넘어가기"}
			</button>
		</div>
	);
};
