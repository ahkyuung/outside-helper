import { type NextRequest, NextResponse } from "next/server";
import { sameOriginPath } from "@/lib/safe-redirect";
import { createClient } from "@/lib/supabase/server";

/**
 * OAuth/magic-link PKCE callback. `signInWithOtp` (magic-link) with the
 * default Supabase email template lands here with a `?code=...`; we exchange
 * it for a session cookie and send the creator on to `next`. Complements the
 * template's /auth/confirm (token_hash flow) — either email format works.
 */
export async function GET(request: NextRequest) {
	const { searchParams, origin } = new URL(request.url);
	const code = searchParams.get("code");
	// Constrain `next` to a same-origin path — never bounce to an
	// attacker-supplied host (absolute or protocol-relative).
	const next = sameOriginPath(searchParams.get("next"));

	if (!code) {
		return NextResponse.redirect(
			`${origin}/auth/error?error=${encodeURIComponent("No code provided")}`,
		);
	}

	const supabase = await createClient();
	const { error } = await supabase.auth.exchangeCodeForSession(code);
	if (error) {
		return NextResponse.redirect(
			`${origin}/auth/error?error=${encodeURIComponent(error.message)}`,
		);
	}
	return NextResponse.redirect(`${origin}${next}`);
}
