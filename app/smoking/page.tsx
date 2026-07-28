"use client";

import { Search, SlidersHorizontal } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { BlurNav } from "@/components/shell/BlurNav";
import { CoverageBanner } from "@/components/smoking/CoverageBanner";
import { FilterPanel } from "@/components/smoking/FilterPanel";
import { MapPlaceholder } from "@/components/smoking/MapPlaceholder";
import { SpotRow } from "@/components/smoking/SpotRow";
import { getStore, type SpotStore } from "@/lib/smoking/store";
import {
	type Category,
	DEFAULT_CATEGORIES,
	FILTERABLE_CATEGORIES,
	type SpotWithDistance,
} from "@/lib/smoking/types";

const CAT_PARAM = "cat";

/** 서울시청 — kit SPEC §3-1 silent fallback when geolocation is unavailable
 * or denied (never treated as an error). */
const SEOUL_CITY_HALL = { lat: 37.5665, lng: 126.978 };

/**
 * Nearby search widens through these radii until something turns up. Kit
 * SPEC §4 describes a flat 1000m search, but the bundled dataset's
 * mock-geocoded coordinates (lib/smoking/geocode.ts) are synthetic and don't
 * reliably land within 1km of any given origin — a strict 1km cap would show
 * the empty state for almost every location. Widening keeps the list useful
 * (still nearest-first); the literal "1km" empty-state copy only appears
 * once nothing turns up at any radius.
 */
const RADIUS_LADDER_M = [1000, 3000, 10000, 30000, 100000];

const DEFAULT_TOGGLED_CATEGORIES = DEFAULT_CATEGORIES.filter((category) =>
	FILTERABLE_CATEGORIES.includes(category),
);

const nearbyWidening = async (
	store: SpotStore,
	origin: { lat: number; lng: number },
	categories: Category[],
): Promise<SpotWithDistance[]> => {
	for (const radiusM of RADIUS_LADDER_M) {
		const result = await store.nearby(
			origin.lat,
			origin.lng,
			radiusM,
			categories,
		);
		if (result.length > 0) {
			return result;
		}
	}
	return [];
};

/**
 * All the client behavior lives here rather than directly in the page's
 * default export, so `useSearchParams()` sits behind the <Suspense> boundary
 * below — Next.js requires that (an unwrapped `useSearchParams()` bails the
 * whole route out of static generation with a build error).
 */
const SmokingScreen = () => {
	const router = useRouter();
	const pathname = usePathname();
	const searchParams = useSearchParams();

	const [origin, setOrigin] = useState<{ lat: number; lng: number } | null>(
		null,
	);
	const [spots, setSpots] = useState<SpotWithDistance[] | null>(null);
	const [regionCount, setRegionCount] = useState<number | null>(null);
	const [filterOpen, setFilterOpen] = useState(false);

	// Origin resolution: current position if granted, silent 서울시청
	// fallback otherwise (kit SPEC §3-1) — runs once on mount.
	useEffect(() => {
		if (!("geolocation" in navigator)) {
			setOrigin(SEOUL_CITY_HALL);
			return;
		}
		navigator.geolocation.getCurrentPosition(
			(position) =>
				setOrigin({
					lat: position.coords.latitude,
					lng: position.coords.longitude,
				}),
			() => setOrigin(SEOUL_CITY_HALL), // denied/unavailable — never an error
		);
	}, []);

	const catParam = searchParams.get(CAT_PARAM);
	const toggledCategories = useMemo<Category[]>(
		() =>
			catParam
				? FILTERABLE_CATEGORIES.filter((category) =>
						catParam.split(",").includes(category),
					)
				: DEFAULT_TOGGLED_CATEGORIES,
		[catParam],
	);

	// Spots + coverage load once the origin is known, or whenever the filter
	// selection changes. `getStore()`/its methods are async and fetch
	// `/data/smoking_areas.json` client-side — never called during render.
	useEffect(() => {
		if (!origin) {
			return;
		}
		let cancelled = false;
		(async () => {
			const store = await getStore();
			const [nearbySpots, regions] = await Promise.all([
				nearbyWidening(store, origin, [...toggledCategories, "unspecified"]),
				store.byRegion(),
			]);
			if (cancelled) {
				return;
			}
			setSpots(nearbySpots);
			setRegionCount(regions.length);
		})();
		return () => {
			cancelled = true;
		};
	}, [origin, toggledCategories]);

	const handleCategoriesChange = (next: Category[]) => {
		const params = new URLSearchParams(searchParams.toString());
		params.set(CAT_PARAM, next.join(","));
		router.replace(`${pathname}?${params.toString()}`);
	};

	return (
		<main className="min-h-screen pb-10">
			<BlurNav title="흡연구역" back={{ href: "/", label: "홈" }} />

			{spots !== null && spots.length === 0 && regionCount !== null ? (
				<CoverageBanner regionCount={regionCount} />
			) : null}

			<div className="flex items-center gap-2 px-5 pt-3">
				{/* Display-only — search behavior is wired in Cycle 2. */}
				<div className="flex h-[38px] flex-1 items-center gap-2 rounded-[10px] bg-fill-tertiary px-3">
					<Search size={16} strokeWidth={2} className="text-label-secondary" />
					<span className="text-[16px] text-label-secondary">
						이름, 주소로 검색
					</span>
				</div>
				<button
					type="button"
					onClick={() => setFilterOpen((open) => !open)}
					className="flex h-[38px] shrink-0 items-center gap-1 rounded-[10px] bg-fill-tertiary px-3 text-[15px] font-medium text-label-primary active:opacity-70"
				>
					<SlidersHorizontal size={16} strokeWidth={2} />
					필터
				</button>
			</div>

			{filterOpen ? (
				<FilterPanel
					categories={toggledCategories}
					onChange={handleCategoriesChange}
				/>
			) : null}

			<div className="px-5 pt-3">
				<MapPlaceholder />
			</div>

			<div className="mt-1 px-5">
				{spots === null ? null : spots.length === 0 ? (
					<div className="mt-8 text-center">
						<p className="text-[15.5px] text-label-secondary">
							주변 1km 안에 등록된 흡연구역이 없어요.
						</p>
						<p className="mt-1 text-[13px] text-label-tertiary">
							이 지역은 아직 데이터가 없을 수 있습니다.
						</p>
					</div>
				) : (
					spots.map((spot) => <SpotRow key={spot.id} spot={spot} />)
				)}
			</div>
		</main>
	);
};

const SmokingPage = () => (
	<Suspense fallback={null}>
		<SmokingScreen />
	</Suspense>
);

export default SmokingPage;
