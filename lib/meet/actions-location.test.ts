import { beforeEach, describe, expect, it, vi } from "vitest";

// Same next/headers cookie-jar mock as actions-availability.test.ts — one
// Map per simulated "browser" so separate participants joining the same
// room can be told apart without a real request context.
const { jars, activeJar, useJar } = vi.hoisted(() => {
	const jars = new Map<string, Map<string, string>>();
	const activeJar = { key: "default" };
	return {
		jars,
		activeJar,
		useJar: (key: string) => {
			activeJar.key = key;
		},
	};
});

vi.mock("next/headers", () => ({
	cookies: async () => {
		if (!jars.has(activeJar.key)) {
			jars.set(activeJar.key, new Map());
		}
		const jar = jars.get(activeJar.key) as Map<string, string>;
		return {
			get: (name: string) =>
				jar.has(name) ? { name, value: jar.get(name) } : undefined,
			set: (name: string, value: string) => {
				jar.set(name, value);
			},
		};
	},
}));

const { createRoom, joinRoom, saveLocation, getMidStation } = await import(
	"../../app/meet/actions"
);

const baseRoomInput = {
	name: "스터디 모임",
	meetStart: "2026-08-01",
	meetEnd: "2026-08-01",
	dailyStartHour: 9,
	dailyEndHour: 12,
	slotMinutes: 60,
};

beforeEach(() => {
	jars.clear();
	useJar("default");
});

describe("saveLocation + getMidStation", () => {
	it("returns need_more when fewer than 2 participants have a saved location", async () => {
		useJar("solo-browser");
		const { token } = await createRoom(baseRoomInput);
		await joinRoom(token, "혼자");

		const result = await saveLocation(token, "서울시 성동구 성수동");
		expect(result.ok).toBe(true);

		expect(await getMidStation(token)).toEqual({
			status: "need_more",
			participantsWithLocation: 1,
		});
	});

	it("returns ok + a station name + count once 2 participants have a saved location", async () => {
		useJar("participant-a-browser");
		const { token } = await createRoom(baseRoomInput);
		await joinRoom(token, "참여자A");
		await saveLocation(token, "서울시 성동구 성수동");

		useJar("participant-b-browser");
		await joinRoom(token, "참여자B");
		await saveLocation(token, "서울시 강남구 역삼동");

		const result = await getMidStation(token);
		expect(result.status).toBe("ok");
		if (result.status !== "ok") {
			throw new Error("expected status 'ok'");
		}
		expect(typeof result.station).toBe("string");
		expect(result.station.length).toBeGreaterThan(0);
		expect(result.participantsWithLocation).toBe(2);
	});

	it("returns { ok: false } when the address can't be geocoded", async () => {
		useJar("bad-address-browser");
		const { token } = await createRoom(baseRoomInput);
		await joinRoom(token, "닉네임A");

		// lib/kakao.ts's mock geocode returns null only for an empty/blank
		// address — the deterministic hash-based mock can't otherwise fail.
		const result = await saveLocation(token, "   ");
		expect(result.ok).toBe(false);
	});

	it("rejects saveLocation from a browser that hasn't joined the room", async () => {
		useJar("owner-browser");
		const { token } = await createRoom(baseRoomInput);

		useJar("bystander-browser");
		await expect(saveLocation(token, "서울시 종로구")).rejects.toThrow();
	});

	it("returns error for a token with no matching room", async () => {
		expect(await getMidStation("no-such-token")).toEqual({ status: "error" });
	});
});
