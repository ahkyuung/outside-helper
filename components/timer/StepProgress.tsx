import type { TaskItem } from "@/lib/timer/types";
import { cn } from "@/lib/utils";

interface StepProgressProps {
	tasks: TaskItem[];
	/** 0-based index of the currently active task. */
	current: number;
}

/** 단계 진행 표시 — timer-guidelines.md §3.4: "n / 총 m" + a segment bar
 * (완료=timer/tint, 현재=반투명, 대기=separator). Keyed by `task.id` rather
 * than position — the segments track real tasks, not just a count. */
export const StepProgress = ({ tasks, current }: StepProgressProps) => (
	<div className="px-5">
		<p className="text-center text-[13px] font-semibold text-label-secondary">
			{current + 1} / 총 {tasks.length}
		</p>
		<div className="mt-2 flex gap-1">
			{tasks.map((task, index) => (
				<div
					key={task.id}
					className={cn(
						"h-1 flex-1 rounded-full",
						index < current && "bg-timer",
						index === current && "bg-timer/50",
						index > current && "bg-separator",
					)}
				/>
			))}
		</div>
	</div>
);
