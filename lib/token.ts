import { randomBytes } from "node:crypto";

/**
 * Unguessable invite token for a room's join link — 16 random bytes as a
 * 22-char base64url string (no external dependency, per spec §5/§7).
 */
export const newInviteToken = (): string =>
	randomBytes(16).toString("base64url");
