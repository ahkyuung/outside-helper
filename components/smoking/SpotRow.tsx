import { ChevronRight } from "lucide-react";
import { CATEGORY_LABEL, type SpotWithDistance } from "@/lib/smoking/types";
import { cn } from "@/lib/utils";

interface SpotRowProps {
	spot: SpotWithDistance;
	onSelect: (spot: SpotWithDistance) => void;
}

/**
 * One row in the nearest-first list — smoking-guidelines.md §3.1 (based on
 * design-guidelines.md §4.4). Tapping a row opens `SpotDetailSheet` (Cycle 2
 * Task 2.1) — the chevron signals that.
 *
 * Indoor rows (실내 흡연실) are dimmed *and* carry an explicit "업소 전용"
 * caption — color/opacity alone never carries the distinction
 * (design-guidelines.md §8).
 */
export const SpotRow = ({ spot, onSelect }: SpotRowProps) => {
	const isIndoor = spot.category === "indoor_smoking_room";

	return (
		<button
			type="button"
			data-testid="spot-row"
			onClick={() => onSelect(spot)}
			className={cn(
				"flex w-full flex-col gap-0.5 border-b border-separator py-3 text-left last:border-b-0 active:opacity-70",
				isIndoor && "opacity-60",
			)}
		>
			{/* `<button>`'s content model only permits phrasing content, so this
			    layout uses `<span>` (with `flex`/`block` utility classes overriding
			    its default inline display) rather than `<div>`/`<p>` — those would
			    still render fine, but leave accessible-name computation for the
			    button inconsistent across browsers/assistive tech. */}
			<span className="flex items-center justify-between gap-2">
				<span
					data-testid="spot-row-name"
					className="truncate text-[16.5px] font-semibold text-label-primary"
				>
					{spot.name}
				</span>
				<span className="flex shrink-0 items-center gap-0.5 text-[17px] font-semibold text-tint-blue">
					{Math.round(spot.distanceM)}m
					<ChevronRight
						size={16}
						strokeWidth={2}
						className="text-label-tertiary"
					/>
				</span>
			</span>
			<span className="flex items-center justify-between gap-2">
				<span className="truncate text-[13.5px] text-label-secondary">
					{CATEGORY_LABEL[spot.category]}
					{spot.area_sqm !== null ? ` · ${spot.area_sqm}㎡` : ""}
				</span>
				{isIndoor ? (
					<span className="shrink-0 text-[12px] text-label-tertiary">
						업소 전용
					</span>
				) : (
					<span className="shrink-0 text-[12px] text-label-tertiary">
						{spot.region.sigungu}
					</span>
				)}
			</span>
			{spot.detail ? (
				<span className="block truncate text-[12.5px] text-label-secondary">
					{spot.detail}
				</span>
			) : null}
		</button>
	);
};
