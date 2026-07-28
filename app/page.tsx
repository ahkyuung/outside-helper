import { AlarmClock } from "lucide-react";
import { GroupList, GroupRow } from "@/components/shell/GroupList";
import { TIMER_COLOR } from "@/lib/design-tokens";

/**
 * Home — design-guidelines.md §5.3, timer-guidelines.md §2. This branch only
 * wires up the get-ready timer feature, so the home stays minimal: Large
 * Title + a single-row 모든 기능 list. The location line, search field,
 * recommendation cards, and other category rows (meet/smoking) belong to
 * features not built on this branch and are left out rather than stubbed.
 */
const Home = () => (
	<main className="min-h-screen px-5 pt-[58px] pb-10">
		<h1 className="text-title-lg text-label-primary">밖에서</h1>

		<section className="mt-6">
			<h2 className="mb-2 ml-1 text-[13px] font-semibold text-label-secondary">
				모든 기능
			</h2>
			<GroupList>
				<GroupRow
					icon={AlarmClock}
					iconColor={TIMER_COLOR}
					title="나갈 준비 타이머"
					href="/timer"
				/>
			</GroupList>
		</section>
	</main>
);

export default Home;
