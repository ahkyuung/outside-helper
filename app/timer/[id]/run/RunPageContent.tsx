"use client";

import { notFound } from "next/navigation";
import { use, useEffect, useState } from "react";
import { RunScreen } from "@/components/timer/RunScreen";
import { getStore } from "@/lib/timer/store";
import type { Preset } from "@/lib/timer/types";

interface RunPageContentProps {
	params: Promise<{ id: string }>;
}

/**
 * Client Component: same constraint as the Cycle 2 edit page split — the
 * PresetStore is localStorage-backed, so the lookup can't happen in a Server
 * Component. `preset` starts `undefined` (loading) so the pre-hydration
 * render matches the server-rendered shell; the effect resolves it to the
 * stored preset or `null` (unknown id), and `notFound()` is called from the
 * render body once it resolves — throwing during render is the well-defined
 * place for Next's nearest not-found boundary to catch it.
 */
export const RunPageContent = ({ params }: RunPageContentProps) => {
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

	return <RunScreen preset={preset} />;
};
