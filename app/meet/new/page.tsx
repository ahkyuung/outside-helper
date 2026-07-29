import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BlurNav } from "@/components/shell/BlurNav";
import { getSession } from "@/lib/auth";
import { NewRoomForm } from "./NewRoomForm";

/**
 * 방 만들기 (`/meet/new`) — meet-scheduler-guidelines.md §4.1. Gates on session
 * before rendering the form, per spec ("미로그인 → /auth/login 후 복귀").
 * Reuses the shared BlurNav shell rather than a distinct modal chrome —
 * design-guidelines.md §9 says not to invent a new navigation pattern, so
 * "취소" sits in the standard back-link slot.
 *
 * The page component itself is static (prerenders the BlurNav shell); the auth
 * check lives in <CreatorGate> inside <Suspense> because getSession() reads
 * cookies() once Supabase Auth is live, and Cache Components forbids a dynamic
 * cookies() read outside a Suspense boundary.
 */
const NewRoomPage = () => (
	<main className="min-h-screen pb-10">
		<BlurNav title="약속 만들기" back={{ href: "/", label: "취소" }} />
		<div className="px-5 pt-6">
			<Suspense fallback={<NewRoomFormSkeleton />}>
				<CreatorGate />
			</Suspense>
		</div>
	</main>
);

const CreatorGate = async () => {
	const session = await getSession();
	if (!session) {
		// Carry the return path so the magic-link flow lands back here.
		redirect("/auth/login?next=/meet/new");
	}
	return <NewRoomForm />;
};

const NewRoomFormSkeleton = () => (
	<div className="flex animate-pulse flex-col gap-6" aria-hidden="true">
		<div className="h-11 rounded-[10px] bg-fill-tertiary" />
		<div className="h-12 rounded-card bg-fill-tertiary" />
		<div className="h-72 rounded-card bg-fill-tertiary" />
		<div className="h-24 rounded-card bg-fill-tertiary" />
		<div className="h-[52px] rounded-btn bg-fill-tertiary" />
	</div>
);

export default NewRoomPage;
