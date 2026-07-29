"use client";

import { format } from "date-fns";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { DateRange } from "react-day-picker";
import { DailyWindow } from "@/components/meet/DailyWindow";
import { MeetWeekRange } from "@/components/meet/MeetWeekRange";
import { roomInputSchema } from "@/lib/meet/schema";
import type { RoomInput } from "@/lib/meet/types";
import { createRoom } from "../actions";

const DEFAULT_DAILY_START_HOUR = 9;
const DEFAULT_DAILY_END_HOUR = 24;
const SLOT_MINUTES = 60; // no UI control yet — meet-scheduler-guidelines.md §7 (다음 작업)
const HEADCOUNT_MIN = 1;
const HEADCOUNT_MAX = 100;

const HeadcountStepper = ({
	value,
	onChange,
}: {
	value: number | undefined;
	onChange: (value: number | undefined) => void;
}) => {
	const decrement = () => {
		if (value === undefined) return;
		onChange(value <= HEADCOUNT_MIN ? undefined : value - 1);
	};
	const increment = () => {
		onChange(
			value === undefined ? HEADCOUNT_MIN : Math.min(HEADCOUNT_MAX, value + 1),
		);
	};

	return (
		<div className="flex min-h-12 items-center justify-between rounded-card bg-white px-4 py-3">
			<span className="text-[13px] font-semibold text-label-secondary">
				인원(선택)
			</span>
			<div className="flex items-center gap-3">
				<button
					type="button"
					onClick={decrement}
					disabled={value === undefined}
					className="flex h-7 w-7 items-center justify-center rounded-full bg-fill-tertiary text-[17px] text-tint-blue disabled:opacity-40"
				>
					−
				</button>
				<span className="w-14 text-center text-[16px] text-label-primary">
					{value ? `${value}명` : "선택 안 함"}
				</span>
				<button
					type="button"
					onClick={increment}
					className="flex h-7 w-7 items-center justify-center rounded-full bg-fill-tertiary text-[17px] text-tint-blue"
				>
					+
				</button>
			</div>
		</div>
	);
};

/**
 * 방 만들기 폼 — meet-scheduler-guidelines.md §4.1. Client Component: the
 * date range and hour selects are controlled state, so the Server Action is
 * invoked directly from the submit handler rather than via native
 * `<form action>` — pending/error state is therefore local `useState`
 * instead of `useActionState`/`useFormStatus`, which assume a form-native
 * submission.
 */
export const NewRoomForm = () => {
	const router = useRouter();
	const [name, setName] = useState("");
	const [headcount, setHeadcount] = useState<number | undefined>(undefined);
	const [range, setRange] = useState<DateRange | undefined>(undefined);
	const [dailyStartHour, setDailyStartHour] = useState(
		DEFAULT_DAILY_START_HOUR,
	);
	const [dailyEndHour, setDailyEndHour] = useState(DEFAULT_DAILY_END_HOUR);
	const [isPending, setIsPending] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const candidateInput: RoomInput = useMemo(
		() => ({
			name,
			headcount,
			meetStart: range?.from ? format(range.from, "yyyy-MM-dd") : "",
			meetEnd: range?.to ? format(range.to, "yyyy-MM-dd") : "",
			dailyStartHour,
			dailyEndHour,
			slotMinutes: SLOT_MINUTES,
		}),
		[name, headcount, range, dailyStartHour, dailyEndHour],
	);

	// Reuse the same schema the server enforces so the button disables for
	// exactly the same reasons the submit would fail (empty name, no range
	// picked yet, range over 31 days, endHour <= startHour, …).
	const canSubmit = roomInputSchema.safeParse(candidateInput).success;

	const handleSubmit = async () => {
		setIsPending(true);
		setError(null);
		try {
			const { token } = await createRoom(candidateInput);
			router.push(`/meet/${token}`);
		} catch {
			setError("방을 만들지 못했습니다. 잠시 후 다시 시도해 주세요.");
			setIsPending(false);
		}
	};

	return (
		<div className="flex flex-col gap-6">
			<div>
				<label
					htmlFor="room-name"
					className="mb-2 ml-1 block text-[13px] font-semibold text-label-secondary"
				>
					모임 이름
				</label>
				<input
					id="room-name"
					value={name}
					onChange={(event) => setName(event.target.value)}
					placeholder="예: 저녁 약속"
					maxLength={60}
					className="h-11 w-full rounded-[10px] bg-fill-tertiary px-3 text-[16px] text-label-primary placeholder:text-label-tertiary"
				/>
			</div>

			<HeadcountStepper value={headcount} onChange={setHeadcount} />

			<div>
				<p className="mb-2 ml-1 text-[13px] font-semibold text-label-secondary">
					만남 주
				</p>
				<MeetWeekRange value={range} onChange={setRange} />
			</div>

			<div>
				<p className="mb-2 ml-1 text-[13px] font-semibold text-label-secondary">
					볼 시간
				</p>
				<DailyWindow
					startHour={dailyStartHour}
					endHour={dailyEndHour}
					onStartHourChange={setDailyStartHour}
					onEndHourChange={setDailyEndHour}
				/>
			</div>

			<button
				type="button"
				onClick={handleSubmit}
				disabled={!canSubmit || isPending}
				className="h-[52px] rounded-btn bg-tint-blue text-[17px] font-semibold text-white transition-opacity active:opacity-80 disabled:opacity-40"
			>
				{isPending ? "만드는 중" : "만들고 링크 받기"}
			</button>

			{error ? (
				<p className="-mt-4 text-center text-[13.5px] text-label-secondary">
					{error}
				</p>
			) : null}
		</div>
	);
};
