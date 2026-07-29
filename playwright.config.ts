import { defineConfig, devices } from "@playwright/test";

const BASE_URL = "http://localhost:3000";

export default defineConfig({
	testDir: "./e2e",
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 2 : 0,
	reporter: "list",
	// Dev-server on-demand compilation: the first hit to a route/server action
	// compiles it, which can exceed the 5s default on a cold server now that the
	// app carries three features. 20s gives cold first-compiles headroom.
	expect: { timeout: 20_000 },
	use: {
		baseURL: BASE_URL,
		trace: "on-first-retry",
	},
	projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
	webServer: {
		command: "yarn dev",
		url: BASE_URL,
		reuseExistingServer: !process.env.CI,
		timeout: 120_000,
		// E2E runs against the deterministic bundled mock data, not live
		// Supabase, so fixtures can be pinned (e.g. 군위군청's 2022 reference
		// date, exact result counts). Blanking these overrides .env.local —
		// @next/env won't replace an already-set process.env var — forcing
		// getStore()/getRepo()/getSession() and the Kakao map onto their
		// mock/placeholder fallbacks. Real integration is verified separately.
		env: {
			NEXT_PUBLIC_SUPABASE_URL: "",
			NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "",
			NEXT_PUBLIC_KAKAO_JS_KEY: "",
		},
	},
});
