"use client";

import { useRouter } from "next/navigation";

/**
 * "다시 시도" — meet-scheduler-guidelines.md §3.4's error state action. Needs
 * its own "use client" file (unlike the rest of `MidStationBanner`, an async
 * Server Component) purely for the `onClick`/`useRouter` this button needs;
 * `router.refresh()` re-runs `MidStationBanner`'s `getMidStation` read.
 */
export const MidStationRetryButton = () => {
	const router = useRouter();

	return (
		<button
			type="button"
			onClick={() => router.refresh()}
			className="self-start rounded-pill bg-blue-wash px-3 py-1.5 text-[13px] font-semibold text-tint-blue active:opacity-80"
		>
			다시 시도
		</button>
	);
};
