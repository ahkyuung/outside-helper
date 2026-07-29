"use client";

import { TriangleAlert } from "lucide-react";
import { BlurNav } from "@/components/shell/BlurNav";
import { IconChip } from "@/components/shell/IconChip";
import { DISABLED_ICON_COLOR } from "@/lib/design-tokens";

interface RoomErrorProps {
	error: Error & { digest?: string };
	reset: () => void;
}

/**
 * `app/meet/[token]/error.tsx` — App Router error boundary for the room
 * subtree. Catches throws from `RoomContent`/`JoinedRoomContent`'s server
 * reads (e.g. `repo.supabase.ts`'s not-wired stubs once Supabase is
 * connected tomorrow) so a broken read shows this card instead of Next's
 * raw error overlay. Same empty-state card shape/tone as
 * `not-found.tsx` (design-guidelines.md §7: 원인 + 다음 행동 한 문장);
 * "다시 시도" calls `reset()` to re-render the segment.
 */
const RoomError = ({ reset }: RoomErrorProps) => (
	<main className="min-h-screen">
		<BlurNav title="약속시간 잡기" back={{ href: "/", label: "홈" }} />
		<div className="px-5 pt-10">
			<div className="flex flex-col items-center gap-3 rounded-card bg-white px-6 py-10 text-center">
				<IconChip icon={TriangleAlert} color={DISABLED_ICON_COLOR} />
				<p className="text-[20px] font-semibold tracking-[-0.02em] text-label-primary">
					문제가 발생했습니다
				</p>
				<p className="text-[15.5px] leading-relaxed text-label-secondary">
					잠시 후 다시 시도해 주세요.
				</p>
				<button
					type="button"
					onClick={() => reset()}
					className="mt-1 rounded-pill bg-blue-wash px-4 py-2 text-[15px] font-semibold text-tint-blue active:opacity-80"
				>
					다시 시도
				</button>
			</div>
		</div>
	</main>
);

export default RoomError;
