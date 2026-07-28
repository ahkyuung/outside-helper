"use client";

import { Navigation, X } from "lucide-react";
import type { MouseEvent } from "react";
import { useEffect, useRef, useState } from "react";
import {
	CATEGORY_LABEL,
	FACILITY_FORM_LABEL,
	type Spot,
} from "@/lib/smoking/types";
import { cn } from "@/lib/utils";

interface SpotDetailSheetProps {
	spot: Spot | null;
	onClose: () => void;
}

const COPY_FEEDBACK_MS = 1600;
const STALE_YEARS = 2;
/** Grace period before falling back to the web map — kit SPEC §3-2 "앱이
 * 없으면 웹 지도로 폴백". Long enough that a real app-switch (nmap:// handed
 * off to 네이버 지도) has visibly backgrounded the tab by then. */
const APP_HANDOFF_GRACE_MS = 1200;

/** `Date` → local `"YYYY-MM-DD"`, so it can be compared lexicographically
 * against a bare date-only ISO string without ever parsing that string
 * through `new Date(...)` — `new Date("2022-01-01")` parses as UTC
 * midnight, so reading it back with local getters (e.g. `getFullYear()`)
 * silently shifts by a day/year in timezones behind UTC. */
const toIsoDateString = (date: Date): string => {
	const year = date.getFullYear();
	const month = String(date.getMonth() + 1).padStart(2, "0");
	const day = String(date.getDate()).padStart(2, "0");
	return `${year}-${month}-${day}`;
};

/** kit SPEC §3-2 "신뢰도 문구": true once `referenceDateIso` is 2+ calendar
 * years old relative to now. String comparison (see `toIsoDateString`)
 * avoids the UTC/local skew a `new Date(referenceDateIso)` round-trip would
 * introduce. `null` (no reference date on record — sql/001_schema.sql's
 * `source_reference_date` is nullable) is never stale — there's nothing to
 * warn about without a date to compare. */
const isStaleReference = (referenceDateIso: string | null): boolean => {
	if (referenceDateIso === null) {
		return false;
	}
	const cutoff = new Date();
	cutoff.setFullYear(cutoff.getFullYear() - STALE_YEARS);
	return referenceDateIso <= toIsoDateString(cutoff);
};

/** A `Spot` known to have coordinates — narrowed by `hasCoords` below.
 * Mirrors `store.mock.ts`'s `GeocodedSpot`: `buildNaverAppUrl`/
 * `buildWebFallbackUrl` only ever run under that guard, so requiring
 * non-null `lat`/`lng` here makes the invariant compiler-enforced instead
 * of just "true by construction". */
type GeocodedSpot = Spot & { lat: number; lng: number };

const hasCoords = (spot: Spot): spot is GeocodedSpot =>
	spot.lat !== null && spot.lng !== null;

/** kit SPEC §3-2 "길찾기 버튼" — built by hand (not URLSearchParams) so the
 * query string matches the spec's exact shape, including `encodeURIComponent`
 * for `dname` rather than form-encoding. */
const buildNaverAppUrl = (spot: GeocodedSpot): string =>
	`nmap://route/walk?dlat=${spot.lat}&dlng=${spot.lng}&dname=${encodeURIComponent(spot.name)}&appname=outside-helper`;

/**
 * Web fallback for when 네이버 지도 isn't installed. Google's documented
 * Maps URL scheme needs no app or API key and resolves everywhere, unlike
 * 네이버 지도's web directions URL, which isn't a stable public format —
 * good enough for a fallback that only fires when the native app is absent.
 */
const buildWebFallbackUrl = (spot: GeocodedSpot): string =>
	`https://www.google.com/maps/dir/?api=1&destination=${spot.lat},${spot.lng}&travelmode=walking`;

/**
 * Bottom sheet showing one spot's full detail — smoking-guidelines.md §3.5 /
 * kit SPEC §3-2. Rendered over the list (no map behind it in the mock), so a
 * standard fixed-position sheet + tap-outside-to-close backdrop is enough —
 * no map needs to stay visible underneath.
 *
 * The caller keys this component by `spot?.id` (app/smoking/page.tsx) so
 * opening a different spot remounts it fresh — otherwise this component's
 * own instance never unmounts (it just returns `null` while closed), and the
 * `copied` state below would silently carry a stale "복사됨" into the next
 * spot's sheet.
 */
export const SpotDetailSheet = ({ spot, onClose }: SpotDetailSheetProps) => {
	const [copied, setCopied] = useState(false);
	const closeButtonRef = useRef<HTMLButtonElement>(null);
	const isMountedRef = useRef(true);
	const onCloseRef = useRef(onClose);

	// Keeps onCloseRef current without putting `onClose` in the mount
	// effect's dependency array below — that effect must run once per spot
	// (see the keying note above), not on every parent re-render, which
	// would otherwise happen since the parent passes a fresh inline
	// `onClose` closure each render.
	useEffect(() => {
		onCloseRef.current = onClose;
	});

	// Focuses the sheet on open, closes on Escape, and flags the instance as
	// unmounted so pending timers below (the directions-fallback redirect, the
	// copy-feedback reset) never fire after the sheet itself is gone.
	// This instance only ever renders with a spot once — see the keying note
	// above — so gating on `spot` makes this effectively a mount/unmount
	// effect, run once, not on every render.
	//
	// Restoring focus to whatever opened the sheet is *not* this effect's
	// job: by the time this runs, the caller (app/smoking/page.tsx) has
	// already marked the row/search-result subtree `inert`, which blurs it
	// first — reading `document.activeElement` here would only ever capture
	// `<body>`. The caller stashes the real trigger element itself, before
	// going inert, and restores focus to it on close.
	useEffect(() => {
		if (!spot) {
			return;
		}
		closeButtonRef.current?.focus();

		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape") {
				onCloseRef.current();
			}
		};
		document.addEventListener("keydown", handleKeyDown);

		return () => {
			isMountedRef.current = false;
			document.removeEventListener("keydown", handleKeyDown);
		};
	}, [spot]);

	if (!spot) {
		return null;
	}

	const metaLine = [
		CATEGORY_LABEL[spot.category],
		spot.area_sqm !== null ? `${spot.area_sqm}㎡` : null,
		spot.facility_form ? FACILITY_FORM_LABEL[spot.facility_form] : null,
		spot.unit_count !== null ? `${spot.unit_count}개소` : null,
	]
		.filter((part): part is string => part !== null)
		.join(" · ");
	const referenceDate = spot.source.reference_date;
	const stale = isStaleReference(referenceDate);
	// Read the year straight out of the "YYYY-MM-DD" string rather than via
	// `new Date(...).getFullYear()` — see `toIsoDateString`'s comment. `null`
	// when the record has no reference date (see `SpotSource.reference_date`).
	const referenceYear =
		referenceDate !== null ? Number(referenceDate.slice(0, 4)) : null;

	const handleCopyAddress = async () => {
		try {
			await navigator.clipboard.writeText(spot.address.display);
		} catch {
			// Clipboard API unavailable/blocked (insecure context, denied
			// permission, …) — still show the tap feedback below; a copy that
			// silently didn't happen isn't destructive to anything.
		}
		setCopied(true);
		window.setTimeout(() => {
			if (isMountedRef.current) {
				setCopied(false);
			}
		}, COPY_FEEDBACK_MS);
	};

	/** Only ever called with a coordinate-bearing spot — the anchor that uses
	 * this is gated on `hasCoords(spot)` below, which narrows `spot` to
	 * `GeocodedSpot` in that branch. */
	const handleDirectionsClick =
		(geocodedSpot: GeocodedSpot) => (_event: MouseEvent<HTMLAnchorElement>) => {
			// The nmap:// href fires immediately. If 네이버 지도 isn't installed,
			// the browser silently no-ops and the tab stays foregrounded — after
			// a grace period, redirect to the web fallback. If the app *did*
			// open, the tab is backgrounded (`document.hidden`) and this is a
			// no-op.
			window.setTimeout(() => {
				if (!isMountedRef.current) {
					return; // sheet was closed/replaced before the grace period elapsed
				}
				if (!document.hidden) {
					window.location.href = buildWebFallbackUrl(geocodedSpot);
				}
			}, APP_HANDOFF_GRACE_MS);
		};

	return (
		<>
			<button
				type="button"
				aria-label="닫기"
				onClick={onClose}
				className="fixed inset-0 z-20 cursor-default bg-black/30"
			/>
			<div
				data-testid="spot-detail-sheet"
				role="dialog"
				aria-modal="true"
				aria-label={spot.name}
				className="fixed inset-x-0 bottom-0 z-30 max-h-[85vh] overflow-y-auto rounded-t-[14px] bg-[rgba(249,249,249,.96)] px-5 pb-8 pt-2 shadow-[0_-4px_20px_rgba(0,0,0,.09)] backdrop-blur-2xl"
			>
				<div className="mx-auto mb-3 h-[5px] w-9 rounded-[3px] bg-[rgba(60,60,67,.22)]" />
				<button
					ref={closeButtonRef}
					type="button"
					onClick={onClose}
					aria-label="닫기"
					className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-fill-tertiary text-label-secondary active:opacity-70"
				>
					<X size={16} strokeWidth={2} />
				</button>

				<h2 className="pr-10 text-[26px] font-bold leading-tight tracking-[-0.025em] text-label-primary">
					{spot.name}
				</h2>
				{spot.aka && spot.aka.length > 0 ? (
					<p className="mt-1 text-[14px] text-label-secondary">
						다른 이름: {spot.aka.join(", ")}
					</p>
				) : null}
				<p className="mt-2 text-[14.5px] text-label-secondary">{metaLine}</p>
				{spot.category === "indoor_smoking_room" ? (
					<p className="mt-1 text-[13px] text-label-secondary">
						해당 업소 이용 시에만 사용할 수 있습니다.
					</p>
				) : null}

				<div className="mt-4 rounded-card bg-white px-4 py-3">
					<button
						type="button"
						data-testid="spot-address"
						onClick={handleCopyAddress}
						className="flex w-full items-center justify-between gap-3 text-left"
					>
						<span className="text-[15.5px] text-label-primary">
							{spot.address.display}
						</span>
						<span
							className={cn(
								"shrink-0 rounded-pill px-2.5 py-1 text-[12.5px] font-medium",
								copied
									? "bg-green-wash text-green-text"
									: "bg-blue-wash text-tint-blue",
							)}
						>
							{copied ? "복사됨" : "복사"}
						</span>
					</button>
					{spot.detail ? (
						<p className="mt-1.5 text-[13px] text-label-secondary">
							{spot.detail}
						</p>
					) : null}
				</div>
				{spot.geocode_status === "geocoded" ? (
					<p className="mt-1.5 text-[12.5px] text-label-tertiary">
						주소를 기준으로 추정한 위치입니다.
					</p>
				) : null}

				{spot.operator ? (
					<p className="mt-3 text-[13.5px] text-label-secondary">
						관리: {spot.operator}
					</p>
				) : null}
				{/* No reference date on record (nullable in sql/001_schema.sql,
				    uneven across the kit dataset) — render nothing rather than a
				    blank "정보 기준일: " line or a stale-warning computed from
				    nothing. */}
				{referenceDate !== null ? (
					<>
						<p className="mt-1 text-[13.5px] text-label-secondary">
							정보 기준일: {referenceDate}
						</p>
						{stale ? (
							<p className="mt-1 text-[13px] text-orange-text">
								{referenceYear}년 기준 정보입니다. 현재는 운영하지 않을 수
								있어요.
							</p>
						) : null}
					</>
				) : null}

				{hasCoords(spot) ? (
					<a
						href={buildNaverAppUrl(spot)}
						onClick={handleDirectionsClick(spot)}
						className="mt-5 flex h-[50px] w-full items-center justify-center gap-2 rounded-btn bg-tint-blue text-[17px] font-semibold text-white active:opacity-80"
					>
						<Navigation size={18} strokeWidth={1.8} />
						길찾기
					</a>
				) : null}
			</div>
		</>
	);
};
