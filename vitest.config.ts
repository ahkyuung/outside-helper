import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
	// Unit tests run server-side code directly under Node (no webpack), so
	// resolve the "react-server" export condition ourselves — otherwise the
	// `import "server-only"` guards (added to lib/auth.ts, lib/kakao.ts,
	// lib/meet/repo.supabase.ts) resolve to the package's default export,
	// which throws unconditionally instead of Next's server-bundle no-op.
	// The "@/*" alias mirrors tsconfig.json's `paths` — needed now that
	// Cycle 3's actions test imports app/meet/actions.ts, which itself
	// imports lib/ modules via "@/...".
	resolve: {
		alias: { "@": path.resolve(__dirname, ".") },
		conditions: ["react-server"],
	},
	ssr: {
		resolve: {
			conditions: ["react-server"],
		},
	},
	test: {
		environment: "node",
		include: ["lib/**/*.test.ts"],
		exclude: ["node_modules/**", "e2e/**", ".next/**"],
	},
});
