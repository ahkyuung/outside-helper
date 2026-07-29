"use client";

import { useEffect, useRef, useState } from "react";
import { type KakaoMaps, loadKakaoMaps } from "@/lib/kakao-map";
import type { Spot, SpotWithDistance } from "@/lib/smoking/types";
import { MapPlaceholder } from "./MapPlaceholder";

interface SmokingMapProps {
	center: { lat: number; lng: number };
	/** Real device position, pinned with a blue "내 위치" dot; null when unknown. */
	myLocation: { lat: number; lng: number } | null;
	spots: SpotWithDistance[];
	onSelectSpot: (spot: Spot) => void;
}

/**
 * Kakao map of nearby 흡연구역 — replaces MapPlaceholder once the Kakao Maps
 * SDK is wired. Renders one marker per spot; tapping a marker shows a small
 * name tooltip, and tapping the tooltip opens the full detail sheet.
 *
 * Falls back to the honest MapPlaceholder when NEXT_PUBLIC_KAKAO_JS_KEY isn't
 * set (local dev / E2E have no JS key), so those paths keep working unchanged.
 * The env var is inlined at build time, so this branch is decided per-build.
 */
export const SmokingMap = (props: SmokingMapProps) => {
	if (!process.env.NEXT_PUBLIC_KAKAO_JS_KEY) {
		return <MapPlaceholder />;
	}
	return <KakaoMap {...props} />;
};

const MAP_LEVEL = 6; // Kakao zoom: lower = closer; 6 shows roughly the ~2km area.

const KakaoMap = ({
	center,
	myLocation,
	spots,
	onSelectSpot,
}: SmokingMapProps) => {
	const containerRef = useRef<HTMLDivElement>(null);
	const mapRef = useRef<KakaoMaps | null>(null);
	const mapsRef = useRef<KakaoMaps | null>(null);
	const overlaysRef = useRef<KakaoMaps[]>([]);
	const myOverlayRef = useRef<KakaoMaps | null>(null);
	// Keep the latest onSelectSpot without making it a marker-effect dependency —
	// the page recreates the handler each render, and rebuilding every marker on
	// each render would drop any open tooltip and thrash the map.
	const onSelectRef = useRef(onSelectSpot);
	onSelectRef.current = onSelectSpot;
	const [failed, setFailed] = useState(false);
	// Flips true once the map instance exists. The marker/recenter effects gate
	// on it AND list it as a dependency, so they re-run when the SDK finishes
	// loading — otherwise spots that arrived before the (async) map was ready
	// would never get drawn.
	const [ready, setReady] = useState(false);

	// Initialise the map once.
	// biome-ignore lint/correctness/useExhaustiveDependencies: init once; the recenter effect below handles center changes, so init must not re-run on them.
	useEffect(() => {
		let cancelled = false;
		loadKakaoMaps()
			.then((maps) => {
				if (cancelled || !containerRef.current) {
					return;
				}
				mapsRef.current = maps;
				const map = new maps.Map(containerRef.current, {
					center: new maps.LatLng(center.lat, center.lng),
					level: MAP_LEVEL,
				});
				// Pin the view to the ~2km origin: no free panning, and cap zoom-OUT
				// at the 2km level (setMaxLevel) while leaving zoom-IN unlimited.
				// Recentering still happens programmatically (recenter effect below)
				// when the origin changes — geolocation resolving or an address search.
				map.setDraggable(false);
				map.setMaxLevel(MAP_LEVEL);
				mapRef.current = map;
				setReady(true);
			})
			.catch(() => setFailed(true));
		return () => {
			cancelled = true;
		};
	}, []);

	// Recenter when the origin resolves/changes (geolocation arrives after mount).
	useEffect(() => {
		const maps = mapsRef.current;
		if (ready && maps && mapRef.current) {
			mapRef.current.setCenter(new maps.LatLng(center.lat, center.lng));
		}
	}, [ready, center.lat, center.lng]);

	// "내 위치" blue dot — kept in its own overlay so it's independent of the
	// spot markers (which get cleared/redrawn whenever the spot list changes).
	useEffect(() => {
		const maps = mapsRef.current;
		const map = mapRef.current;
		myOverlayRef.current?.setMap(null);
		myOverlayRef.current = null;
		if (!ready || !maps || !map || !myLocation) {
			return;
		}
		// Prominent "you are here": a solid blue dot with a white ring plus an
		// expanding, fading halo (Web Animations API — no external CSS) so it
		// stands out clearly against the map and the spot markers.
		const wrap = document.createElement("div");
		wrap.setAttribute("aria-label", "내 위치");
		wrap.style.cssText = "position:relative;width:40px;height:40px;";
		const halo = document.createElement("div");
		halo.style.cssText =
			"position:absolute;top:50%;left:50%;width:40px;height:40px;margin:-20px 0 0 -20px;border-radius:9999px;background:rgba(0,122,255,.30);";
		const dot = document.createElement("div");
		dot.style.cssText =
			"position:absolute;top:50%;left:50%;width:20px;height:20px;margin:-10px 0 0 -10px;border-radius:9999px;background:#007aff;border:3px solid #fff;box-shadow:0 0 0 1.5px rgba(0,0,0,.18),0 2px 8px rgba(0,0,0,.45);";
		wrap.append(halo, dot);
		const overlay = new maps.CustomOverlay({
			position: new maps.LatLng(myLocation.lat, myLocation.lng),
			content: wrap,
			xAnchor: 0.5,
			yAnchor: 0.5,
			zIndex: 6,
		});
		overlay.setMap(map);
		halo.animate(
			[
				{ transform: "scale(0.5)", opacity: 0.7 },
				{ transform: "scale(1.6)", opacity: 0 },
			],
			{
				duration: 1800,
				iterations: Number.POSITIVE_INFINITY,
				easing: "ease-out",
			},
		);
		myOverlayRef.current = overlay;
	}, [ready, myLocation]);

	// (Re)draw markers + tooltips whenever the spot set changes.
	useEffect(() => {
		const maps = mapsRef.current;
		const map = mapRef.current;
		if (!ready || !maps || !map) {
			return;
		}
		for (const overlay of overlaysRef.current) {
			overlay.setMap(null);
		}
		overlaysRef.current = [];
		let openTooltip: KakaoMaps | null = null;

		for (const spot of spots) {
			if (spot.lat == null || spot.lng == null) {
				continue;
			}
			const position = new maps.LatLng(spot.lat, spot.lng);
			const marker = new maps.Marker({ position, map });

			const bubble = document.createElement("div");
			bubble.textContent = spot.name;
			bubble.style.cssText =
				"transform:translateY(-6px);max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;background:#fff;color:#1c1c1e;font-size:12.5px;font-weight:600;padding:5px 9px;border-radius:8px;box-shadow:0 2px 8px rgba(0,0,0,.18);border:1px solid rgba(0,0,0,.06);cursor:pointer;";
			bubble.addEventListener("click", () => onSelectRef.current(spot));
			const tooltip = new maps.CustomOverlay({
				position,
				content: bubble,
				yAnchor: 1.35,
				clickable: true,
			});

			maps.event.addListener(marker, "click", () => {
				if (openTooltip) {
					openTooltip.setMap(null);
				}
				tooltip.setMap(map);
				openTooltip = tooltip;
			});

			overlaysRef.current.push(marker, tooltip);
		}

		return () => {
			for (const overlay of overlaysRef.current) {
				overlay.setMap(null);
			}
			overlaysRef.current = [];
		};
	}, [ready, spots]);

	if (failed) {
		return <MapPlaceholder />;
	}
	return <div ref={containerRef} className="h-full w-full bg-fill-tertiary" />;
};
