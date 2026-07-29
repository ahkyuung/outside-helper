import { mockRepo } from "./repo.mock";
import { supabaseRepo } from "./repo.supabase";
import type { Availability, Participant, Room, RoomInput } from "./types";

export interface Repo {
	createRoom: (input: RoomInput & { ownerId: string }) => Promise<Room>;
	getRoomByToken: (token: string) => Promise<Room | null>;
	deleteRoom: (id: string, ownerId: string) => Promise<void>;
	addParticipant: (
		roomId: string,
		nickname: string,
		isOwner: boolean,
	) => Promise<Participant>;
	getParticipant: (id: string) => Promise<Participant | null>;
	listParticipants: (roomId: string) => Promise<Participant[]>;
	setLocation: (
		participantId: string,
		address: string,
		lat: number,
		lng: number,
	) => Promise<void>;
	replaceAvailability: (
		participantId: string,
		roomId: string,
		isos: string[],
	) => Promise<void>;
	listAvailability: (roomId: string) => Promise<Availability[]>;
}

/**
 * Selects the data-access implementation: mock (in-memory) unless the real
 * repo's actual dependency — the service_role key — is configured.
 * TODO: NEXT_PUBLIC_SUPABASE_URL is intentionally NOT the gate here — it's
 * the same var the auth template sets to wire Supabase Auth, so keying off
 * it would flip every repo call over to the unwired supabaseRepo the moment
 * auth is configured, before repo.supabase.ts is implemented (user,
 * tomorrow). SUPABASE_SERVICE_ROLE_KEY is server-only and is what
 * repo.supabase.ts actually needs, so it's the right signal for "the real
 * repo is ready."
 */
export const getRepo = (): Repo =>
	process.env.SUPABASE_SERVICE_ROLE_KEY ? supabaseRepo : mockRepo;
