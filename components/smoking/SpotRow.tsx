import { CATEGORY_LABEL, type SpotWithDistance } from "@/lib/smoking/types";
import { cn } from "@/lib/utils";

interface SpotRowProps {
	spot: SpotWithDistance;
}

/**
 * One row in the nearest-first list — smoking-guidelines.md §3.1 (based on
 * design-guidelines.md §4.4). Not a link/button this cycle: row tap → detail
 * sheet is Cycle 2's job (Task 2.1), so no chevron is shown — a chevron
 * would imply tappability that doesn't exist yet.
 *
 * Indoor rows (실내 흡연실) are dimmed *and* carry an explicit "업소 전용"
 * caption — color/opacity alone never carries the distinction
 * (design-guidelines.md §8).
 */
export const SpotRow = ({ spot }: SpotRowProps) => {
	const isIndoor = spot.category === "indoor_smoking_room";

	return (
		<div
			data-testid="spot-row"
			className={cn(
				"flex flex-col gap-0.5 border-b border-separator py-3 last:border-b-0",
				isIndoor && "opacity-60",
			)}
		>
			<div className="flex items-center justify-between gap-2">
				<span className="truncate text-[16.5px] font-semibold text-label-primary">
					{spot.name}
				</span>
				<span className="shrink-0 text-[17px] font-semibold text-tint-blue">
					{Math.round(spot.distanceM)}m
				</span>
			</div>
			<div className="flex items-center justify-between gap-2">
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
			</div>
			{spot.detail ? (
				<p className="truncate text-[12.5px] text-label-secondary">
					{spot.detail}
				</p>
			) : null}
		</div>
	);
};
