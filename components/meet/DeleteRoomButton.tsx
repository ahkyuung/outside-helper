"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteRoom } from "@/app/meet/actions";

interface DeleteRoomButtonProps {
	token: string;
}

/**
 * 생성자 전용 "관리(삭제)" — meet-scheduler-guidelines.md §4.2, rendered into
 * BlurNav's right-side `action` slot. Kept as its own Client Component
 * (rather than threading an onClick through GroupRow) because GroupRow's
 * module has no "use client" directive — a Server Component can render this
 * component as a child, but couldn't hand GroupRow a function prop directly.
 *
 * The confirm step is a small custom alert matching design-guidelines.md
 * §5.2's native-alert shape (width 272, radius 14, separator/opaque divider)
 * rather than a new shadcn Dialog dependency — one usage site, no Rule-of-
 * Three case for pulling in @radix-ui/react-alert-dialog this cycle.
 */
export const DeleteRoomButton = ({ token }: DeleteRoomButtonProps) => {
	const router = useRouter();
	const [open, setOpen] = useState(false);
	const [isPending, startTransition] = useTransition();

	const handleConfirm = () => {
		startTransition(async () => {
			await deleteRoom(token);
			router.push("/");
		});
	};

	return (
		<>
			<button
				type="button"
				onClick={() => setOpen(true)}
				className="text-[17px] text-tint-blue active:opacity-60"
			>
				관리
			</button>
			{open ? (
				<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-8">
					<div className="w-full max-w-[272px] overflow-hidden rounded-[14px] bg-[rgba(249,249,249,.96)] text-center backdrop-blur-xl">
						<div className="px-4 py-4">
							<p className="text-[17px] font-semibold text-label-primary">
								모임을 삭제할까요
							</p>
							<p className="mt-1 text-[13px] text-label-secondary">
								삭제하면 참여자의 가능 시간도 모두 사라지며 되돌릴 수 없습니다.
							</p>
						</div>
						<div className="flex border-t border-[rgba(60,60,67,.29)]">
							<button
								type="button"
								onClick={() => setOpen(false)}
								disabled={isPending}
								className="flex-1 border-r border-[rgba(60,60,67,.29)] py-3 text-[17px] text-tint-blue active:bg-black/5 disabled:opacity-40"
							>
								취소
							</button>
							<button
								type="button"
								onClick={handleConfirm}
								disabled={isPending}
								className="flex-1 py-3 text-[17px] font-semibold text-red active:bg-black/5 disabled:opacity-40"
							>
								{isPending ? "삭제하는 중" : "삭제"}
							</button>
						</div>
					</div>
				</div>
			) : null}
		</>
	);
};
