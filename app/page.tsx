import { Cigarette, Clock, Crosshair, MapPin, Search } from "lucide-react";
import { GroupList, GroupRow } from "@/components/shell/GroupList";

// meet-scheduler-guidelines.md §1 — category color, reserved for the 29×29 icon chip only.
const MEET_COLOR = "#5856D6";

/**
 * Home — design-guidelines.md §5.3, meet-scheduler-guidelines.md §2.
 * Static/server-rendered for now: the location line and search field are
 * display-only placeholders (no geolocation or search wired yet), so this
 * stays a plain Server Component with no data fetching.
 */
const Home = () => (
	<main className="min-h-screen px-5 pt-[58px] pb-10">
		<div className="flex items-center justify-between">
			<div className="flex items-center gap-1.5 text-[14px] text-label-secondary">
				<MapPin size={14} strokeWidth={1.9} />
				{/* Static placeholder — real geolocation isn't wired yet (out of scope for Cycle 1). */}
				<span>성동구 성수동2가</span>
			</div>
			<div
				aria-hidden="true"
				className="flex h-8 w-8 items-center justify-center rounded-full"
				style={{ backgroundColor: "rgba(120,120,128,.14)" }}
			>
				<Crosshair size={17} strokeWidth={1.8} className="text-tint-blue" />
			</div>
		</div>

		<h1 className="text-title-lg mt-1.5 text-label-primary">밖에서</h1>

		{/* Display-only — no search behavior wired in this cycle. */}
		<div className="mt-3.5 flex h-[38px] items-center gap-2 rounded-[10px] bg-fill-tertiary px-3">
			<Search size={16} strokeWidth={2} className="text-label-secondary" />
			<span className="text-[16px] text-label-secondary">
				장소, 지하철역 검색
			</span>
		</div>

		<section className="mt-6">
			<h2 className="mb-2 ml-1 text-[13px] font-semibold text-label-secondary">
				모든 기능
			</h2>
			<GroupList>
				<GroupRow
					icon={Clock}
					iconColor={MEET_COLOR}
					title="약속시간 잡기"
					href="/meet/new"
				/>
				<GroupRow icon={Cigarette} title="흡연구역" disabled />
			</GroupList>
		</section>
	</main>
);

export default Home;
