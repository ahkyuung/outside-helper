import type { PresetStore } from "./store";
import type { Preset } from "./types";

const STORAGE_KEY = "getready.presets";

/** The subset of the DOM `Storage` API createLocalStore needs — lets tests
 * inject a plain in-memory mock instead of depending on jsdom. */
interface KeyValueStorage {
	getItem(key: string): string | null;
	setItem(key: string, value: string): void;
	removeItem(key: string): void;
}

const readAll = (storage: KeyValueStorage): Preset[] => {
	const raw = storage.getItem(STORAGE_KEY);
	if (!raw) {
		return [];
	}
	try {
		return JSON.parse(raw) as Preset[];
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
