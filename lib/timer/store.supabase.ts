import type { PresetStore } from "./store";

// TODO: wire Supabase preset store (needs auth) — getready-timer-design.md §2/§11.
// Deferred until login exists; localStorage is the only backing store for now.
const notWired = (): never => {
	throw new Error("TODO: wire Supabase preset store (needs auth)");
};

/** Supabase-backed PresetStore — stubbed until auth lands. */
export const createSupabaseStore = (): PresetStore => ({
	// TODO: wire Supabase preset store (needs auth)
	list: notWired,
	// TODO: wire Supabase preset store (needs auth)
	get: notWired,
	// TODO: wire Supabase preset store (needs auth)
	create: notWired,
	// TODO: wire Supabase preset store (needs auth)
	update: notWired,
	// TODO: wire Supabase preset store (needs auth)
	remove: notWired,
});
