"use client";

import { Search } from "lucide-react";
import type { Ref } from "react";
import { useEffect, useId, useRef, useState } from "react";
import { getStore } from "@/lib/smoking/store";
import { CATEGORY_LABEL, type Spot } from "@/lib/smoking/types";

interface SpotSearchProps {
	onSelect: (spot: Spot) => void;
	/** Exposes the search `<input>` itself (React 19 ref-as-prop — no
	 * `forwardRef` needed) so the caller (app/smoking/page.tsx) has a stable,
	 * always-mounted focus target to fall back to when a search-result row
	 * was the sheet's trigger: selecting a result clears `results` in the
	 * same commit, unmounting that row, so restoring focus to it on close
	 * isn't possible — the input is the natural "you were searching"
	 * landing spot instead. */
	ref?: Ref<HTMLInputElement>;
}

const DEBOUNCE_MS = 300;

/**
 * Search field over `SpotStore.search` — smoking-guidelines.md §3.6 / kit
 * SPEC §3-4. Debounces 300ms after the last keystroke, then queries the
 * store (max 20 results per the store's own cap); selecting a result hands
 * the spot to the caller, which opens the same `SpotDetailSheet` a row tap
 * would.
 */
export const SpotSearch = ({ onSelect, ref }: SpotSearchProps) => {
	const [query, setQuery] = useState("");
	const [results, setResults] = useState<Spot[] | null>(null);
	const [searchError, setSearchError] = useState(false);
	// Guards against a slower, older search "winning" over a newer one that
	// resolves first — the same pattern loadSpots uses in app/smoking/page.tsx.
	const latestRequestRef = useRef(0);
	const containerRef = useRef<HTMLDivElement>(null);
	const resultsId = useId();
	// `role="listbox"` (and the combobox's `aria-expanded`) only ever applies
	// to the actual options case below — a container whose only child is a
	// `<p>` (the error/empty-results messages) has no `option` descendants,
	// which is invalid listbox markup. Those two states render as a plain
	// `role="status"` message instead, announced via the live region rather
	// than the listbox/aria-expanded pairing.
	const hasResultOptions = results !== null && results.length > 0;

	useEffect(() => {
		const trimmed = query.trim();
		// Clear immediately (not just after the debounce resolves) so a new
		// keystroke never briefly shows the *previous* query's results while
		// the new one is still debouncing/fetching.
		setResults(null);
		setSearchError(false);
		if (!trimmed) {
			return;
		}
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
				// Mirrors the try/catch + inline error state pattern
				// app/smoking/page.tsx's loadSpots uses for the same fetch.
				if (latestRequestRef.current === requestId) {
					setSearchError(true);
				}
			}
		}, DEBOUNCE_MS);
		return () => window.clearTimeout(timer);
	}, [query]);

	const handleSelect = (spot: Spot) => {
		onSelect(spot);
		setQuery("");
		setResults(null);
	};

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
					onBlur={(event) => {
						// Closes the results dropdown once focus leaves the whole
						// search widget (input or a result row) — `relatedTarget` is
						// null for non-focus-related blurs (e.g. a plain mouse click
						// outside), which `contains(null)` correctly treats as
						// "outside" too. Lives on the input (not the wrapping div)
						// since blur is about the element losing focus, and only an
						// inherently-interactive element gets that event without an
						// explicit ARIA role.
						if (!containerRef.current?.contains(event.relatedTarget)) {
							setResults(null);
						}
					}}
					placeholder="이름, 주소로 검색"
					aria-label="이름, 주소로 검색"
					role="combobox"
					aria-haspopup="listbox"
					aria-expanded={hasResultOptions}
					aria-controls={resultsId}
					className="w-full bg-transparent text-[16px] text-label-primary outline-none placeholder:text-label-secondary"
				/>
			</div>
			{searchError ? (
				<div
					id={resultsId}
					data-testid="search-results"
					role="status"
					className="absolute inset-x-0 top-[calc(100%+6px)] z-20 rounded-card bg-white shadow-[0_4px_20px_rgba(0,0,0,.12)]"
				>
					<p className="px-4 py-3 text-[14px] text-label-secondary">
						검색 중 문제가 발생했어요. 잠시 후 다시 시도해 주세요.
					</p>
				</div>
			) : results && !hasResultOptions ? (
				<div
					id={resultsId}
					data-testid="search-results"
					role="status"
					className="absolute inset-x-0 top-[calc(100%+6px)] z-20 rounded-card bg-white shadow-[0_4px_20px_rgba(0,0,0,.12)]"
				>
					<p className="px-4 py-3 text-[14px] text-label-secondary">
						검색 결과가 없습니다.
					</p>
				</div>
			) : results ? (
				<div
					id={resultsId}
					data-testid="search-results"
					role="listbox"
					aria-label="검색 결과"
					className="absolute inset-x-0 top-[calc(100%+6px)] z-20 max-h-[320px] overflow-y-auto rounded-card bg-white shadow-[0_4px_20px_rgba(0,0,0,.12)]"
				>
					{
						// TODO: arrow-key navigation between options (ArrowUp/Down to
						// move, Enter to select) isn't wired up — out of scope for now,
						// but a real listbox eventually needs it for keyboard-only use.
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
					}
				</div>
			) : null}
		</div>
	);
};
