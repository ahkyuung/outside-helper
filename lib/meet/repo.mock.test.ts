import { expect, it } from "vitest";
import { mockRepo } from "./repo.mock";

it("round-trips a room through createRoom + getRoomByToken", async () => {
	const room = await mockRepo.createRoom({
		ownerId: "owner-1",
		name: "저녁 약속",
		meetStart: "2026-08-01",
		meetEnd: "2026-08-03",
		dailyStartHour: 9,
		dailyEndHour: 24,
		slotMinutes: 60,
	});

	const found = await mockRepo.getRoomByToken(room.inviteToken);
	expect(found).toEqual(room);
});

it("reflects addParticipant + replaceAvailability in listAvailability", async () => {
	const room = await mockRepo.createRoom({
		ownerId: "owner-2",
		name: "스터디",
		meetStart: "2026-08-01",
		meetEnd: "2026-08-01",
		dailyStartHour: 9,
		dailyEndHour: 12,
		slotMinutes: 60,
	});

	const participant = await mockRepo.addParticipant(room.id, "닉네임", true);
	await mockRepo.replaceAvailability(participant.id, room.id, [
		"2026-08-01T09:00:00",
		"2026-08-01T10:00:00",
	]);

	const availability = await mockRepo.listAvailability(room.id);
	expect(availability).toEqual([
		{
			participantId: participant.id,
			roomId: room.id,
			slotStart: "2026-08-01T09:00:00",
		},
		{
			participantId: participant.id,
			roomId: room.id,
			slotStart: "2026-08-01T10:00:00",
		},
	]);
});
