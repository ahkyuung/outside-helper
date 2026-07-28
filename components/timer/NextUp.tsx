import { formatPlan } from "@/lib/timer/duration";
import type { TaskItem } from "@/lib/timer/types";

interface NextUpProps {
	/** Omit once the current task is the last one. */
	nextTask?: TaskItem;
}

/** 다음 미리보기 — timer-guidelines.md §3.4: "다음 · {task 이름} {분}", or
 * "마지막 단계" once there's nothing after the current task. */
export const NextUp = ({ nextTask }: NextUpProps) => (
	<p className="text-center text-[13.5px] text-label-secondary">
		{nextTask
			? `다음 · ${nextTask.name} ${formatPlan(nextTask.durationSec)}`
			: "마지막 단계"}
	</p>
);
