import { notFound } from "next/navigation";
import { Suspense } from "react";
import { InviteLink } from "@/components/meet/InviteLink";
import { BlurNav } from "@/components/shell/BlurNav";
import { getRoomByToken } from "../actions";

// Same VERCEL_URL/localhost fallback as app/layout.tsx's metadataBase — an
// invite link has to be an absolute URL so it's shareable outside the app.
const SITE_URL = process.env.VERCEL_URL
	? `https://${process.env.VERCEL_URL}`
	: "http://localhost:3000";

interface RoomPageProps {
	params: Promise<{ token: string }>;
}

/**
 * 방 화면 (`/meet/[token]`) — MINIMAL for Cycle 2: just the room name and
 * invite link, enough for `/meet/new` to redirect somewhere real. The full
 * flow (nickname sheet, availability grid, aggregate, location banner) is
 * Cycle 3 — meet-scheduler-guidelines.md §4.2.
 *
 * `params` and `getRoomByToken` (the in-memory mock repo, which gains rooms
 * at runtime and can never be prerendered/cached) are read inside RoomContent
 * rather than here, so that async work sits behind a Suspense boundary —
 * Cache Components requires uncached reads to be inside one.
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

	const inviteUrl = `${SITE_URL}/meet/${room.inviteToken}`;

	return (
		<main className="min-h-screen pb-10">
			<BlurNav title={room.name} back={{ href: "/", label: "홈" }} />
			<div className="flex flex-col gap-3 px-5 pt-6">
				<InviteLink url={inviteUrl} />
				<p className="text-center text-[13.5px] text-label-secondary">
					링크를 복사해 공유하세요.
				</p>
			</div>
		</main>
	);
};

const RoomPageSkeleton = () => (
	<main className="min-h-screen pb-10">
		<BlurNav title="" back={{ href: "/", label: "홈" }} />
		<div
			className="flex animate-pulse flex-col gap-3 px-5 pt-6"
			aria-hidden="true"
		>
			<div className="h-[68px] rounded-card bg-fill-tertiary" />
		</div>
	</main>
);

export default RoomPage;
