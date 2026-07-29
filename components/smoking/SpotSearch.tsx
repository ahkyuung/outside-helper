"use client";

import { MapPin, Search } from "lucide-react";
import type { Ref } from "react";
import { useEffect, useId, useRef, useState } from "react";
import { geocodeAddress } from "@/app/smoking/actions";
import { getStore } from "@/lib/smoking/store";
import { CATEGORY_LABEL, type Spot } from "@/lib/smoking/types";

interface SpotSearchProps {
	onSelect: (spot: Spot) => void;
	/** Move the nearby-search origin to a geocoded address the user typed —
	 * "treat this address as my location and show 5km around it". */
	onRelocate: (coords: { lat: number; lng: number }) => void;
	/** Exposes the search `<input>` (React 19 ref-as-prop) so the caller has a
	 * stable, always-mounted focus target to fall back to when a search-result
	 * row that opened the sheet gets unmounted on selection. */
	ref?: Ref<HTMLInputElement>;
}

const DEBOUNCE_MS = 300;

/**
 * Search field for the 흡연구역 screen. Two things a query can do:
 *  - jump to a matching spot in the dataset (`store.search`) → opens its sheet;
 *  - be read as an address (top "…주변 보기" option) → geocodes it and moves the
 *    nearby-search origin there (onRelocate).
 * Debounces the spot search 300ms; the relocate option fires on tap.
 */
export const SpotSearch = ({ onSelect, onRelocate, ref }: SpotSearchProps) => {
	const [query, setQuery] = useState("");
	const [results, setResults] = useState<Spot[] | null>(null);
	const [searchError, setSearchError] = useState(false);
	const [open, setOpen] = useState(false);
	const [relocating, setRelocating] = useState(false);
	const [relocateError, setRelocateError] = useState(false);
	// Guards against a slower, older search "winning" over a newer one.
	const latestRequestRef = useRef(0);
	const containerRef = useRef<HTMLDivElement>(null);
	const resultsId = useId();

	const trimmed = query.trim();

	useEffect(() => {
		// Clear immediately so a new keystroke never flashes the previous query's
		// results while the new one debounces.
		setResults(null);
		setSearchError(false);
		setRelocateError(false);
		if (!trimmed) {
			setOpen(false);
			return;
		}
		setOpen(true);
		const requestId = latestRequestRef.current + 1;
		latestRequestRef.current = requestId;
		const timer = window.setTimeout(async () => {
			try {
				const store = await getStore();
				const found = await store.search(trimmed);
				if (latestRequestRef.current === requestId) {
					setResults(found);
				}
			} catch {
				if (latestRequestRef.current === requestId) {
					setSearchError(true);
				}
			}
		}, DEBOUNCE_MS);
		return () => window.clearTimeout(timer);
	}, [trimmed]);

	const handleSelect = (spot: Spot) => {
		onSelect(spot);
		setQuery("");
		setOpen(false);
	};

	const handleRelocate = async () => {
		if (!trimmed || relocating) {
			return;
		}
		setRelocating(true);
		setRelocateError(false);
		try {
			const coords = await geocodeAddress(trimmed);
			if (coords) {
				onRelocate(coords);
				setQuery("");
				setOpen(false);
			} else {
				setRelocateError(true);
			}
		} catch {
			setRelocateError(true);
		} finally {
			setRelocating(false);
		}
	};

	const hasResults = results !== null && results.length > 0;

	return (
		<div ref={containerRef} className="relative flex-1">
			<div className="flex h-[38px] items-center gap-2 rounded-[10px] bg-fill-tertiary px-3">
				<Search
					size={16}
					strokeWidth={2}
					className="shrink-0 text-label-secondary"
				/>
				<input
					ref={ref}
					type="text"
					value={query}
					onChange={(event) => setQuery(event.target.value)}
					onFocus={() => {
						if (trimmed) {
							setOpen(true);
						}
					}}
					onBlur={(event) => {
						// Close once focus leaves the whole widget (input or a row).
						// relatedTarget is null for non-focus blurs, which
						// contains(null) correctly treats as "outside".
						if (!containerRef.current?.contains(event.relatedTarget)) {
							setOpen(false);
						}
					}}
					placeholder="이름, 주소로 검색"
					aria-label="이름, 주소로 검색"
					role="combobox"
					aria-haspopup="listbox"
					aria-expanded={open}
					aria-controls={resultsId}
					className="w-full bg-transparent text-[16px] text-label-primary outline-none placeholder:text-label-secondary"
				/>
			</div>
			{open ? (
				<div
					id={resultsId}
					data-testid="search-results"
					role="listbox"
					aria-label="검색 결과"
					className="absolute inset-x-0 top-[calc(100%+6px)] z-20 max-h-[360px] overflow-y-auto rounded-card bg-white shadow-[0_4px_20px_rgba(0,0,0,.12)]"
				>
					{/* Read the query as an address and move the search origin there. */}
					<button
						type="button"
						role="option"
						aria-selected="false"
						data-testid="search-relocate"
						onClick={handleRelocate}
						disabled={relocating}
						className="flex w-full items-center gap-2 border-b border-separator px-4 py-2.5 text-left active:opacity-70 disabled:opacity-50"
					>
						<MapPin
							size={16}
							strokeWidth={2}
							className="shrink-0 text-tint-blue"
						/>
						<span className="truncate text-[15px] text-label-primary">
							<span className="font-medium">{trimmed}</span> 주변 흡연구역 보기
						</span>
						{relocating ? (
							<span className="ml-auto shrink-0 text-[13px] text-label-tertiary">
								찾는 중…
							</span>
						) : null}
					</button>
					{relocateError ? (
						<p className="border-b border-separator px-4 py-2.5 text-[13.5px] text-label-secondary">
							해당 주소의 위치를 찾지 못했어요.
						</p>
					) : null}

					{searchError ? (
						<p className="px-4 py-3 text-[14px] text-label-secondary">
							검색 중 문제가 발생했어요. 잠시 후 다시 시도해 주세요.
						</p>
					) : results === null ? null : !hasResults ? (
						<p className="px-4 py-3 text-[14px] text-label-secondary">
							이름에 맞는 흡연구역이 없어요.
						</p>
					) : (
						results.map((spot) => (
							<button
								key={spot.id}
								type="button"
								role="option"
								aria-selected="false"
								data-testid="search-result-row"
								onClick={() => handleSelect(spot)}
								className="flex w-full flex-col gap-0.5 border-b border-separator px-4 py-2.5 text-left last:border-b-0 active:opacity-70"
							>
								<span
									data-testid="search-result-name"
									className="truncate text-[15px] font-medium text-label-primary"
								>
									{spot.name}
								</span>
								<span className="truncate text-[12.5px] text-label-secondary">
									{CATEGORY_LABEL[spot.category]} · {spot.address.display}
								</span>
							</button>
						))
					)}
				</div>
			) : null}
		</div>
	);
};
