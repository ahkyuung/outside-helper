interface AggregateSummaryProps {
	peak: { iso: string; count: number } | null;
}

// Slot.iso is "YYYY-MM-DDTHH:MM:SS" wall-clock (lib/meet/slots.ts) — parsed
// as plain strings rather than through `Date` so no timezone conversion can
// shift the displayed date/hour away from the slot's actual wall-clock value.
const formatPeakLabel = (iso: string): string => {
	const [datePart, timePart] = iso.split("T");
	const [, month, day] = datePart.split("-").map(Number);
	const [hour] = timePart.split(":").map(Number);
	return `${month}/${day} ${hour}시`;
};

/**
 * "모두의 시간" 요약 칩 — meet-scheduler-guidelines.md §4.2 step 3: "가장 많이
 * 겹치는 시간 · {날짜} {시각}". Empty state covers the no-availability-yet
 * case (peak is null whenever countBySlot is empty — lib/meet/aggregate.ts).
 */
export const AggregateSummary = ({ peak }: AggregateSummaryProps) => {
	if (!peak) {
		return (
			<p className="text-[13.5px] text-label-secondary">
				아직 아무도 가능한 시간을 선택하지 않았습니다. 그리드에서 가능한 시간을
				선택해 주세요.
			</p>
		);
	}

	return (
		<div className="inline-flex items-center gap-1.5 rounded-pill bg-meet-wash-2 px-4 py-2">
			<span className="text-[13px] font-semibold text-label-secondary">
				가장 많이 겹치는 시간 ·
			</span>
			<span className="text-[15px] font-bold text-meet">
				{formatPeakLabel(peak.iso)}
			</span>
		</div>
	);
};
