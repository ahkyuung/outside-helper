"use client";

import { notFound } from "next/navigation";
import { Suspense, use, useEffect, useState } from "react";
import { PresetForm } from "@/components/timer/PresetForm";
import { getStore } from "@/lib/timer/store";
import type { Preset } from "@/lib/timer/types";

interface EditPresetPageProps {
	params: Promise<{ id: string }>;
}

/**
 * 프리셋 편집 (`/timer/[id]/edit`) — timer-guidelines.md §4.2. `params` is a
 * route-level dynamic value, so with `cacheComponents` (next.config.ts)
 * reading it has to happen behind a `<Suspense>` boundary — otherwise the
 * build fails with "Uncached data was accessed outside of <Suspense>". The
 * actual `use(params)` + store lookup lives in `EditPresetContent` below;
 * this default export is just the boundary.
 */
const EditPresetPage = ({ params }: EditPresetPageProps) => (
	<Suspense fallback={null}>
		<EditPresetContent params={params} />
	</Suspense>
);

/**
 * Client Component: the PresetStore is localStorage-backed (same constraint
 * as `/timer` in Cycle 1), so the lookup can't happen in a Server Component.
 * `preset` starts `undefined` (loading) so the pre-hydration render matches
 * the server-rendered shell; the effect resolves it to the stored preset or
 * `null` (unknown id). `notFound()` is called from the render body — not
 * from inside the effect — since throwing during render is the well-defined
 * place for Next's nearest not-found boundary to catch it.
 */
const EditPresetContent = ({ params }: EditPresetPageProps) => {
	const { id } = use(params);
	const [preset, setPreset] = useState<Preset | null | undefined>(undefined);

	useEffect(() => {
		setPreset(getStore().get(id));
	}, [id]);

	if (preset === undefined) {
		return null;
	}
	if (preset === null) {
		notFound();
	}

	return <PresetForm preset={preset} />;
};

export default EditPresetPage;
