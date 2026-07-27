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
	getRoomById: async () => notWired("getRoomById"),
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
	// TODO: implement with supabase-js + service_role (user, tomorrow)
	replaceAvailability: async () => notWired("replaceAvailability"),
	// TODO: implement with supabase-js + service_role (user, tomorrow)
	listAvailability: async () => notWired("listAvailability"),
};
