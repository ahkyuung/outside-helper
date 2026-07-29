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
 * Selects the data-access implementation: the real Supabase repo only when
 * BOTH of its dependencies are present, otherwise the in-memory mock.
 * repo.supabase.ts posts to NEXT_PUBLIC_SUPABASE_URL using the server-only
 * SUPABASE_SERVICE_ROLE_KEY, so it needs both — gating on service_role alone
 * would, on a half-configured deploy (service_role set, public URL not yet),
 * construct a client with an undefined URL and crash at request time instead
 * of falling back to mock. lib/auth.ts's getSession() uses the identical gate
 * so auth and storage always flip together.
 */
export const getRepo = (): Repo =>
	process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.NEXT_PUBLIC_SUPABASE_URL
		? supabaseRepo
		: mockRepo;
