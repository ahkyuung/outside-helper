import { randomUUID } from "node:crypto";
import { newInviteToken } from "../token";
import type { Repo } from "./repo";
import type { Availability, Participant, Room } from "./types";

const clone = <T>(value: T): T => structuredClone(value);

// Module-level singleton state. Lives only for the dev server process —
// spec §3: "인메모리 목은 dev 서버 프로세스 내에서만 유지(재시작 시 초기화)".
const roomsById = new Map<string, Room>();
const participantsById = new Map<string, Participant>();
const availabilityByParticipant = new Map<string, Availability[]>();

const findRoomByToken = (token: string): Room | undefined =>
	[...roomsById.values()].find((room) => room.inviteToken === token);

const participantsInRoom = (roomId: string): Participant[] =>
	[...participantsById.values()].filter(
		(participant) => participant.roomId === roomId,
	);

/**
 * In-memory Repo implementation used until Supabase is connected.
 * All returned objects are deep-cloned so callers can't mutate the store
 * by holding a reference to what a method returned.
 */
export const mockRepo: Repo = {
	createRoom: async (input) => {
		const room: Room = {
			id: randomUUID(),
			ownerId: input.ownerId,
			name: input.name,
			headcount: input.headcount,
			meetStart: input.meetStart,
			meetEnd: input.meetEnd,
			dailyStartHour: input.dailyStartHour,
			dailyEndHour: input.dailyEndHour,
			slotMinutes: input.slotMinutes,
			inviteToken: newInviteToken(),
			createdAt: new Date().toISOString(),
		};
		roomsById.set(room.id, room);
		return clone(room);
	},

	getRoomByToken: async (token) => {
		const room = findRoomByToken(token);
		return room ? clone(room) : null;
	},

	getRoomById: async (id) => {
		const room = roomsById.get(id);
		return room ? clone(room) : null;
	},

	deleteRoom: async (id, ownerId) => {
		const room = roomsById.get(id);
		if (!room || room.ownerId !== ownerId) {
			return;
		}
		roomsById.delete(id);
		for (const participant of participantsInRoom(id)) {
			participantsById.delete(participant.id);
			availabilityByParticipant.delete(participant.id);
		}
	},

	addParticipant: async (roomId, nickname, isOwner) => {
		const participant: Participant = {
			id: randomUUID(),
			roomId,
			nickname,
			isOwner,
			secret: randomUUID(),
			createdAt: new Date().toISOString(),
		};
		participantsById.set(participant.id, participant);
		return clone(participant);
	},

	getParticipant: async (id) => {
		const participant = participantsById.get(id);
		return participant ? clone(participant) : null;
	},

	listParticipants: async (roomId) => participantsInRoom(roomId).map(clone),

	setLocation: async (participantId, address, lat, lng) => {
		const participant = participantsById.get(participantId);
		if (!participant) {
			return;
		}
		participantsById.set(participantId, { ...participant, address, lat, lng });
	},

	replaceAvailability: async (participantId, roomId, isos) => {
		availabilityByParticipant.set(
			participantId,
			isos.map((iso) => ({ participantId, roomId, slotStart: iso })),
		);
	},

	listAvailability: async (roomId) =>
		participantsInRoom(roomId).flatMap((participant) =>
			clone(availabilityByParticipant.get(participant.id) ?? []),
		),
};
