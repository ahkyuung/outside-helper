import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { newInviteToken } from "../token";
import type { Repo } from "./repo";
import type { Availability, Participant, Room } from "./types";

// Real data-access implementation. Runs only inside Server Actions (server
// -only), so it uses the service_role key and bypasses RLS on purpose:
// participants join anonymously (no auth user), and every write is already
// authorized by the action layer (invite token / owner check). The key is
// never shipped to the browser — the `server-only` import above turns a
// client import into a build error, and `getRepo()` only selects this repo
// when SUPABASE_SERVICE_ROLE_KEY is present.

// Typed as the bare (schema-less) SupabaseClient on purpose: no generated
// Database types exist yet, so the write payloads below are validated against
// the local *Row interfaces at the mapper boundary instead of the client
// generics. TODO (user): `supabase gen types typescript --linked > lib/database.types.ts`
// and pass `<Database>` here for end-to-end type safety.
//
// Safe to cache at module scope: this is a stateless service_role client with
// no per-request cookies, unlike lib/supabase/server.ts's cookie-bound client
// (which must be re-created per request — do not copy this caching there).
let cached: SupabaseClient | null = null;

const admin = (): SupabaseClient => {
	if (!cached) {
		cached = createClient(
			process.env.NEXT_PUBLIC_SUPABASE_URL!,
			process.env.SUPABASE_SERVICE_ROLE_KEY!,
			{ auth: { persistSession: false, autoRefreshToken: false } },
		);
	}
	return cached;
};

// ── Flat DB rows → domain types ──────────────────────────────────────────
interface RoomRow {
	id: string;
	owner_id: string;
	name: string;
	headcount: number | null;
	meet_start: string;
	meet_end: string;
	daily_start_hour: number;
	daily_end_hour: number;
	slot_minutes: number;
	invite_token: string;
	created_at: string;
}

interface ParticipantRow {
	id: string;
	room_id: string;
	nickname: string;
	is_owner: boolean;
	secret: string;
	address: string | null;
	lat: number | null;
	lng: number | null;
	created_at: string;
}

interface AvailabilityRow {
	participant_id: string;
	room_id: string;
	slot_start: string;
}

const toRoom = (r: RoomRow): Room => ({
	id: r.id,
	ownerId: r.owner_id,
	name: r.name,
	headcount: r.headcount ?? undefined,
	meetStart: r.meet_start,
	meetEnd: r.meet_end,
	dailyStartHour: r.daily_start_hour,
	dailyEndHour: r.daily_end_hour,
	slotMinutes: r.slot_minutes,
	inviteToken: r.invite_token,
	createdAt: r.created_at,
});

const toParticipant = (r: ParticipantRow): Participant => ({
	id: r.id,
	roomId: r.room_id,
	nickname: r.nickname,
	isOwner: r.is_owner,
	secret: r.secret,
	address: r.address ?? undefined,
	lat: r.lat ?? undefined,
	lng: r.lng ?? undefined,
	createdAt: r.created_at,
});

// slot_start is a `timestamp` (no tz) holding a local wall-clock string. Coerce
// back to exactly "YYYY-MM-DDTHH:MM:SS" — countBySlot() in aggregate.ts does
// exact string matching on Slot.iso, so a PostgREST value with fractional
// seconds or a trailing "Z" would make every overlap lookup silently return 0.
const toAvailability = (r: AvailabilityRow): Availability => ({
	participantId: r.participant_id,
	roomId: r.room_id,
	slotStart: String(r.slot_start).slice(0, 19),
});

export const supabaseRepo: Repo = {
	createRoom: async (input) => {
		const { data, error } = await admin()
			.from("rooms")
			.insert({
				owner_id: input.ownerId,
				name: input.name,
				headcount: input.headcount ?? null,
				meet_start: input.meetStart,
				meet_end: input.meetEnd,
				daily_start_hour: input.dailyStartHour,
				daily_end_hour: input.dailyEndHour,
				slot_minutes: input.slotMinutes,
				invite_token: newInviteToken(),
			})
			.select()
			.single();
		if (error) throw error;
		return toRoom(data as RoomRow);
	},

	getRoomByToken: async (token) => {
		const { data, error } = await admin()
			.from("rooms")
			.select()
			.eq("invite_token", token)
			.maybeSingle();
		if (error) throw error;
		return data ? toRoom(data as RoomRow) : null;
	},

	deleteRoom: async (id, ownerId) => {
		// owner_id predicate stays even though service_role bypasses RLS — it is
		// the actual authorization check that a non-owner can't delete the room.
		const { error } = await admin()
			.from("rooms")
			.delete()
			.eq("id", id)
			.eq("owner_id", ownerId);
		if (error) throw error;
	},

	addParticipant: async (roomId, nickname, isOwner) => {
		const { data, error } = await admin()
			.from("participants")
			.insert({ room_id: roomId, nickname, is_owner: isOwner })
			.select()
			.single();
		if (error) throw error;
		return toParticipant(data as ParticipantRow);
	},

	getParticipant: async (id) => {
		const { data, error } = await admin()
			.from("participants")
			.select()
			.eq("id", id)
			.maybeSingle();
		if (error) throw error;
		return data ? toParticipant(data as ParticipantRow) : null;
	},

	listParticipants: async (roomId) => {
		const { data, error } = await admin()
			.from("participants")
			.select()
			.eq("room_id", roomId);
		if (error) throw error;
		return ((data ?? []) as ParticipantRow[]).map(toParticipant);
	},

	setLocation: async (participantId, address, lat, lng) => {
		const { error } = await admin()
			.from("participants")
			.update({ address, lat, lng })
			.eq("id", participantId);
		if (error) throw error;
	},

	replaceAvailability: async (participantId, roomId, isos) => {
		const client = admin();
		// Replace = clear this participant's slots, then insert the new set.
		// Two statements (PostgREST has no multi-statement tx); a participant
		// only ever edits their own row, so the small concurrent-write window
		// is harmless.
		const { error: delError } = await client
			.from("availabilities")
			.delete()
			.eq("participant_id", participantId);
		if (delError) throw delError;
		// Dedupe before insert: saveAvailability is a directly-callable Server
		// Action and availabilityIsosSchema doesn't dedupe, so a payload with a
		// repeated iso would violate unique(participant_id, slot_start) — and
		// that insert aborts AFTER the delete above, wiping the participant's
		// availability entirely. Collapsing duplicates closes that lost-write path.
		const unique = [...new Set(isos)];
		if (unique.length === 0) return;
		const { error: insError } = await client.from("availabilities").insert(
			unique.map((iso) => ({
				participant_id: participantId,
				room_id: roomId,
				slot_start: iso,
			})),
		);
		if (insError) throw insError;
	},

	listAvailability: async (roomId) => {
		const { data, error } = await admin()
			.from("availabilities")
			.select("participant_id, room_id, slot_start")
			.eq("room_id", roomId);
		if (error) throw error;
		return ((data ?? []) as AvailabilityRow[]).map(toAvailability);
	},
};
