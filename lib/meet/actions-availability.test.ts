import { beforeEach, describe, expect, it, vi } from "vitest";

// app/meet/actions.ts (a "use server" module) reads/writes the participant
// identity cookie via next/headers' cookies(). Outside an actual Next.js
// request, cookies() has no request-scoped store to read, so we swap in a
// tiny in-memory jar here — one Map per simulated "browser" — and let the
// test switch the active jar to stand in for separate participants joining
// the same room from separate browsers. Everything the mock factory reads
// must come from this single vi.hoisted() closure so it's available by the
// time the factory actually runs (on first `import("next/headers")`).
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

const {
	createRoom,
	getRoomByToken,
	joinRoom,
	currentParticipant,
	saveAvailability,
	getAggregate,
	getMyAvailability,
	deleteRoom,
} = await import("../../app/meet/actions");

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

describe("join + availability + aggregate actions", () => {
	it("joins two participants, saves availability, and aggregates counts/peak", async () => {
		useJar("owner-browser");
		const { token } = await createRoom(baseRoomInput);

		await joinRoom(token, "닉네임A");
		await saveAvailability(token, [
			"2026-08-01T09:00:00",
			"2026-08-01T10:00:00",
		]);

		useJar("participant-b-browser");
		await joinRoom(token, "닉네임B");
		await saveAvailability(token, ["2026-08-01T09:00:00"]);

		const result = await getAggregate(token);
		expect(result.participantCount).toBe(2);
		expect(result.countBySlot["2026-08-01T09:00:00"]).toBe(2);
		expect(result.countBySlot["2026-08-01T10:00:00"]).toBe(1);
		expect(result.peak).toEqual({ iso: "2026-08-01T09:00:00", count: 2 });
	});

	it("resolves the current participant from the join cookie", async () => {
		useJar("solo-browser");
		const { token } = await createRoom(baseRoomInput);
		const { participantId } = await joinRoom(token, "혼자");

		const participant = await currentParticipant(token);
		expect(participant?.id).toBe(participantId);
		expect(participant?.nickname).toBe("혼자");
	});

	it("returns null for a participant with no join cookie", async () => {
		useJar("bystander-browser");
		const { token } = await createRoom(baseRoomInput);

		expect(await currentParticipant(token)).toBeNull();
	});

	it("getMyAvailability reflects only the calling participant's saved slots", async () => {
		useJar("owner-browser-2");
		const { token } = await createRoom(baseRoomInput);
		await joinRoom(token, "닉네임A");
		await saveAvailability(token, ["2026-08-01T09:00:00"]);

		useJar("participant-b-browser-2");
		await joinRoom(token, "닉네임B");
		await saveAvailability(token, ["2026-08-01T10:00:00"]);

		expect(await getMyAvailability(token)).toEqual(["2026-08-01T10:00:00"]);

		useJar("owner-browser-2");
		expect(await getMyAvailability(token)).toEqual(["2026-08-01T09:00:00"]);
	});

	it("deleteRoom removes the room for its owner", async () => {
		useJar("owner-browser-3");
		const { token } = await createRoom(baseRoomInput);
		await joinRoom(token, "방장");

		await deleteRoom(token);

		expect(await getRoomByToken(token)).toBeNull();
	});

	it("rejects a join with an empty/whitespace nickname", async () => {
		useJar("owner-browser-4");
		const { token } = await createRoom(baseRoomInput);

		await expect(joinRoom(token, "   ")).rejects.toThrow();
	});

	it("rejects saveAvailability with a malformed slot iso", async () => {
		useJar("owner-browser-5");
		const { token } = await createRoom(baseRoomInput);
		await joinRoom(token, "닉네임A");

		await expect(saveAvailability(token, ["not-a-real-iso"])).rejects.toThrow();
	});

	it("currentParticipant never returns the participant's secret", async () => {
		useJar("solo-browser-2");
		const { token } = await createRoom(baseRoomInput);
		await joinRoom(token, "혼자");

		const participant = await currentParticipant(token);
		expect(participant).not.toBeNull();
		expect(participant).not.toHaveProperty("secret");
	});

	it("joinRoom is idempotent: rejoining the same browser reuses the participant instead of creating a second one", async () => {
		useJar("repeat-browser");
		const { token } = await createRoom(baseRoomInput);

		const first = await joinRoom(token, "닉네임A");
		const second = await joinRoom(token, "다른닉네임");
		expect(second.participantId).toBe(first.participantId);

		const { participantCount } = await getAggregate(token);
		expect(participantCount).toBe(1);
	});
});
