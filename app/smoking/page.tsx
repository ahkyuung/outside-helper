import { Cigarette } from "lucide-react";
import { BlurNav } from "@/components/shell/BlurNav";
import { IconChip } from "@/components/shell/IconChip";

// design-guidelines.md §1 `gray` — 준비 중 기능 아이콘.
const DISABLED_ICON_COLOR = "#8E8E93";

/**
 * 흡연구역 (`/smoking`) — coming-soon placeholder.
 * meet-scheduler-guidelines.md §4.3: same blur-nav shell as every other
 * category screen, no map. Replaced with the real §5.4 category screen once
 * smoking-area data is ready.
 */
const SmokingPage = () => (
	<main className="min-h-screen">
		<BlurNav title="흡연구역" back={{ href: "/", label: "홈" }} />
		<div className="px-5 pt-10">
			<div className="flex flex-col items-center gap-3 rounded-card bg-white px-6 py-10 text-center">
				<IconChip icon={Cigarette} color={DISABLED_ICON_COLOR} />
				<p className="text-[20px] font-semibold tracking-[-0.02em] text-label-primary">
					곧 열립니다
				</p>
				<p className="text-[15.5px] leading-relaxed text-label-secondary">
					가까운 흡연구역 데이터를 정리하고 있습니다. 정리가 끝나면 이 화면에서
					보여드립니다.
				</p>
			</div>
		</div>
	</main>
);

export default SmokingPage;
