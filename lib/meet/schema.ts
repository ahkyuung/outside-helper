import { z } from "zod";

const MAX_MEET_SPAN_DAYS = 31;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const dateOnly = z
	.string()
	.refine((value) => !Number.isNaN(Date.parse(value)), {
		message: "유효한 날짜가 아닙니다.",
	});

/**
 * Validates a room-creation form — spec §5 field ranges, plan Task 2.1.
 * Cross-field checks (meetEnd >= meetStart, span <= 31 days, dailyEndHour >
 * dailyStartHour) run in `.superRefine` so each attaches its error to the
 * field that's actually wrong.
 */
export const roomInputSchema = z
	.object({
		name: z.string().min(1, "모임 이름을 입력해 주세요.").max(60),
		headcount: z.number().int().min(1).max(100).optional(),
		meetStart: dateOnly,
		meetEnd: dateOnly,
		dailyStartHour: z.number().int().min(0).max(23),
		dailyEndHour: z.number().int().min(1).max(24),
		slotMinutes: z.union([z.literal(30), z.literal(60)]),
	})
	.superRefine((input, ctx) => {
		const start = Date.parse(input.meetStart);
		const end = Date.parse(input.meetEnd);

		if (end < start) {
			ctx.addIssue({
				code: "custom",
				path: ["meetEnd"],
				message: "만남 주 종료일은 시작일 이후여야 합니다.",
			});
		} else {
			// Inclusive day count: same day = 1, Aug 1 → Aug 31 = 31.
			const spanDays = (end - start) / MS_PER_DAY + 1;
			if (spanDays > MAX_MEET_SPAN_DAYS) {
				ctx.addIssue({
					code: "custom",
					path: ["meetEnd"],
					message: "만남 주는 최대 31일까지 선택할 수 있습니다.",
				});
			}
		}

		if (input.dailyEndHour <= input.dailyStartHour) {
			ctx.addIssue({
				code: "custom",
				path: ["dailyEndHour"],
				message: "끝 시각은 시작 시각보다 늦어야 합니다.",
			});
		}
	});

export type RoomInputForm = z.infer<typeof roomInputSchema>;
