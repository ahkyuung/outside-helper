/**
 * Constrain a post-auth `next` target to a same-origin path so a crafted
 * `?next=...` can't turn an auth route into an open redirect. Only a value
 * starting with a single "/" is allowed; "//evil.example" (protocol-relative)
 * and absolute "https://evil.example" URLs fall back to "/". Shared by
 * /auth/callback and /auth/confirm, which both redirect to `next` after
 * establishing a session.
 */
export const sameOriginPath = (next: string | null | undefined): string =>
	next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
