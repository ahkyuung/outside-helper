import type { SpotStore } from "./store";

// TODO: wire Supabase RPCs — smoking_areas_nearby / smoking_areas_in_bounds /
// smoking_areas_search / smoking_areas_by_region (sql/002_functions.sql).
// Deferred until the Supabase project + schema (sql/001_schema.sql) are
// live; the mock store (store.mock.ts) is the only backing store for now.
const notWired = (rpcName: string): never => {
	throw new Error(`TODO: wire Supabase RPC — ${rpcName}`);
};

/** Supabase-backed SpotStore — stubbed until the kit's RPCs are deployed. */
export const createSupabaseStore = (): SpotStore => ({
	// TODO: wire Supabase RPC — smoking_areas_nearby
	nearby: () => notWired("smoking_areas_nearby"),
	// TODO: wire Supabase RPC — smoking_areas_in_bounds
	inBounds: () => notWired("smoking_areas_in_bounds"),
	// TODO: wire Supabase RPC — smoking_areas_search
	search: () => notWired("smoking_areas_search"),
	// TODO: wire Supabase RPC — smoking_areas_by_region
	byRegion: () => notWired("smoking_areas_by_region"),
});
