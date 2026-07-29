import "server-only";

import type { Repo } from "./repo";

const notWired = (method: string): never => {
	throw new Error(`TODO: wire Supabase — ${method}`);
};

/**
 * Real data-access implementation. Every method is an unwired stub until
 * the user connects Supabase tomorrow (mock-now constraint, spec §3).
 */
export const supabaseRepo: Repo = {
	// TODO: implement with supabase-js + service_role (user, tomorrow)
	createRoom: async () => notWired("createRoom"),
	// TODO: implement with supabase-js + service_role (user, tomorrow)
	getRoomByToken: async () => notWired("getRoomByToken"),
	// TODO: implement with supabase-js + service_role (user, tomorrow)
	deleteRoom: async () => notWired("deleteRoom"),
	// TODO: implement with supabase-js + service_role (user, tomorrow)
	addParticipant: async () => notWired("addParticipant"),
	// TODO: implement with supabase-js + service_role (user, tomorrow)
	getParticipant: async () => notWired("getParticipant"),
	// TODO: implement with supabase-js + service_role (user, tomorrow)
	listParticipants: async () => notWired("listParticipants"),
	// TODO: implement with supabase-js + service_role (user, tomorrow)
	setLocation: async () => notWired("setLocation"),
	// TODO: implement with supabase-js + service_role (user, tomorrow). Pairs
	// with listAvailability below — see that stub's TODO for the exact
	// string-format contract the write side and read side must agree on.
	replaceAvailability: async () => notWired("replaceAvailability"),
	// TODO: implement with supabase-js + service_role (user, tomorrow). When
	// wired, the read side MUST coerce the row's `slot_start` back to exactly
	// "YYYY-MM-DDTHH:MM:SS" (e.g. `String(row.slot_start).slice(0, 19)`)
	// before it flows into aggregate() — countBySlot does exact string
	// matching on Slot.iso, so a PostgREST value with fractional seconds or a
	// trailing "Z" would make every overlap lookup silently return 0 and
	// blank the heatmap.
	listAvailability: async () => notWired("listAvailability"),
};
