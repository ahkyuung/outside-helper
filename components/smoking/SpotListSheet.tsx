"use client";

import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import type { Spot, SpotWithDistance } from "@/lib/smoking/types";
import { SpotRow } from "./SpotRow";

interface SpotListSheetProps {
	spots: SpotWithDistance[] | null;
	loadError: boolean;
	/** False while the detail sheet is layered on top, so Escape closes the
	 * detail sheet only — not this list underneath it. */
	escapeActive: boolean;
	onRetry: () => void;
	onSelect: (spot: Spot) => void;
	onClose: () => void;
}

/**
 * Bottom sheet listing the nearby 흡연구역 — opened from the "목록" button over
 * the map so the map itself stays the primary, pannable surface. Scrolls
 * internally; a row tap opens SpotDetailSheet (which layers over this sheet,
 * so focus can return to the tapped row on close).
 */
export const SpotListSheet = ({
	spots,
	loadError,
	escapeActive,
	onRetry,
	onSelect,
	onClose,
}: SpotListSheetProps) => {
	const onCloseRef = useRef(onClose);
	onCloseRef.current = onClose;
	const escapeActiveRef = useRef(escapeActive);
	escapeActiveRef.current = escapeActive;

	useEffect(() => {
		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape" && escapeActiveRef.current) {
				onCloseRef.current();
			}
		};
		document.addEventListener("keydown", handleKeyDown);
		return () => document.removeEventListener("keydown", handleKeyDown);
	}, []);

	return (
		<>
			<button
				type="button"
				aria-label="닫기"
				onClick={onClose}
				className="fixed inset-0 z-20 cursor-default bg-black/30"
			/>
			<div
				data-testid="spot-list-sheet"
				role="dialog"
				aria-modal="true"
				aria-label="주변 흡연구역 목록"
				className="fixed inset-x-0 bottom-0 z-30 flex max-h-[80vh] flex-col rounded-t-[14px] bg-[rgba(249,249,249,.98)] shadow-[0_-4px_20px_rgba(0,0,0,.09)] backdrop-blur-2xl"
			>
				<div className="shrink-0 px-5 pt-2">
					<div className="mx-auto mb-2 h-[5px] w-9 rounded-[3px] bg-[rgba(60,60,67,.22)]" />
					<div className="flex items-center justify-between pb-2">
						<h2 className="text-[17px] font-semibold text-label-primary">
							주변 흡연구역
							{spots && spots.length > 0 ? (
								<span className="ml-1.5 text-label-tertiary">
									{spots.length}
								</span>
							) : null}
						</h2>
						<button
							type="button"
							onClick={onClose}
							aria-label="닫기"
							className="flex h-8 w-8 items-center justify-center rounded-full bg-fill-tertiary text-label-secondary active:opacity-70"
						>
							<X size={16} strokeWidth={2} />
						</button>
					</div>
				</div>

				<div className="min-h-0 flex-1 overflow-y-auto px-5 pb-8">
					{loadError ? (
						<div className="mt-8 text-center">
							<p className="text-[15.5px] text-label-secondary">
								데이터를 불러오지 못했어요.
							</p>
							<p className="mt-1 text-[13px] text-label-tertiary">
								잠시 후 다시 시도해 주세요.
							</p>
							<button
								type="button"
								onClick={onRetry}
								className="mt-3 rounded-btn bg-blue-wash px-4 py-2 text-[15px] font-medium text-tint-blue active:opacity-70"
							>
								다시 시도
							</button>
						</div>
					) : spots === null ? (
						<p className="mt-8 text-center text-[14px] text-label-tertiary">
							불러오는 중…
						</p>
					) : spots.length === 0 ? (
						<div className="mt-8 text-center">
							<p className="text-[15.5px] text-label-secondary">
								주변에 등록된 흡연구역이 없어요.
							</p>
							<p className="mt-1 text-[13px] text-label-tertiary">
								이 지역은 아직 데이터가 없을 수 있습니다.
							</p>
						</div>
					) : (
						spots.map((spot) => (
							<SpotRow key={spot.id} spot={spot} onSelect={onSelect} />
						))
					)}
				</div>
			</div>
		</>
	);
};
