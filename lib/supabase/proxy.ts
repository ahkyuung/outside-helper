import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { hasEnvVars } from "../utils";

export async function updateSession(request: NextRequest) {
	let supabaseResponse = NextResponse.next({
		request,
	});

	// If the env vars are not set, skip proxy check. You can remove this
	// once you setup the project.
	if (!hasEnvVars) {
		return supabaseResponse;
	}

	// With Fluid compute, don't put this client in a global environment
	// variable. Always create a new one on each request.
	const supabase = createServerClient(
		process.env.NEXT_PUBLIC_SUPABASE_URL!,
		process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
		{
			cookies: {
				getAll() {
					return request.cookies.getAll();
				},
				setAll(cookiesToSet) {
					cookiesToSet.forEach(({ name, value }) => {
						request.cookies.set(name, value);
					});
					supabaseResponse = NextResponse.next({
						request,
					});
					cookiesToSet.forEach(({ name, value, options }) => {
						supabaseResponse.cookies.set(name, value, options);
					});
				},
			},
		},
	);

	// Do not run code between createServerClient and
	// supabase.auth.getClaims(). A simple mistake could make it very hard to debug
	// issues with users being randomly logged out.

	// IMPORTANT: If you remove getClaims() and you use server-side rendering
	// with the Supabase client, your users may be randomly logged out.
	// Refresh the auth session (rotates the token cookie) on every request —
	// this must run for all paths so logged-in creators don't get randomly
	// logged out. Do NOT gate this behind route checks.
	const { data } = await supabase.auth.getClaims();
	const user = data?.claims;

	// This app is public-first: 흡연구역·나갈 준비 타이머, and 약속 참가자
	// (invite-link join, no login) are all reachable without auth. Only routes
	// listed here require a signed-in user. The template's original behavior —
	// redirect everything except "/", "/login", "/auth/*" to login — would
	// auth-wall the public features, so we invert it to an allowlist of
	// protected prefixes. Add the meet-creator routes (e.g. "/meet/new") here
	// when the meet feature is wired to Supabase Auth.
	const PROTECTED_PREFIXES: string[] = [];
	const needsAuth = PROTECTED_PREFIXES.some((prefix) =>
		request.nextUrl.pathname.startsWith(prefix),
	);

	if (needsAuth && !user) {
		const url = request.nextUrl.clone();
		url.pathname = "/auth/login";
		return NextResponse.redirect(url);
	}

	// IMPORTANT: You *must* return the supabaseResponse object as it is.
	// If you're creating a new response object with NextResponse.next() make sure to:
	// 1. Pass the request in it, like so:
	//    const myNewResponse = NextResponse.next({ request })
	// 2. Copy over the cookies, like so:
	//    myNewResponse.cookies.setAll(supabaseResponse.cookies.getAll())
	// 3. Change the myNewResponse object to fit your needs, but avoid changing
	//    the cookies!
	// 4. Finally:
	//    return myNewResponse
	// If this is not done, you may be causing the browser and server to go out
	// of sync and terminate the user's session prematurely!

	return supabaseResponse;
}
