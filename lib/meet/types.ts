// Domain types — spec §5, meet-scheduler-guidelines.md §6.

export interface Room {
	id: string;
	ownerId: string;
	name: string;
	headcount?: number;
	meetStart: string; // YYYY-MM-DD
	meetEnd: string; // YYYY-MM-DD
	dailyStartHour: number;
	dailyEndHour: number;
	slotMinutes: number;
	inviteToken: string;
	createdAt: string;
}

export interface Participant {
	id: string;
	roomId: string;
	nickname: string;
	isOwner: boolean;
	secret: string;
	address?: string;
	lat?: number;
	lng?: number;
	createdAt: string;
}

export interface Availability {
	participantId: string;
	roomId: string;
	slotStart: string; // Slot.iso
}

export interface RoomInput {
	name: string;
	headcount?: number;
	meetStart: string;
	meetEnd: string;
	dailyStartHour: number;
	dailyEndHour: number;
	slotMinutes: number;
}

export interface Slot {
	date: string; // YYYY-MM-DD
	hour: number;
	minute: number;
	iso: string; // slot_start, local wall-clock (no Z)
}
