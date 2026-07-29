"use client";

import { useEffect } from "react";

interface SmokingErrorProps {
	error: Error & { digest?: string };
	reset: () => void;
}

/**
 * Route-level error boundary for /smoking. Catches any render throw in the
 * subtree below (list, search, sheet) — e.g. an unexpected null shape from
 * the data layer once a real seam (store.supabase.ts, mockGeocode) is wired
 * — so the page degrades to a retry card instead of Next.js's default error
 * screen. Distinct from `loadSpots`'s own try/catch in page.tsx: that only
 * covers the data fetch itself, not a subsequent render throw.
 *
 * Styled like this feature's other empty-state cards (the load-error block
 * in page.tsx, CoverageBanner) rather than introducing new copy/visual
 * conventions.
 */
const SmokingError = ({ error, reset }: SmokingErrorProps) => {
	// No error-reporting service wired up yet (mock-now feature) — logging is
	// the only observability this boundary can offer for now.
	useEffect(() => {
		console.error(error);
	}, [error]);

	return (
		<main className="flex min-h-screen flex-col items-center justify-center gap-3 px-8 text-center">
			<p className="text-[15.5px] text-label-secondary">문제가 발생했어요.</p>
			<p className="text-[13px] text-label-tertiary">
				잠시 후 다시 시도해 주세요.
			</p>
			<button
				type="button"
				onClick={reset}
				className="mt-3 rounded-btn bg-blue-wash px-4 py-2 text-[15px] font-medium text-tint-blue active:opacity-70"
			>
				다시 시도
			</button>
		</main>
	);
};

export default SmokingError;
