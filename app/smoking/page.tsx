"use client";

import { SlidersHorizontal } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
	Suspense,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { BlurNav } from "@/components/shell/BlurNav";
import { CoverageBanner } from "@/components/smoking/CoverageBanner";
import { FilterPanel } from "@/components/smoking/FilterPanel";
import { SmokingMap } from "@/components/smoking/SmokingMap";
import { SpotDetailSheet } from "@/components/smoking/SpotDetailSheet";
import { SpotRow } from "@/components/smoking/SpotRow";
import { SpotSearch } from "@/components/smoking/SpotSearch";
import { getStore, type SpotStore } from "@/lib/smoking/store";
import {
	type Category,
	DEFAULT_CATEGORIES,
	FILTERABLE_CATEGORIES,
	type Spot,
	type SpotWithDistance,
} from "@/lib/smoking/types";

const CAT_PARAM = "cat";

/** 서울시청 — kit SPEC §3-1 silent fallback when geolocation is unavailable
 * or denied (never treated as an error). */
const SEOUL_CITY_HALL = { lat: 37.5665, lng: 126.978 };

/**
 * Nearby search shows everything within 2km of the origin (product decision:
 * "2km 반경으로만"), widening past that only when 2km turns up nothing
 * (sparse/rural areas) so the list/map are never needlessly empty — still
 * nearest-first, capped at NEARBY_MAX. The mock dataset's synthetic
 * coordinates (lib/smoking/geocode.ts, used in dev/E2E) rely on the wider
 * tiers to surface anything at all.
 */
const RADIUS_LADDER_M = [2000, 5000, 10000, 30000, 100000];

/** Hard cap on rendered rows. A far-off origin widening all the way to the
 * 100km tier could otherwise dump a large fraction of the whole dataset
 * into one unpaginated list — nearest-first order is kept, just truncated. */
const NEARBY_MAX = 50;

const DEFAULT_TOGGLED_CATEGORIES = DEFAULT_CATEGORIES.filter((category) =>
	FILTERABLE_CATEGORIES.includes(category),
);

/** Every category, indoor included — used only to answer "is there
 * anything here at all" for `CoverageBanner`, independent of the user's
 * active filter (see the coverage-vs-filter split in the load effect). */
const ALL_CATEGORIES: Category[] = [...FILTERABLE_CATEGORIES, "unspecified"];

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
	// Real geolocated position — drives the "내 위치" marker. Distinct from
	// `origin`: origin falls back to 서울시청 (and can be moved by an address
	// search) so the list still works, but the my-location dot must only show
	// where the device actually is, so it stays null when location is denied.
	const [myLocation, setMyLocation] = useState<{
		lat: number;
		lng: number;
	} | null>(null);
	const [spots, setSpots] = useState<SpotWithDistance[] | null>(null);
	const [hasNearbyCoverage, setHasNearbyCoverage] = useState<boolean | null>(
		null,
	);
	const [regionCount, setRegionCount] = useState<number | null>(null);
	const [loadError, setLoadError] = useState(false);
	const [filterOpen, setFilterOpen] = useState(false);
	const [selectedSpot, setSelectedSpot] = useState<Spot | null>(null);
	// Guards against an older, slow load "winning" over a newer one (e.g. the
	// filter changes again, or retry is pressed, before the previous load
	// resolves) — the previous run's callback recognizes it's stale and
	// skips setState instead of racing.
	const latestRequestRef = useRef(0);
	// The row/search-result that opened the currently-open sheet, so focus
	// can return to it on close. Captured here — *before* `setSelectedSpot`
	// marks the list wrapper `inert` below — because `inert` blurs its
	// subtree immediately; reading `document.activeElement` any later (e.g.
	// inside SpotDetailSheet's own effect) would only ever see the blurred
	// result, `<body>`.
	const triggerRef = useRef<HTMLElement | null>(null);
	// Fallback focus target for the search-result-trigger case: selecting a
	// result clears SpotSearch's `results` in the same commit that opens the
	// sheet, unmounting the result row — by close time `triggerRef.current`
	// is a detached node that silently no-ops `.focus()`. The search input
	// itself stays mounted throughout, so it's the fallback landing spot.
	const searchInputRef = useRef<HTMLInputElement>(null);

	// Origin resolution: current position if granted, silent 서울시청
	// fallback otherwise (kit SPEC §3-1) — runs once on mount.
	useEffect(() => {
		if (!("geolocation" in navigator)) {
			setOrigin(SEOUL_CITY_HALL);
			return;
		}
		navigator.geolocation.getCurrentPosition(
			(position) => {
				const coords = {
					lat: position.coords.latitude,
					lng: position.coords.longitude,
				};
				setOrigin(coords);
				setMyLocation(coords); // real position — pin it on the map
			},
			() => setOrigin(SEOUL_CITY_HALL), // denied/unavailable — never an error
		);
	}, []);

	// `catParam === null` (no ?cat= at all) means "use the defaults"; an
	// explicit `?cat=` with an empty value means the user turned every
	// toggle off, which must round-trip as "nothing selected" rather than
	// silently falling back to the defaults — a bare `catParam ? ... :
	// DEFAULT` would treat `""` as falsy and do exactly that, discarding an
	// explicit all-off choice on reload/share.
	const catParam = searchParams.get(CAT_PARAM);
	const toggledCategories = useMemo<Category[]>(() => {
		if (catParam === null) {
			return DEFAULT_TOGGLED_CATEGORIES;
		}
		const selected = catParam.split(",");
		return FILTERABLE_CATEGORIES.filter((category) =>
			selected.includes(category),
		);
	}, [catParam]);

	// Spots + coverage load once the origin is known, or whenever the filter
	// selection changes (and again on retry, after a failure). `getStore()`/
	// its methods are async and fetch `/data/smoking_areas.json`
	// client-side — never called during render.
	//
	// Runs two independent nearby searches: one under the active filter
	// (the rendered list) and one under every category, indoor included
	// (`hasNearbyCoverage`, driving CoverageBanner). Keeping them independent
	// means narrowing the filter down to e.g. "indoor only" and finding
	// nothing can't make CoverageBanner claim a coverage gap that isn't
	// real — that's a genuinely different situation from "this area just
	// has no data at all", and the two must not be conflated into the same
	// signal.
	const loadSpots = useCallback(async () => {
		if (!origin) {
			return;
		}
		const requestId = latestRequestRef.current + 1;
		latestRequestRef.current = requestId;
		setLoadError(false);
		try {
			const store = await getStore();
			const [filteredResult, allCategoriesResult, regions] = await Promise.all([
				nearbyWidening(store, origin, [...toggledCategories, "unspecified"]),
				nearbyWidening(store, origin, ALL_CATEGORIES),
				store.byRegion(),
			]);
			if (latestRequestRef.current !== requestId) {
				return; // superseded by a newer load
			}
			setSpots(filteredResult.slice(0, NEARBY_MAX));
			setHasNearbyCoverage(allCategoriesResult.length > 0);
			setRegionCount(regions.length);
		} catch {
			if (latestRequestRef.current === requestId) {
				setLoadError(true);
			}
		}
	}, [origin, toggledCategories]);

	useEffect(() => {
		loadSpots();
	}, [loadSpots]);

	// Runs after the sheet-closed render has committed (not synchronously
	// inside the close handler, which fires before React re-renders) — by
	// then `selectedSpot === null` means the list wrapper is no longer
	// `inert`, so the trigger can actually receive focus again.
	useEffect(() => {
		if (selectedSpot !== null) {
			return;
		}
		const trigger = triggerRef.current;
		if (trigger === null) {
			return; // no sheet has been opened this session — nothing to restore
		}
		if (trigger.isConnected) {
			trigger.focus();
		} else {
			// The trigger was a search-result row, which SpotSearch unmounts as
			// part of selecting it (see `searchInputRef`'s comment above).
			searchInputRef.current?.focus();
		}
	}, [selectedSpot]);

	const handleSelectSpot = (spot: Spot) => {
		triggerRef.current = document.activeElement as HTMLElement | null;
		setSelectedSpot(spot);
	};

	const handleCategoriesChange = (next: Category[]) => {
		const params = new URLSearchParams(searchParams.toString());
		params.set(CAT_PARAM, next.join(","));
		router.replace(`${pathname}?${params.toString()}`);
	};

	return (
		<main className="min-h-screen pb-10">
			{/* Everything the sheet sits *over* lives in this wrapper, not
			    `<main>` itself — `SpotDetailSheet` renders as `<main>`'s last
			    child, so making `<main>` inert would disable the sheet too.
			    Marking just this wrapper `inert` while the sheet is open removes
			    it from the tab order and the accessibility tree, so Tab/Shift+Tab
			    can't leave the sheet and assistive tech doesn't see stale
			    background content underneath it. */}
			<div inert={selectedSpot !== null}>
				<BlurNav title="흡연구역" back={{ href: "/", label: "홈" }} />

				{!loadError && hasNearbyCoverage === false && regionCount !== null ? (
					<CoverageBanner regionCount={regionCount} />
				) : null}

				<div className="flex items-center gap-2 px-5 pt-3">
					<SpotSearch
						ref={searchInputRef}
						onSelect={handleSelectSpot}
						onRelocate={(coords) => setOrigin(coords)}
					/>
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
					<SmokingMap
						center={origin ?? SEOUL_CITY_HALL}
						myLocation={myLocation}
						spots={spots ?? []}
						onSelectSpot={handleSelectSpot}
					/>
				</div>

				<div className="mt-1 px-5">
					{loadError ? (
						<div className="mt-8 text-center">
							<p className="text-[15.5px] text-label-secondary">
								데이터를 불러오지 못했어요.
							</p>
							<p className="mt-1 text-[13px] text-label-tertiary">
								잠시 후 다시 시도해 주세요.
							</p>
							<button
								type="button"
								onClick={loadSpots}
								className="mt-3 rounded-btn bg-blue-wash px-4 py-2 text-[15px] font-medium text-tint-blue active:opacity-70"
							>
								다시 시도
							</button>
						</div>
					) : spots === null ? null : spots.length === 0 ? (
						// hasNearbyCoverage is guaranteed true here whenever the area
						// genuinely has no data — that case renders CoverageBanner
						// above instead (never both at once, see its condition).
						hasNearbyCoverage ? (
							<div className="mt-8 text-center">
								<p className="text-[15.5px] text-label-secondary">
									주변에 등록된 흡연구역이 없어요.
								</p>
								<p className="mt-1 text-[13px] text-label-tertiary">
									이 지역은 아직 데이터가 없을 수 있습니다.
								</p>
							</div>
						) : null
					) : (
						spots.map((spot) => (
							<SpotRow key={spot.id} spot={spot} onSelect={handleSelectSpot} />
						))
					)}
				</div>
			</div>

			<SpotDetailSheet
				key={selectedSpot?.id ?? "closed"}
				spot={selectedSpot}
				onClose={() => setSelectedSpot(null)}
			/>
		</main>
	);
};

const SmokingPage = () => (
	<Suspense fallback={null}>
		<SmokingScreen />
	</Suspense>
);

export default SmokingPage;
