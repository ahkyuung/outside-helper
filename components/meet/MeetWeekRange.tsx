"use client";

import { format } from "date-fns";
import type { DateRange, DayButtonProps } from "react-day-picker";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";

const MAX_MEET_SPAN_DAYS = 31;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const inclusiveDaySpan = (range: DateRange): number => {
	if (!range.from || !range.to) {
		return 0;
	}
	return (
		Math.round((range.to.getTime() - range.from.getTime()) / MS_PER_DAY) + 1
	);
};

/**
 * Day cell restyled to the meet tokens (tint-blue fill on the range ends,
 * blue-wash across the range middle) instead of shadcn's default
 * primary/accent theme — explicit classes here read more directly than
 * re-theming via the generated Calendar's CSS variables.
 */
const MeetDayButton = ({
	className,
	day,
	modifiers,
	...props
}: DayButtonProps) => {
	const isEndpoint = modifiers.range_start || modifiers.range_end;

	return (
		<button
			type="button"
			// Stable, locale-independent hook for E2E (and any future scripted
			// interaction) — the visible day number alone isn't unique across
			// months, and default a11y labels are locale-formatted.
			data-date={format(day.date, "yyyy-MM-dd")}
			className={cn(
				"aspect-square w-full rounded-md text-[15px] text-label-primary transition-colors",
				modifiers.range_middle && "bg-blue-wash",
				isEndpoint && "bg-tint-blue text-white",
				modifiers.outside && "text-label-tertiary",
				className,
			)}
			{...props}
		/>
	);
};

interface MeetWeekRangeProps {
	value: DateRange | undefined;
	onChange: (value: DateRange | undefined) => void;
}

/**
 * 만남 주 날짜 범위 선택 — meet-scheduler-guidelines.md §3.1. Wraps shadcn's
 * Calendar (react-day-picker) in range mode; range length is capped at 31
 * days only by warning here (the hard stop is roomInputSchema on submit) so
 * the user can still see and adjust an over-long selection.
 */
export const MeetWeekRange = ({ value, onChange }: MeetWeekRangeProps) => {
	const exceedsMaxSpan = value
		? inclusiveDaySpan(value) > MAX_MEET_SPAN_DAYS
		: false;

	return (
		<div className="rounded-card bg-white p-4">
			<Calendar
				mode="range"
				selected={value}
				onSelect={onChange}
				components={{ DayButton: MeetDayButton }}
				className="w-full p-0"
			/>
			{exceedsMaxSpan ? (
				<p className="mt-2 text-[13.5px] text-label-secondary">
					만남 주는 최대 31일까지 선택할 수 있습니다.
				</p>
			) : null}
		</div>
	);
};
