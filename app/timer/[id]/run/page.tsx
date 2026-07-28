import { Suspense } from "react";
import { RunPageContent } from "./RunPageContent";

interface RunPageProps {
	params: Promise<{ id: string }>;
}

/**
 * 실행 화면 (`/timer/[id]/run`) — timer-guidelines.md §4.3. Mirrors the
 * Cycle 2 edit-page split: `params` is a route-level dynamic value, so with
 * `cacheComponents` (next.config.ts) reading it has to happen behind a
 * `<Suspense>` boundary — otherwise the build fails with "Uncached data was
 * accessed outside of <Suspense>".
 *
 * This default export stays a plain Server Component (no `"use client"`) —
 * it only composes the Suspense boundary. The actual `use(params)` +
 * localStorage lookup lives in `RunPageContent`, which is where the client
 * boundary belongs.
 */
const RunPage = ({ params }: RunPageProps) => (
	<Suspense fallback={null}>
		<RunPageContent params={params} />
	</Suspense>
);

export default RunPage;
