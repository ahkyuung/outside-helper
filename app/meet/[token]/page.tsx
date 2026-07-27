import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AddressField } from "@/components/meet/AddressField";
import { AggregateSummary } from "@/components/meet/AggregateSummary";
import { AvailabilityGrid } from "@/components/meet/AvailabilityGrid";
import { DeleteRoomButton } from "@/components/meet/DeleteRoomButton";
import { InviteLink } from "@/components/meet/InviteLink";
import {
	MidStationBanner,
	MidStationBannerSkeleton,
} from "@/components/meet/MidStationBanner";
import { NicknameSheet } from "@/components/meet/NicknameSheet";
import { BlurNav } from "@/components/shell/BlurNav";
import { getSession } from "@/lib/auth";
import { generateSlots, slotColumns } from "@/lib/meet/slots";
import type { Room } from "@/lib/meet/types";
import {
	currentParticipant,
	getAggregate,
	getMyAvailability,
	getRoomByToken,
} from "../actions";

// Same VERCEL_URL/localhost fallback as app/layout.tsx's metadataBase — an
// invite link has to be an absolute URL so it's shareable outside the app.
const SITE_URL = process.env.VERCEL_URL
	? `https://${process.env.VERCEL_URL}`
	: "http://localhost:3000";

interface RoomPageProps {
	params: Promise<{ token: string }>;
}

/**
 * 방 화면 (`/meet/[token]`) — meet-scheduler-guidelines.md §4.2. The invite
 * link always shows right below the nav, per §4.1's flow ("방 생성 →
 * /meet/[token]로 이동, InviteLink 상단 노출") — the room's creator lands
 * here with no participant cookie either (createRoom no longer auto-joins
 * the owner), so gating InviteLink on having joined would hide it from the
 * very moment it matters most. Below that: the nickname sheet until a
 * participant cookie exists, then 내 가능 시간 + 모두의 시간.
 *
 * `params`/`getRoomByToken` (the in-memory mock repo, uncacheable) are read
 * inside RoomContent rather than here so the async work sits behind a
 * Suspense boundary — Cache Components requires uncached reads to be inside
 * one.
 */
const RoomPage = ({ params }: RoomPageProps) => (
	<Suspense fallback={<RoomPageSkeleton />}>
		<RoomContent params={params} />
	</Suspense>
);

const RoomContent = async ({ params }: RoomPageProps) => {
	const { token } = await params;
	const room = await getRoomByToken(token);
	if (!room) {
		notFound();
	}

	const [session, participant] = await Promise.all([
		getSession(),
		currentParticipant(token),
	]);
	// TODO: lib/auth.ts's mock getSession() returns the same fixed user for
	// every visitor, so this is always true in dev/E2E — correct once
	// Supabase Auth distinguishes the room's real creator (user, tomorrow).
	const isOwner = session?.userId === room.ownerId;
	const inviteUrl = `${SITE_URL}/meet/${room.inviteToken}`;

	return (
		<main className="min-h-screen pb-10">
			<BlurNav
				title={room.name}
				back={{ href: "/", label: "홈" }}
				action={isOwner ? <DeleteRoomButton token={token} /> : undefined}
			/>
			<div className="flex flex-col gap-6 px-5 pt-6">
				<InviteLink url={inviteUrl} />
				{participant ? (
					// Own Suspense boundary — JoinedRoomContent's getMyAvailability/
					// getAggregate reads shouldn't hold up BlurNav + InviteLink above,
					// which are otherwise ready to paint immediately on reload.
					<Suspense fallback={<JoinedRoomContentSkeleton />}>
						<JoinedRoomContent
							token={token}
							room={room}
							initialAddress={participant.address}
						/>
					</Suspense>
				) : (
					<NicknameSheet token={token} roomName={room.name} />
				)}
			</div>
		</main>
	);
};

const JoinedRoomContent = async ({
	token,
	room,
	initialAddress,
}: {
	token: string;
	room: Room;
	initialAddress?: string;
}) => {
	const columns = slotColumns(
		generateSlots(
			room.meetStart,
			room.meetEnd,
			room.dailyStartHour,
			room.dailyEndHour,
			room.slotMinutes,
		),
	);

	const [myIsos, aggregateResult] = await Promise.all([
		getMyAvailability(token),
		getAggregate(token),
	]);

	return (
		<>
			<section>
				<p className="mb-2 ml-1 text-[13px] font-semibold text-label-secondary">
					내 가능 시간
				</p>
				<AvailabilityGrid
					mode="mine"
					token={token}
					columns={columns}
					initialSelectedIsos={myIsos}
				/>
			</section>

			<section>
				<div className="mb-2 flex flex-col gap-2">
					<p className="ml-1 text-[13px] font-semibold text-label-secondary">
						모두의 시간
					</p>
					<AggregateSummary peak={aggregateResult.peak} />
				</div>
				<AvailabilityGrid
					mode="aggregate"
					columns={columns}
					countBySlot={aggregateResult.countBySlot}
					participantCount={aggregateResult.participantCount}
				/>
			</section>

			<section className="flex flex-col gap-3">
				<p className="ml-1 text-[13px] font-semibold text-label-secondary">
					위치
				</p>
				<AddressField token={token} initialAddress={initialAddress} />
				{/* Own Suspense boundary — getMidStation is an independent read from
				    the grids above and shouldn't hold up their render while it resolves. */}
				<Suspense fallback={<MidStationBannerSkeleton />}>
					<MidStationBanner token={token} />
				</Suspense>
			</section>
		</>
	);
};

/** Local fallback for JoinedRoomContent's own Suspense boundary — just the grids/address area, not the full page (BlurNav + InviteLink already rendered by the time this shows). */
const JoinedRoomContentSkeleton = () => (
	<div className="flex animate-pulse flex-col gap-6" aria-hidden="true">
		<div className="h-40 rounded-card bg-fill-tertiary" />
		<div className="h-40 rounded-card bg-fill-tertiary" />
		<div className="h-16 rounded-card bg-fill-tertiary" />
	</div>
);

const RoomPageSkeleton = () => (
	<main className="min-h-screen pb-10">
		<BlurNav title="" back={{ href: "/", label: "홈" }} />
		<div
			className="flex animate-pulse flex-col gap-3 px-5 pt-6"
			aria-hidden="true"
		>
			<div className="h-[68px] rounded-card bg-fill-tertiary" />
			<div className="h-40 rounded-card bg-fill-tertiary" />
		</div>
	</main>
);

export default RoomPage;
