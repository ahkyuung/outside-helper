import type { PresetStore } from "./store";
import type { Preset, TaskItem } from "./types";

const STORAGE_KEY = "getready.presets";

/** The subset of the DOM `Storage` API createLocalStore needs — lets tests
 * inject a plain in-memory mock instead of depending on jsdom. */
interface KeyValueStorage {
	getItem(key: string): string | null;
	setItem(key: string, value: string): void;
	removeItem(key: string): void;
}

const isTaskItem = (value: unknown): value is TaskItem =>
	typeof value === "object" &&
	value !== null &&
	typeof (value as TaskItem).id === "string" &&
	typeof (value as TaskItem).name === "string" &&
	typeof (value as TaskItem).durationSec === "number";

const isPreset = (value: unknown): value is Preset =>
	typeof value === "object" &&
	value !== null &&
	typeof (value as Preset).id === "string" &&
	typeof (value as Preset).name === "string" &&
	typeof (value as Preset).createdAt === "string" &&
	Array.isArray((value as Preset).tasks) &&
	(value as Preset).tasks.every(isTaskItem);

/**
 * Reads + parses the stored JSON, falling back to `[]` if it's missing,
 * invalid JSON, or doesn't shape-check as `Preset[]` — e.g. hand-edited or
 * corrupted localStorage. Without this guard a malformed entry would flow
 * straight into the editor/run screen instead of failing safely (Cycle 0
 * review note, folded in here).
 */
const readAll = (storage: KeyValueStorage): Preset[] => {
	const raw = storage.getItem(STORAGE_KEY);
	if (!raw) {
		return [];
	}
	try {
		const parsed: unknown = JSON.parse(raw);
		return Array.isArray(parsed) && parsed.every(isPreset) ? parsed : [];
	} catch {
		return [];
	}
};

const writeAll = (storage: KeyValueStorage, presets: Preset[]): void => {
	storage.setItem(STORAGE_KEY, JSON.stringify(presets));
};

/** localStorage-backed PresetStore — getready-timer-design.md §4. */
export const createLocalStore = (
	storage: KeyValueStorage = globalThis.localStorage,
): PresetStore => ({
	list: () => readAll(storage),

	get: (id) => readAll(storage).find((preset) => preset.id === id) ?? null,

	create: (name, tasks) => {
		const preset: Preset = {
			id: crypto.randomUUID(),
			name,
			tasks: tasks.map((task) => ({ ...task, id: crypto.randomUUID() })),
			createdAt: new Date().toISOString(),
		};
		writeAll(storage, [...readAll(storage), preset]);
		return preset;
	},

	update: (preset) => {
		const presets = readAll(storage).map((existing) =>
			existing.id === preset.id ? preset : existing,
		);
		writeAll(storage, presets);
	},

	remove: (id) => {
		writeAll(
			storage,
			readAll(storage).filter((preset) => preset.id !== id),
		);
	},
});
