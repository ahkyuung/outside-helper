"use client";

import { notFound } from "next/navigation";
import { use, useEffect, useState } from "react";
import { PresetForm } from "@/components/timer/PresetForm";
import { getStore } from "@/lib/timer/store";
import type { Preset } from "@/lib/timer/types";

interface EditPresetContentProps {
	params: Promise<{ id: string }>;
}

/**
 * Client Component: the PresetStore is localStorage-backed (same constraint
 * as `/timer` in Cycle 1), so the lookup can't happen in a Server Component.
 * `preset` starts `undefined` (loading) so the pre-hydration render matches
 * the server-rendered shell; the effect resolves it to the stored preset or
 * `null` (unknown id). `notFound()` is called from the render body — not
 * from inside the effect — since throwing during render is the well-defined
 * place for Next's nearest not-found boundary to catch it.
 *
 * `key={id}` on `PresetForm` forces a remount if `id` ever changes without
 * this component unmounting (e.g. a future in-place link between two edit
 * URLs) — otherwise `PresetForm`'s form state, seeded once on mount, would
 * keep showing the previous preset's data.
 */
export const EditPresetContent = ({ params }: EditPresetContentProps) => {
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

	return <PresetForm key={id} preset={preset} />;
};
