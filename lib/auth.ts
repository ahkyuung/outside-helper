import "server-only";

import { createClient } from "@/lib/supabase/server";

export interface Session {
	userId: string;
}

/**
 * Room-creator session lookup.
 *
 * Gated on the SAME signal `getRepo()` uses — both NEXT_PUBLIC_SUPABASE_URL
 * and SUPABASE_SERVICE_ROLE_KEY present — so meet flips auth and storage over
 * together, and never half-connects:
 *  - Either key missing → mock session (fixed user), pairs with the mock repo.
 *    Meet works end-to-end locally/in E2E without any auth provider, even when
 *    NEXT_PUBLIC_SUPABASE_URL alone is set for the public 흡연구역 feature.
 *  - Both present       → real Supabase Auth. The creator signs in via magic
 *    link (components/magic-link-form.tsx); their auth user id owns the room.
 *
 * E2E_LOGGED_OUT forces the logged-out path so Playwright can exercise the
 * /meet/new → /auth/login redirect without a real provider.
 */
export const getSession = async (): Promise<Session | null> => {
	if (process.env.E2E_LOGGED_OUT) {
		return null;
	}
	if (
		!process.env.SUPABASE_SERVICE_ROLE_KEY ||
		!process.env.NEXT_PUBLIC_SUPABASE_URL
	) {
		return { userId: "mock-user" };
	}
	const supabase = await createClient();
	const {
		data: { user },
	} = await supabase.auth.getUser();
	return user ? { userId: user.id } : null;
};
