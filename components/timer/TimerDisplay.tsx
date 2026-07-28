import { formatClock } from "@/lib/timer/duration";
import { cn } from "@/lib/utils";

interface TimerDisplayProps {
	taskName: string;
	/** Negative once the current task has gone into overtime. */
	remainingSec: number;
	durationSec: number;
}

/**
 * 타이머 디스플레이 — timer-guidelines.md §3.3, the run screen's core. Normal
 * state is `label/primary`; once `remainingSec` crosses zero the clock turns
 * red — but color isn't the only signal (design-guidelines.md §8): the `+`
 * sign from `formatClock` and an explicit "초과" caption both accompany it.
 * The bar below shows the current task's remaining ratio, turning red and
 * filling to 100% once in overtime rather than reading as "empty".
 */
export const TimerDisplay = ({
	taskName,
	remainingSec,
	durationSec,
}: TimerDisplayProps) => {
	const isOver = remainingSec < 0;
	const remainingRatio = isOver
		? 1
		: Math.min(1, Math.max(0, remainingSec / durationSec));

	return (
		<div className="flex flex-col items-center">
			<h2 className="text-[26px] font-bold tracking-[-0.025em] text-label-primary">
				{taskName}
			</h2>
			<p
				data-testid="clock"
				className={cn(
					"mt-2 font-bold tabular-nums tracking-[-0.03em]",
					isOver ? "text-red" : "text-label-primary",
				)}
				style={{ fontSize: 72 }}
			>
				{formatClock(remainingSec)}
			</p>
			{isOver ? (
				<p className="mt-1 text-[12px] font-semibold text-red">초과</p>
			) : null}
			<div className="mt-4 h-1.5 w-full max-w-[240px] overflow-hidden rounded-full bg-fill-tertiary">
				<div
					className={cn("h-full rounded-full", isOver ? "bg-red" : "bg-timer")}
					style={{ width: `${remainingRatio * 100}%` }}
				/>
			</div>
		</div>
	);
};
