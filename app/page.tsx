import {
	AlarmClock,
	Cigarette,
	Clock,
	Crosshair,
	MapPin,
	Search,
} from "lucide-react";
import { GroupList, GroupRow } from "@/components/shell/GroupList";
import { SMOKING_COLOR, TIMER_COLOR } from "@/lib/design-tokens";

/**
 * Home — design-guidelines.md §5.3, meet-scheduler-guidelines.md §2,
 * timer-guidelines.md §2, smoking-guidelines.md §2. 나갈 준비 타이머 · 흡연구역
 * are live; 약속시간 잡기 is code-complete but held as "준비 중" (disabled) until
 * its Supabase Auth magic-link setup is done — flip the row back to
 * `href="/meet/new"` with `iconColor={MEET_COLOR}` to re-enable.
 * Static/server-rendered: the location line and search field are display-only
 * placeholders (no geolocation or search wired here), so this stays a plain
 * Server Component with no data fetching.
 */
const Home = () => (
	<main className="min-h-screen px-5 pt-[58px] pb-10">
		<div className="flex items-center justify-between">
			<div className="flex items-center gap-1.5 text-[14px] text-label-secondary">
				<MapPin size={14} strokeWidth={1.9} />
				{/* Static placeholder — real geolocation isn't wired here. */}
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

		{/* Display-only — no search behavior wired here. */}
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
				{/* 준비 중 — Supabase Auth(매직링크) 설정 후 href/iconColor 복원하여 활성화 */}
				<GroupRow icon={Clock} title="약속시간 잡기" disabled />
				<GroupRow
					icon={AlarmClock}
					iconColor={TIMER_COLOR}
					title="나갈 준비 타이머"
					href="/timer"
				/>
				<GroupRow
					icon={Cigarette}
					iconColor={SMOKING_COLOR}
					title="흡연구역"
					href="/smoking"
				/>
			</GroupList>
		</section>
	</main>
);

export default Home;
