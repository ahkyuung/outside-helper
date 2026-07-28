// PresetStore seam — getready-timer-design.md §3. Everything above this
// interface talks to `getStore()`, never to localStorage/Supabase directly,
// so the backing implementation can be swapped without touching callers.

import { createLocalStore } from "./store.local";
import type { Preset, TaskItem } from "./types";

export interface PresetStore {
	list(): Preset[];
	get(id: string): Preset | null;
	create(name: string, tasks: Omit<TaskItem, "id">[]): Preset;
	update(preset: Preset): void;
	remove(id: string): void;
}

/** Local-only for now (getready-timer-design.md §2) — Supabase is a //TODO stub. */
export const getStore = (): PresetStore => createLocalStore();
