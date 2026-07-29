"use client";

// 0..23 — every possible start hour.
const START_HOURS = Array.from({ length: 24 }, (_, hour) => hour);
// 1..24 — every possible end hour (exclusive upper bound of the window).
const END_HOURS = Array.from({ length: 24 }, (_, hour) => hour + 1);

interface DailyWindowProps {
	startHour: number;
	endHour: number;
	onStartHourChange: (hour: number) => void;
	onEndHourChange: (hour: number) => void;
}

const HourSelectRow = ({
	id,
	label,
	value,
	options,
	onChange,
}: {
	id: string;
	label: string;
	value: number;
	options: number[];
	onChange: (hour: number) => void;
}) => (
	<div className="flex min-h-12 items-center justify-between px-4 py-3">
		<label
			htmlFor={id}
			className="text-[13px] font-semibold text-label-secondary"
		>
			{label}
		</label>
		<select
			id={id}
			value={value}
			onChange={(event) => onChange(Number(event.target.value))}
			className="rounded-lg bg-fill-tertiary px-3 py-1.5 text-[16px] text-label-primary"
		>
			{options.map((hour) => (
				<option key={hour} value={hour}>
					{hour}시
				</option>
			))}
		</select>
	</div>
);

/**
 * 볼 시간 시작/끝 선택 — meet-scheduler-guidelines.md §3.2. Two labeled
 * rows in a card, default 09–24시. Whether endHour > startHour holds is the
 * caller's job (gates the "만들고 링크 받기" button), not this component's.
 */
export const DailyWindow = ({
	startHour,
	endHour,
	onStartHourChange,
	onEndHourChange,
}: DailyWindowProps) => (
	<div className="divide-y divide-separator rounded-card bg-white">
		<HourSelectRow
			id="daily-window-start-hour"
			label="시작 시각"
			value={startHour}
			options={START_HOURS}
			onChange={onStartHourChange}
		/>
		<HourSelectRow
			id="daily-window-end-hour"
			label="끝 시각"
			value={endHour}
			options={END_HOURS}
			onChange={onEndHourChange}
		/>
	</div>
);
