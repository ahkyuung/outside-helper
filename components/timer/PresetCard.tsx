import Link from "next/link";
import { formatPlan, totalPlanSec } from "@/lib/timer/duration";
import type { Preset } from "@/lib/timer/types";
import { PresetCardMenu } from "./PresetCardMenu";

const MAX_SUMMARY_TASKS = 3;

/** "샤워 · 화장 · 옷입기 외 2" — up to 3 task names, then a "외 n" tail. */
const summarizeTasks = (preset: Preset): string => {
	const names = preset.tasks.map((task) => task.name);
	if (names.length <= MAX_SUMMARY_TASKS) {
		return names.join(" · ");
	}
	const shown = names.slice(0, MAX_SUMMARY_TASKS).join(" · ");
	return `${shown} 외 ${names.length - MAX_SUMMARY_TASKS}`;
};

interface PresetCardProps {
	preset: Preset;
	onDeleted: (id: string) => void;
}

/**
 * 프리셋 카드 — timer-guidelines.md §3.1. Tapping the name/time/summary area
 * opens the run screen (`/timer/[id]/run`, built in Cycle 3). The `…` menu
 * (`PresetCardMenu`) is a sibling `<div>`, not nested inside the `<Link>` —
 * a `<button>` can't legally live inside an `<a>`, and it's absolutely
 * positioned over the card's top-right corner so it still reads as part of
 * the same card visually.
 */
export const PresetCard = ({ preset, onDeleted }: PresetCardProps) => (
	<div className="relative rounded-card bg-white p-4">
		<Link
			href={`/timer/${preset.id}/run`}
			className="block pr-9 active:opacity-80"
		>
			<div className="flex items-center justify-between gap-2">
				<span className="truncate text-[20px] font-semibold tracking-[-0.02em] text-label-primary">
					{preset.name}
				</span>
				<span className="shrink-0 text-[17px] font-semibold text-timer">
					{formatPlan(totalPlanSec(preset.tasks))}
				</span>
			</div>
			<p className="mt-1 text-[13.5px] text-label-secondary">
				{summarizeTasks(preset)}
			</p>
		</Link>
		<div className="absolute right-1 top-1">
			<PresetCardMenu preset={preset} onDeleted={onDeleted} />
		</div>
	</div>
);
