import { MapPin } from "lucide-react";
import { getMidStation } from "@/app/meet/actions";
import { MidStationRetryButton } from "@/components/meet/MidStationRetryButton";
import { IconChip } from "@/components/shell/IconChip";
import { MEET_COLOR } from "@/lib/design-tokens";

interface MidStationBannerProps {
	token: string;
}

/**
 * 결과 배너 — meet-scheduler-guidelines.md §3.4. An async Server Component
 * (not a client fetch) so the page can wrap just this in its own
 * `<Suspense>` — its `getMidStation` read is independent of the availability
 * grids above it and shouldn't block them from rendering while it resolves.
 * Renders `getMidStation`'s three states distinctly: `ok` (the result),
 * `need_more` (design's empty-state copy), and `error` (design's "위치를 다시
 * 확인해 주세요." + tinted 다시 시도 — see `MidStationResult`'s doc comment in
 * app/meet/actions.ts for why `error` is unreachable under the mock kakao
 * seam today but matters once the real Kakao key is wired).
 */
export const MidStationBanner = async ({ token }: MidStationBannerProps) => {
	const result = await getMidStation(token);

	return (
		<div className="flex items-center gap-3 rounded-card bg-white p-4">
			<IconChip icon={MapPin} color={MEET_COLOR} />
			{result.status === "ok" ? (
				<div className="flex flex-col gap-1">
					<p className="text-[16.5px] font-semibold text-label-primary">
						중간 거리 지하철역은{" "}
						<span className="font-bold text-meet">{result.station}</span>
						입니다
					</p>
					<p className="text-[13px] text-label-secondary">
						참여자 {result.participantsWithLocation}명의 주소 중간 지점 기준
					</p>
				</div>
			) : result.status === "need_more" ? (
				<p className="text-[13.5px] text-label-secondary">
					두 명 이상이 위치를 입력하면 중간 지하철역을 계산합니다.
				</p>
			) : (
				<div className="flex flex-col items-start gap-2">
					<p className="text-[13.5px] text-label-secondary">
						위치를 다시 확인해 주세요.
					</p>
					<MidStationRetryButton />
				</div>
			)}
		</div>
	);
};

/** Suspense fallback while `MidStationBanner`'s `getMidStation` read resolves — design §3.4 "계산 로딩 시 배너 자리에 스켈레톤(회색 wash)". */
export const MidStationBannerSkeleton = () => (
	<div
		className="flex animate-pulse items-center gap-3 rounded-card bg-white p-4"
		aria-hidden="true"
	>
		<div className="h-[29px] w-[29px] shrink-0 rounded-chip bg-fill-tertiary" />
		<div className="flex flex-1 flex-col gap-2">
			<div className="h-4 w-2/3 rounded-full bg-fill-tertiary" />
			<div className="h-3 w-1/3 rounded-full bg-fill-tertiary" />
		</div>
	</div>
);
