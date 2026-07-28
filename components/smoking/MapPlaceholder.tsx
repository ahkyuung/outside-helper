import { MapPin } from "lucide-react";

/**
 * Gray placeholder standing in for the Kakao Maps SDK —
 * smoking-guidelines.md §3.4. In the mock, the map has no real coordinates
 * to be trusted, so the nearest-first SpotRow list below is the actual
 * answer to "where can I smoke" (design-spec.md §0) — this card is just an
 * honest stand-in, not a functional map.
 *
 * //TODO: Kakao Maps SDK — replace with a real map + markers once wired.
 */
export const MapPlaceholder = () => (
	<div className="flex h-40 flex-col items-center justify-center gap-2 rounded-card bg-fill-tertiary">
		<MapPin size={28} strokeWidth={1.8} className="text-label-tertiary" />
		<p className="text-[13.5px] text-label-secondary">지도는 준비 중입니다</p>
	</div>
);
