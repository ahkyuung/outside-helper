import { Clock } from "lucide-react";
import { BlurNav } from "@/components/shell/BlurNav";
import { IconChip } from "@/components/shell/IconChip";
import { DISABLED_ICON_COLOR } from "@/lib/design-tokens";

/**
 * `app/meet/[token]/not-found.tsx` — shown when `getRoomByToken` returns
 * null (invalid token or deleted room). Same empty-state card shape as
 * `/smoking`'s placeholder (design-guidelines.md §7: 원인 + 다음 행동 한 문장).
 */
const RoomNotFound = () => (
	<main className="min-h-screen">
		<BlurNav title="약속시간 잡기" back={{ href: "/", label: "홈" }} />
		<div className="px-5 pt-10">
			<div className="flex flex-col items-center gap-3 rounded-card bg-white px-6 py-10 text-center">
				<IconChip icon={Clock} color={DISABLED_ICON_COLOR} />
				<p className="text-[20px] font-semibold tracking-[-0.02em] text-label-primary">
					모임을 찾을 수 없습니다
				</p>
				<p className="text-[15.5px] leading-relaxed text-label-secondary">
					링크가 잘못되었거나 모임이 삭제되었습니다. 홈에서 다시 시작해 주세요.
				</p>
			</div>
		</div>
	</main>
);

export default RoomNotFound;
