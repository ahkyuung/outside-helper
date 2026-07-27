"use server";

import { getSession } from "@/lib/auth";
import { getRepo } from "@/lib/meet/repo";
import { roomInputSchema } from "@/lib/meet/schema";
import type { Room, RoomInput } from "@/lib/meet/types";

// Nickname given to the auto-created owner participant at room creation —
// the owner hasn't been asked for a nickname yet at this point (that's the
// NicknameSheet flow, Cycle 3). "방장" (room host) fits the copy tone: plain,
// no "OO님", no marketing language.
const OWNER_NICKNAME = "방장";

/**
 * Creates a room for the signed-in caller — meet-scheduler-guidelines.md
 * §4.1. Requires a session (design: 미로그인 → /auth/login); the page-level
 * redirect is the primary guard, this throw is defense-in-depth for a
 * session that expires between page load and submit.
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
	await repo.addParticipant(room.id, OWNER_NICKNAME, true);

	return { token: room.inviteToken };
};

export const getRoomByToken = async (token: string): Promise<Room | null> =>
	getRepo().getRoomByToken(token);
