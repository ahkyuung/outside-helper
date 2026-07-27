"use server";

import { getSession } from "@/lib/auth";
import { getRepo } from "@/lib/meet/repo";
import { roomInputSchema } from "@/lib/meet/schema";
import type { Room, RoomInput } from "@/lib/meet/types";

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
