import { mockRepo } from "./repo.mock";
import { supabaseRepo } from "./repo.supabase";
import type { Availability, Participant, Room, RoomInput } from "./types";

export interface Repo {
	createRoom: (input: RoomInput & { ownerId: string }) => Promise<Room>;
	getRoomByToken: (token: string) => Promise<Room | null>;
	getRoomById: (id: string) => Promise<Room | null>;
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
 * Selects the data-access implementation: mock (in-memory) unless a real
 * Supabase project URL is configured.
 * TODO: once Supabase is connected (user, tomorrow), also gate this on the
 * service_role key being present, not just the public project URL.
 */
export const getRepo = (): Repo =>
	process.env.NEXT_PUBLIC_SUPABASE_URL ? supabaseRepo : mockRepo;
