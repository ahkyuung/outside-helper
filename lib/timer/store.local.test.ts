import { expect, it } from "vitest";
import { createLocalStore } from "./store.local";

/**
 * Minimal in-memory storage mock — implements just what createLocalStore
 * needs (getItem/setItem/removeItem), backed by a Map. No jsdom: this lets
 * the store be unit tested under vitest's default node environment.
 */
const createMockStorage = () => {
	const map = new Map<string, string>();
	return {
		getItem: (key: string) => map.get(key) ?? null,
		setItem: (key: string, value: string) => {
			map.set(key, value);
		},
		removeItem: (key: string) => {
			map.delete(key);
		},
	};
};

it("create adds a preset that list returns", () => {
	const store = createLocalStore(createMockStorage());
	const created = store.create("기본 나갈준비", [
		{ name: "샤워", durationSec: 1200 },
	]);
	expect(store.list()).toEqual([created]);
	expect(created.tasks[0].name).toBe("샤워");
	expect(typeof created.id).toBe("string");
});

it("update mutates the stored preset", () => {
	const store = createLocalStore(createMockStorage());
	const created = store.create("기본 나갈준비", [
		{ name: "샤워", durationSec: 1200 },
	]);
	store.update({ ...created, name: "새 이름" });
	expect(store.get(created.id)?.name).toBe("새 이름");
});

it("remove deletes the preset", () => {
	const store = createLocalStore(createMockStorage());
	const created = store.create("기본 나갈준비", [
		{ name: "샤워", durationSec: 1200 },
	]);
	store.remove(created.id);
	expect(store.list()).toEqual([]);
});

it("get(unknown) returns null", () => {
	const store = createLocalStore(createMockStorage());
	expect(store.get("no-such-id")).toBeNull();
});

it("falls back to an empty list when stored data isn't even an array (hand-edited/corrupt)", () => {
	const storage = createMockStorage();
	// "getready.presets" is the documented storage key (store.local.ts,
	// getready-timer-design plan §7) — written directly here to simulate
	// data that didn't come through the store's own create/update.
	storage.setItem("getready.presets", JSON.stringify({ not: "an array" }));
	const store = createLocalStore(storage);
	expect(store.list()).toEqual([]);
	expect(store.get("anything")).toBeNull();
});

it("drops only the corrupt entries from a mixed good+bad stored array", () => {
	const storage = createMockStorage();
	const validPreset = {
		id: "good-1",
		name: "기본 나갈준비",
		tasks: [{ id: "t1", name: "샤워", durationSec: 1200 }],
		createdAt: "2026-01-01T00:00:00.000Z",
	};
	storage.setItem(
		"getready.presets",
		JSON.stringify([
			{ note: "not a preset" },
			validPreset,
			"also not a preset",
		]),
	);
	const store = createLocalStore(storage);
	expect(store.list()).toEqual([validPreset]);
	expect(store.get("good-1")).toEqual(validPreset);
});
