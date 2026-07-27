import "server-only";

export interface Session {
	userId: string;
}

/**
 * Room-creator session lookup. Mock: always logged in as a fixed user,
 * unless E2E_LOGGED_OUT is set (so Playwright can exercise the
 * logged-out/redirect path without a real auth provider).
 * TODO: replace with Supabase Auth (user, tomorrow) —
 * `(await createClient()).auth.getUser()` from lib/supabase/server.ts.
 */
export const getSession = async (): Promise<Session | null> => {
	if (process.env.E2E_LOGGED_OUT) {
		return null;
	}
	return { userId: "mock-user" };
};
