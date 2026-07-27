"use server";

import { cookies } from "next/headers";
import { getSession } from "@/lib/auth";
import { geocode, nearestStation } from "@/lib/kakao";
import { aggregate } from "@/lib/meet/aggregate";
import { centroid } from "@/lib/meet/geo";
import { getRepo } from "@/lib/meet/repo";
import {
	addressSchema,
	availabilityIsosSchema,
	nicknameSchema,
	roomInputSchema,
} from "@/lib/meet/schema";
import type { Participant, Room, RoomInput } from "@/lib/meet/types";

// Participant identity cookie — meet-scheduler-guidelines.md §4.2 /
// spec §5: one cookie per room per browser, named by room id (not by
// participant, since a browser only ever holds one identity per room) and
// carrying `<participantId>.<secret>` so a stolen room id alone can't act as
// another participant. Neither id is ever a UUID containing ".", so the
// split below is unambiguous. Scoped to /meet — no reason to send it on
// every request. Persisted 30 days (rather than a session cookie) so an
// anonymous participant can close the tab and come back to the same
// availability; `secure` only in production so local http dev still works.
const participantCookieName = (roomId: string) => `room_${roomId}`;
const PARTICIPANT_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

const encodeParticipantCookie = (participantId: string, secret: string) =>
	`${participantId}.${secret}`;

const decodeParticipantCookie = (
	raw: string,
): { participantId: string; secret: string } | null => {
	const [participantId, secret] = raw.split(".");
	return participantId && secret ? { participantId, secret } : null;
};

/**
 * Decodes + validates the join cookie for `token`'s room and returns the
 * full participant record, including `secret`. Deliberately NOT exported:
 * this file's top-level "use server" directive makes every exported
 * function a directly callable, public RPC endpoint, so the plaintext
 * `secret` used to authenticate that cookie must never be one of their
 * return values. `currentParticipant` (below) is the exported, secret-
 * stripped projection of this for callers that just need identity/ownership
 * fields; `joinRoom` also calls this directly so it can check for an
 * existing participant before creating a new one without ever exposing the
 * secret to do so.
 */
const resolveParticipantFromCookie = async (
	token: string,
): Promise<Participant | null> => {
	const repo = getRepo();
	const room = await repo.getRoomByToken(token);
	if (!room) {
		return null;
	}

	const cookieStore = await cookies();
	const raw = cookieStore.get(participantCookieName(room.id))?.value;
	if (!raw) {
		return null;
	}

	const decoded = decodeParticipantCookie(raw);
	if (!decoded) {
		return null;
	}

	const participant = await repo.getParticipant(decoded.participantId);
	if (
		!participant ||
		participant.secret !== decoded.secret ||
		participant.roomId !== room.id
	) {
		return null;
	}

	return participant;
};

/**
 * Creates a room for the signed-in caller — meet-scheduler-guidelines.md
 * §4.1. Requires a session (design: 미로그인 → /auth/login); the page-level
 * redirect is the primary guard, this throw is defense-in-depth for a
 * session that expires between page load and submit.
 *
 * Does NOT create an owner participant here — the owner isn't asked for a
 * nickname at this point (that's the NicknameSheet flow), so there'd be
 * nothing meaningful to name them. The owner becomes a participant lazily
 * through the same `joinRoom` path as everyone else, flagged `isOwner` once
 * their session matches `room.ownerId` (see joinRoom below).
 */
export const createRoom = async (
	form: RoomInput,
): Promise<{ token: string }> => {
	const session = await getSession();
	if (!session) {
		throw new Error("AUTH_REQUIRED");
	}

	const input = roomInputSchema.parse(form);
	const repo = getRepo();
	const room = await repo.createRoom({ ...input, ownerId: session.userId });

	return { token: room.inviteToken };
};

export const getRoomByToken = async (token: string): Promise<Room | null> =>
	getRepo().getRoomByToken(token);

/**
 * Anonymous join — meet-scheduler-guidelines.md §4.2 step 1. Idempotent: if
 * this browser already holds a valid identity cookie for the room, reuses
 * that participant instead of creating another — otherwise two tabs/devices
 * of the same browser calling joinRoom would each mint a new participant
 * row, inflating getAggregate's participantCount denominator and making a
 * real "전원 겹침" unreachable.
 */
export const joinRoom = async (
	token: string,
	nickname: string,
): Promise<{ participantId: string }> => {
	const existing = await resolveParticipantFromCookie(token);
	if (existing) {
		return { participantId: existing.id };
	}

	const repo = getRepo();
	const room = await repo.getRoomByToken(token);
	if (!room) {
		throw new Error("ROOM_NOT_FOUND");
	}

	// A Server Action is a directly callable RPC endpoint regardless of what
	// NicknameSheet's own input enforces client-side, so re-validate here.
	const validatedNickname = nicknameSchema.parse(nickname);

	const session = await getSession();
	// TODO: lib/auth.ts's mock getSession() returns the same fixed user for
	// every visitor, so this is always true in dev/E2E regardless of who
	// actually created the room — correct once Supabase Auth distinguishes
	// real users (user, tomorrow).
	const isOwner = session?.userId === room.ownerId;

	const participant = await repo.addParticipant(
		room.id,
		validatedNickname,
		isOwner,
	);

	const cookieStore = await cookies();
	cookieStore.set(
		participantCookieName(room.id),
		encodeParticipantCookie(participant.id, participant.secret),
		{
			httpOnly: true,
			sameSite: "lax",
			path: "/meet",
			secure: process.env.NODE_ENV === "production",
			maxAge: PARTICIPANT_COOKIE_MAX_AGE_SECONDS,
		},
	);

	return { participantId: participant.id };
};

/**
 * Reads + validates the join cookie for `token`'s room; null if
 * absent/invalid. This is an exported Server Action (a public, directly
 * callable endpoint), so it never returns the participant's `secret` — see
 * resolveParticipantFromCookie above for the full record used internally.
 */
export const currentParticipant = async (
	token: string,
): Promise<Omit<Participant, "secret"> | null> => {
	const participant = await resolveParticipantFromCookie(token);
	if (!participant) {
		return null;
	}

	const { secret, ...publicParticipant } = participant;
	return publicParticipant;
};

/**
 * Replaces the calling participant's full availability set — the grid always
 * sends its entire current selection rather than a diff (meet-scheduler-
 * guidelines.md §3.3: tap-toggle + drag-paint mutate local state freely, and
 * the debounce settles on one full-set save).
 */
export const saveAvailability = async (
	token: string,
	isos: string[],
): Promise<void> => {
	const repo = getRepo();
	const room = await repo.getRoomByToken(token);
	if (!room) {
		throw new Error("ROOM_NOT_FOUND");
	}

	const participant = await resolveParticipantFromCookie(token);
	if (!participant) {
		throw new Error("NOT_JOINED");
	}

	// AvailabilityGrid only ever sends its own well-formed selection, but a
	// Server Action is a directly callable RPC endpoint regardless of that —
	// re-validate the shape here.
	const validatedIsos = availabilityIsosSchema.parse(isos);

	await repo.replaceAvailability(participant.id, room.id, validatedIsos);
};

/** The calling participant's own saved slot isos — seeds the "내 가능 시간" grid on load/reload. */
export const getMyAvailability = async (token: string): Promise<string[]> => {
	const participant = await resolveParticipantFromCookie(token);
	if (!participant) {
		return [];
	}

	const availability = await getRepo().listAvailability(participant.roomId);
	return availability
		.filter((entry) => entry.participantId === participant.id)
		.map((entry) => entry.slotStart);
};

/**
 * Room-wide overlap heatmap — meet-scheduler-guidelines.md §4.2 step 3.
 * Queried on load/reload, not real-time (spec §2).
 */
export const getAggregate = async (
	token: string,
): Promise<{
	countBySlot: Record<string, number>;
	peak: { iso: string; count: number } | null;
	participantCount: number;
}> => {
	const repo = getRepo();
	const room = await repo.getRoomByToken(token);
	if (!room) {
		throw new Error("ROOM_NOT_FOUND");
	}

	const [participants, availabilities] = await Promise.all([
		repo.listParticipants(room.id),
		repo.listAvailability(room.id),
	]);

	const { countBySlot, peak } = aggregate(availabilities, participants.length);
	return { countBySlot, peak, participantCount: participants.length };
};

/**
 * Saves the calling participant's address — meet-scheduler-guidelines.md
 * §3.5. Geocoding failure is a soft failure (`{ ok: false }`), not a thrown
 * error: an unresolvable address is an expected, recoverable input mistake
 * that AddressField shows inline as a Footnote, not an error boundary.
 */
export const saveLocation = async (
	token: string,
	address: string,
): Promise<{ ok: boolean }> => {
	const repo = getRepo();
	const room = await repo.getRoomByToken(token);
	if (!room) {
		throw new Error("ROOM_NOT_FOUND");
	}

	const participant = await resolveParticipantFromCookie(token);
	if (!participant) {
		throw new Error("NOT_JOINED");
	}

	// A Server Action is a directly callable RPC endpoint regardless of what
	// AddressField's own input enforces client-side, so re-validate here.
	const validatedAddress = addressSchema.parse(address);

	const point = await geocode(validatedAddress);
	if (!point) {
		return { ok: false };
	}

	await repo.setLocation(
		participant.id,
		validatedAddress,
		point.lat,
		point.lng,
	);
	return { ok: true };
};

/**
 * `getMidStation`'s result — a discriminated union rather than a bare
 * nullable so MidStationBanner can tell apart two states that used to
 * collapse into the same `null`: "not enough participants have a location
 * yet" (`need_more`, an expected, informational empty state — design §3.4's
 * "두 명 이상이…") vs. a genuine lookup failure (`error`, design §3.4's "위치를
 * 다시 확인해 주세요." + 다시 시도). `error` is unreachable under the mock kakao
 * seam today (mockNearestStation always finds a station, and centroid() only
 * returns null for zero points, which `need_more` already guards against) —
 * it's the exact seam the real Kakao REST call hits tomorrow when a lookup
 * genuinely comes back empty, so the type is here in advance of that.
 */
export type MidStationResult =
	| { status: "ok"; station: string; participantsWithLocation: number }
	| { status: "need_more"; participantsWithLocation: number }
	| { status: "error" };

/**
 * Nearest subway station to the centroid of every participant's saved
 * location — meet-scheduler-guidelines.md §3.4. Needs at least 2 located
 * participants for a midpoint to be meaningful.
 */
export const getMidStation = async (
	token: string,
): Promise<MidStationResult> => {
	const repo = getRepo();
	const room = await repo.getRoomByToken(token);
	if (!room) {
		return { status: "error" };
	}

	const participants = await repo.listParticipants(room.id);
	const locatedPoints = participants.flatMap((p) =>
		p.lat !== undefined && p.lng !== undefined
			? [{ lat: p.lat, lng: p.lng }]
			: [],
	);

	if (locatedPoints.length < 2) {
		return {
			status: "need_more",
			participantsWithLocation: locatedPoints.length,
		};
	}

	// centroid() only returns null for zero points; locatedPoints.length >= 2
	// here, so this is unreachable in practice — kept only because centroid's
	// general signature still requires the caller to narrow it.
	const center = centroid(locatedPoints);
	if (!center) {
		return { status: "error" };
	}

	const station = await nearestStation(center.lat, center.lng);
	if (!station) {
		return { status: "error" };
	}

	return {
		status: "ok",
		station: station.name,
		participantsWithLocation: locatedPoints.length,
	};
};

/** Owner-only room deletion — meet-scheduler-guidelines.md §4.2 "관리(삭제)". */
export const deleteRoom = async (token: string): Promise<void> => {
	const repo = getRepo();
	const room = await repo.getRoomByToken(token);
	if (!room) {
		return;
	}

	const session = await getSession();
	if (!session || session.userId !== room.ownerId) {
		throw new Error("FORBIDDEN");
	}

	await repo.deleteRoom(room.id, session.userId);
};
