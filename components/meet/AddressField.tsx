"use client";

import { Check, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveLocation } from "@/app/meet/actions";
import { cn } from "@/lib/utils";

const GEOCODE_FAILED_MESSAGE =
	"주소를 찾지 못했습니다. 동/도로명을 포함해 주세요.";
const SAVED_LABEL_DURATION_MS = 1600;

interface AddressFieldProps {
	token: string;
	initialAddress?: string;
}

/**
 * 주소 입력 — meet-scheduler-guidelines.md §3.5. On success, `router.refresh()`
 * re-runs the room page's Server Components so `MidStationBanner` recomputes
 * off the newly saved location — same pattern as NicknameSheet's post-join
 * refresh. The button briefly confirms "설정됨" (the same reverting-
 * confirmation pattern as InviteLink's "복사됨") so there's a visible signal
 * that the save actually landed, not just that the click happened.
 * Geocoding failure isn't red (design §3.5, §8: color isn't the sole state
 * channel) — just a secondary-tone Footnote under the field.
 *
 * `initialAddress` seeds the field from the participant's already-saved
 * address (`currentParticipant(token).address`) so a reload doesn't blank
 * out what they already set — same idea as AvailabilityGrid's
 * `initialSelectedIsos`.
 */
export const AddressField = ({ token, initialAddress }: AddressFieldProps) => {
	const router = useRouter();
	const [address, setAddress] = useState(initialAddress ?? "");
	const [isPending, startTransition] = useTransition();
	const [error, setError] = useState<string | null>(null);
	const [saved, setSaved] = useState(false);

	const canSubmit = address.trim().length > 0 && !isPending;

	const handleSubmit = () => {
		setError(null);
		startTransition(async () => {
			const result = await saveLocation(token, address.trim());
			if (!result.ok) {
				setError(GEOCODE_FAILED_MESSAGE);
				return;
			}
			setSaved(true);
			setTimeout(() => setSaved(false), SAVED_LABEL_DURATION_MS);
			router.refresh();
		});
	};

	return (
		<div className="rounded-card bg-white p-4">
			<div className="flex h-[38px] items-center gap-2 rounded-[10px] bg-fill-tertiary px-3">
				<Search size={16} strokeWidth={2} className="text-label-secondary" />
				<label htmlFor="address-input" className="sr-only">
					주소
				</label>
				<input
					id="address-input"
					value={address}
					onChange={(event) => setAddress(event.target.value)}
					placeholder="동, 도로명으로 검색"
					className="h-full flex-1 bg-transparent text-[16px] text-label-primary placeholder:text-label-secondary focus:outline-none"
				/>
			</div>
			<div className="mt-3 flex justify-end">
				<button
					type="button"
					onClick={handleSubmit}
					disabled={!canSubmit}
					className={cn(
						"flex items-center gap-1 rounded-pill px-4 py-2 text-[15px] font-semibold transition-colors active:opacity-80 disabled:opacity-40",
						saved
							? "bg-green-wash text-green-text"
							: "bg-blue-wash text-tint-blue",
					)}
				>
					{saved ? (
						<>
							<Check size={15} strokeWidth={2} />
							설정됨
						</>
					) : isPending ? (
						"설정하는 중"
					) : (
						"이 주소로 설정"
					)}
				</button>
			</div>
			{error ? (
				<p className="mt-2 text-[13.5px] text-label-secondary">{error}</p>
			) : null}
		</div>
	);
};
