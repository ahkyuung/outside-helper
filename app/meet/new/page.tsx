import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BlurNav } from "@/components/shell/BlurNav";
import { getSession } from "@/lib/auth";
import { NewRoomForm } from "./NewRoomForm";

/**
 * 방 만들기 (`/meet/new`) — meet-scheduler-guidelines.md §4.1. Server
 * Component: gates on session before rendering, per spec ("미로그인 →
 * /auth/login 후 복귀"). Reuses the shared BlurNav shell rather than a
 * distinct modal chrome — design-guidelines.md §9 says not to invent a new
 * navigation pattern, so "취소" sits in the standard back-link slot.
 */
const NewRoomPage = async () => {
	// TODO (tomorrow): once Supabase Auth backs getSession() it will read
	// cookies() internally, which makes this call dynamic per-request —
	// wrap this in its own <Suspense> boundary then so the rest of the page
	// shell can still prerender ahead of the auth check.
	const session = await getSession();
	if (!session) {
		redirect("/auth/login");
	}

	return (
		<main className="min-h-screen pb-10">
			<BlurNav title="약속 만들기" back={{ href: "/", label: "취소" }} />
			<div className="px-5 pt-6">
				{/* NewRoomForm reads the current date client-side (Calendar's
				    "today" highlight), which Cache Components treats as dynamic —
				    Suspense lets the static shell above still prerender. */}
				<Suspense fallback={<NewRoomFormSkeleton />}>
					<NewRoomForm />
				</Suspense>
			</div>
		</main>
	);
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
