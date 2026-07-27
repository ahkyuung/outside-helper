"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

const COPIED_LABEL_DURATION_MS = 1600;

interface InviteLinkProps {
	url: string;
}

/**
 * 초대 링크 카드 — meet-scheduler-guidelines.md §3.6, reusing the "복사"
 * pattern from design-guidelines.md §5.5. Copy state reverts on its own
 * after 1.6s; icon + label + color all change together so the confirmation
 * isn't color-only (design-guidelines.md §8).
 */
export const InviteLink = ({ url }: InviteLinkProps) => {
	const [copied, setCopied] = useState(false);

	const handleCopy = async () => {
		await navigator.clipboard.writeText(url);
		setCopied(true);
		setTimeout(() => setCopied(false), COPIED_LABEL_DURATION_MS);
	};

	return (
		<div className="flex items-center gap-3 rounded-card bg-white p-4">
			<p className="flex-1 truncate text-[15.5px] text-label-primary">{url}</p>
			<button
				type="button"
				onClick={handleCopy}
				className={cn(
					"flex shrink-0 items-center gap-1 rounded-pill px-4 py-2 text-[15px] font-semibold transition-colors active:opacity-80",
					copied
						? "bg-green-wash text-green-text"
						: "bg-blue-wash text-tint-blue",
				)}
			>
				{copied ? (
					<>
						<Check size={15} strokeWidth={2} />
						복사됨
					</>
				) : (
					<>
						<Copy size={15} strokeWidth={2} />
						복사
					</>
				)}
			</button>
		</div>
	);
};
