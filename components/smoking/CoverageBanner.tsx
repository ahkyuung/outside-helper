interface CoverageBannerProps {
	regionCount: number;
}

/**
 * Thin honesty banner — smoking-guidelines.md §3.3 / kit SPEC §5. Real
 * coverage would compare the origin's sigungu against `store.byRegion()`'s
 * covered list, but the mock's synthetic geocoding (lib/smoking/geocode.ts)
 * makes "which sigungu is the user actually in" unreliable to compute
 * client-side. Pragmatic mock rule (kit SPEC's own suggestion): the caller
 * shows this whenever the widened nearby search still comes back empty.
 */
export const CoverageBanner = ({ regionCount }: CoverageBannerProps) => (
	<div className="mx-5 mt-3 rounded-[10px] bg-orange-wash px-3 py-2.5">
		<p className="text-[13px] text-orange-text">
			이 지역은 아직 데이터가 없어요 · 현재 {regionCount}개 시군구 지원
		</p>
	</div>
);
