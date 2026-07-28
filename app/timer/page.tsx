"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BlurNav } from "@/components/shell/BlurNav";
import { PresetCard } from "@/components/timer/PresetCard";
import { getStore } from "@/lib/timer/store";
import type { Preset } from "@/lib/timer/types";

/**
 * 프리셋 목록 (`/timer`) — timer-guidelines.md §4.1. Client Component: the
 * PresetStore is localStorage-backed (lib/timer/store.ts), which doesn't
 * exist during server render. Presets start as `null` and are loaded inside
 * an effect (mount-only, so it never runs during server render) rather than
 * read synchronously in the render body — that keeps the server-rendered
 * HTML and the pre-hydration client render identical (both show the loading
 * state), avoiding a hydration mismatch.
 */
const TimerListPage = () => {
	const [presets, setPresets] = useState<Preset[] | null>(null);

	useEffect(() => {
		setPresets(getStore().list());
	}, []);

	const handleDeleted = (id: string) => {
		setPresets((prev) => prev?.filter((preset) => preset.id !== id) ?? prev);
	};

	return (
		<main className="min-h-screen pb-28">
			<BlurNav title="나갈 준비" back={{ href: "/", label: "홈" }} />
			<div className="flex flex-col gap-3 px-5 pt-4">
				{presets === null ? null : presets.length === 0 ? (
					<p className="mt-8 text-center text-[15.5px] text-label-secondary">
						아직 프리셋이 없습니다. 나갈 준비 단계를 추가해 보세요.
					</p>
				) : (
					presets.map((preset) => (
						<PresetCard
							key={preset.id}
							preset={preset}
							onDeleted={handleDeleted}
						/>
					))
				)}
			</div>
			<Link
				href="/timer/new"
				className="fixed inset-x-5 bottom-8 flex h-[52px] items-center justify-center rounded-btn bg-tint-blue text-[17px] font-semibold text-white active:opacity-80"
			>
				새 프리셋
			</Link>
		</main>
	);
};

export default TimerListPage;
