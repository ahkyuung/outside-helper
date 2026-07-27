"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { joinRoom } from "@/app/meet/actions";

const NICKNAME_MAX_LENGTH = 20;

interface NicknameSheetProps {
	token: string;
	roomName: string;
}

/**
 * 닉네임 시트 — meet-scheduler-guidelines.md §4.2 step 1. Rendered in place
 * of the rest of the room content until a participant cookie exists.
 * Anonymous: no login, just a nickname passed to `joinRoom`.
 *
 * `router.refresh()` (rather than a client-side view swap) re-runs the room
 * page's Server Components after joinRoom's cookie is set, so the same
 * `currentParticipant` read that gated this sheet now resolves to a real
 * participant and the page renders the joined view.
 */
export const NicknameSheet = ({ token, roomName }: NicknameSheetProps) => {
	const router = useRouter();
	const [nickname, setNickname] = useState("");
	const [isPending, startTransition] = useTransition();
	const [error, setError] = useState<string | null>(null);

	const canSubmit = nickname.trim().length > 0 && !isPending;

	const handleSubmit = () => {
		setError(null);
		startTransition(async () => {
			try {
				await joinRoom(token, nickname.trim());
				router.refresh();
			} catch {
				setError("참여하지 못했습니다. 잠시 후 다시 시도해 주세요.");
			}
		});
	};

	return (
		<div className="rounded-card bg-white p-6">
			<div className="mx-auto mb-5 h-[5px] w-9 rounded-full bg-separator" />
			<p className="text-center text-[26px] font-bold tracking-[-0.025em] text-label-primary">
				{roomName}
			</p>
			<p className="mt-2 text-center text-[13px] text-label-secondary">
				닉네임으로 참여합니다. 로그인이 필요하지 않습니다.
			</p>
			<label htmlFor="nickname-input" className="sr-only">
				닉네임
			</label>
			<input
				id="nickname-input"
				value={nickname}
				onChange={(event) => setNickname(event.target.value)}
				placeholder="닉네임"
				maxLength={NICKNAME_MAX_LENGTH}
				className="mt-5 h-11 w-full rounded-[10px] bg-fill-tertiary px-3 text-center text-[16px] text-label-primary placeholder:text-label-tertiary"
			/>
			<button
				type="button"
				onClick={handleSubmit}
				disabled={!canSubmit}
				className="mt-4 h-[52px] w-full rounded-btn bg-tint-blue text-[17px] font-semibold text-white transition-opacity active:opacity-80 disabled:opacity-40"
			>
				{isPending ? "참여하는 중" : "참여하기"}
			</button>
			{error ? (
				<p className="mt-3 text-center text-[13.5px] text-label-secondary">
					{error}
				</p>
			) : null}
		</div>
	);
};
