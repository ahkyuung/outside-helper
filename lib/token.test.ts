import { expect, it } from "vitest";
import { newInviteToken } from "./token";

it("is a 22-char urlsafe base64 string", () => {
	const token = newInviteToken();
	expect(token).toHaveLength(22);
	expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
});

it("is unique across many calls", () => {
	const tokens = new Set(Array.from({ length: 1000 }, () => newInviteToken()));
	expect(tokens.size).toBe(1000);
});
