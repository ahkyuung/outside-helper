import { Suspense } from "react";
import { EditPresetContent } from "./EditPresetContent";

interface EditPresetPageProps {
	params: Promise<{ id: string }>;
}

/**
 * 프리셋 편집 (`/timer/[id]/edit`) — timer-guidelines.md §4.2. `params` is a
 * route-level dynamic value, so with `cacheComponents` (next.config.ts)
 * reading it has to happen behind a `<Suspense>` boundary — otherwise the
 * build fails with "Uncached data was accessed outside of <Suspense>".
 *
 * This default export stays a plain Server Component (no `"use client"`) —
 * it only composes the Suspense boundary. The actual `use(params)` +
 * localStorage lookup lives in `EditPresetContent`, which is where the
 * client boundary belongs.
 */
const EditPresetPage = ({ params }: EditPresetPageProps) => (
	<Suspense fallback={null}>
		<EditPresetContent params={params} />
	</Suspense>
);

export default EditPresetPage;
