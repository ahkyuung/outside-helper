"use client";

import { MoreHorizontal } from "lucide-react";
import Link from "next/link";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { clearRun, loadRun } from "@/lib/timer/runStorage";
import { getStore } from "@/lib/timer/store";
import type { Preset } from "@/lib/timer/types";

interface PresetCardMenuProps {
	preset: Preset;
	onDeleted: (id: string) => void;
}

/**
 * 프리셋 카드의 `…` 편집/삭제 메뉴 — timer-guidelines.md §3.1. Its own small
 * Client Component so `PresetCard`/the `/timer` list can otherwise stay
 * presentational; only this control needs interactivity + store access.
 * 삭제 removes the preset from the store and tells the parent list to drop it
 * from its own state — no full re-fetch needed, the mutation already
 * happened.
 */
export const PresetCardMenu = ({ preset, onDeleted }: PresetCardMenuProps) => (
	<DropdownMenu>
		<DropdownMenuTrigger
			aria-label={`${preset.name} 메뉴`}
			className="flex h-11 w-11 items-center justify-center rounded-full text-label-tertiary active:opacity-60"
		>
			<MoreHorizontal size={20} strokeWidth={1.8} />
		</DropdownMenuTrigger>
		<DropdownMenuContent align="end">
			<DropdownMenuItem asChild>
				<Link href={`/timer/${preset.id}/edit`}>편집</Link>
			</DropdownMenuItem>
			<DropdownMenuItem
				onSelect={() => {
					getStore().remove(preset.id);
					// A saved run pointing at the just-deleted preset would
					// otherwise resurrect on `/timer/[id]/run` (or crash it)
					// next time a run is loaded — drop it along with the preset.
					if (loadRun()?.presetId === preset.id) {
						clearRun();
					}
					onDeleted(preset.id);
				}}
				className="text-red"
			>
				삭제
			</DropdownMenuItem>
		</DropdownMenuContent>
	</DropdownMenu>
);
