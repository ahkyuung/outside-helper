"use client";

import type { PointerEvent, ReactNode } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { saveAvailability } from "@/app/meet/actions";
import { quantizeLevel } from "@/lib/meet/aggregate";
import type { Slot } from "@/lib/meet/types";
import { cn } from "@/lib/utils";

const SAVE_DEBOUNCE_MS = 600;
const WEEKDAY_LABELS = ["일", "월", "화", "수", "목", "금", "토"];
// Row-label column width and the corner spacer above it must match so the
// header row's date columns line up with the body's cell columns.
const LABEL_COLUMN_CLASS = "w-12 shrink-0";

interface SlotColumn {
	date: string;
	slots: Slot[];
}

// Anchored at UTC noon (same trick as lib/meet/slots.ts) purely to read the
// weekday back out — no time-of-day math happens here.
const formatColumnHeader = (date: string): string => {
	const [year, month, day] = date.split("-").map(Number);
	const weekday =
		WEEKDAY_LABELS[new Date(Date.UTC(year, month - 1, day, 12)).getUTCDay()];
	return `${month}/${day}(${weekday})`;
};

const formatRowLabel = (hour: number, minute: number): string =>
	minute === 0 ? `${hour}시` : `${hour}:${minute.toString().padStart(2, "0")}`;

interface MineModeProps {
	mode: "mine";
	token: string;
	columns: SlotColumn[];
	initialSelectedIsos: string[];
}

interface AggregateModeProps {
	mode: "aggregate";
	columns: SlotColumn[];
	countBySlot: Record<string, number>;
	participantCount: number;
}

type AvailabilityGridProps = MineModeProps | AggregateModeProps;

/**
 * when2meet-style date × time grid — meet-scheduler-guidelines.md §3.3. One
 * component covers both the editable "내 선택" mode and the read-only
 * "집계" mode: they share the exact same header/row/cell skeleton and only
 * differ in what a cell renders and whether it's interactive, so this is one
 * component with a `mode` branch rather than two near-duplicate ones.
 */
export const AvailabilityGrid = (props: AvailabilityGridProps) =>
	props.mode === "aggregate" ? (
		<AggregateGrid {...props} />
	) : (
		<MineGrid {...props} />
	);

const GridFrame = ({
	columns,
	renderCell,
	onPointerMove,
}: {
	columns: SlotColumn[];
	renderCell: (slot: Slot) => ReactNode;
	onPointerMove?: (event: PointerEvent<HTMLDivElement>) => void;
}) => {
	const rows = columns[0]?.slots ?? [];

	return (
		// 가로 스크롤 — meet-scheduler-guidelines.md §3.3 (열: 만남주 내 날짜).
		<div className="overflow-x-auto" onPointerMove={onPointerMove}>
			<div className="inline-flex flex-col gap-[3px]">
				<div className="flex gap-[3px]">
					<div className={LABEL_COLUMN_CLASS} />
					{columns.map((column) => (
						<div
							key={column.date}
							className="w-11 shrink-0 text-center text-[13px] font-semibold text-label-secondary"
						>
							{formatColumnHeader(column.date)}
						</div>
					))}
				</div>
				{rows.map((rowSlot, rowIndex) => (
					<div
						key={`${rowSlot.hour}-${rowSlot.minute}`}
						className="flex items-center gap-[3px]"
					>
						<div
							className={cn(
								LABEL_COLUMN_CLASS,
								"pr-1 text-right text-[12.5px] text-label-secondary",
							)}
						>
							{formatRowLabel(rowSlot.hour, rowSlot.minute)}
						</div>
						{columns.map((column) => (
							<div key={column.date} className="shrink-0">
								{renderCell(column.slots[rowIndex])}
							</div>
						))}
					</div>
				))}
			</div>
		</div>
	);
};

type PaintMode = "select" | "erase";
type SaveStatus = "idle" | "saving" | "saved" | "error";

const SAVE_STATUS_COPY: Record<SaveStatus, string> = {
	idle: "변경 사항이 자동으로 저장됩니다.",
	saving: "저장 중",
	saved: "저장됨",
	error: "저장하지 못했습니다. 다시 시도해 주세요.",
};

/**
 * Finds which cell is visually under a pointer's screen coordinates via
 * `elementFromPoint` instead of relying on `pointerenter`/`event.target`.
 * Touch pointers implicitly capture to their pointerdown target per the
 * Pointer Events spec, so as a finger drags across other cells their
 * `pointerenter` never fires and `event.target` stays pinned to the first
 * cell — coordinate-based lookup sidesteps that entirely, for both mouse and
 * touch.
 */
const isoAtPoint = (x: number, y: number): string | null => {
	const el = document.elementFromPoint(x, y);
	return el instanceof HTMLElement
		? (el.closest<HTMLElement>("[data-iso]")?.dataset.iso ?? null)
		: null;
};

const MineGrid = ({ token, columns, initialSelectedIsos }: MineModeProps) => {
	const [selected, setSelected] = useState<Set<string>>(
		() => new Set(initialSelectedIsos),
	);
	const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
	const isDraggingRef = useRef(false);
	const paintModeRef = useRef<PaintMode>("select");
	const hasMountedRef = useRef(false);
	const isSavingRef = useRef(false);
	const queuedIsosRef = useRef<string[] | null>(null);

	// Sends `isos`, and — if another edit landed while this request was in
	// flight — immediately sends that too once it resolves. Never runs two
	// saveAvailability calls concurrently: both are unconditional full-set
	// overwrites with no ordering guard, so if an older request's response
	// arrived after a newer one's, it would silently revert the selection to
	// a stale value.
	const runSave = useCallback(
		(isos: string[]) => {
			isSavingRef.current = true;
			setSaveStatus("saving");
			saveAvailability(token, isos)
				.then(() => {
					const queued = queuedIsosRef.current;
					queuedIsosRef.current = null;
					if (queued) {
						runSave(queued);
					} else {
						isSavingRef.current = false;
						setSaveStatus("saved");
					}
				})
				.catch(() => {
					isSavingRef.current = false;
					setSaveStatus("error");
				});
		},
		[token],
	);

	// Debounced autosave, no separate save button — meet-scheduler-guidelines.md
	// §4.2 step 2. Skips the first run so loading a grid that already matches
	// the saved selection doesn't fire a redundant save.
	useEffect(() => {
		if (!hasMountedRef.current) {
			hasMountedRef.current = true;
			return;
		}

		const isos = [...selected];
		const timeout = setTimeout(() => {
			if (isSavingRef.current) {
				queuedIsosRef.current = isos;
			} else {
				runSave(isos);
			}
		}, SAVE_DEBOUNCE_MS);

		return () => clearTimeout(timeout);
	}, [selected, runSave]);

	const applyPaint = (iso: string, paintMode: PaintMode) => {
		setSelected((prev) => {
			const isSelected = prev.has(iso);
			if (paintMode === "select" ? isSelected : !isSelected) {
				return prev; // already in the target state — skip the re-render
			}
			const next = new Set(prev);
			if (paintMode === "select") {
				next.add(iso);
			} else {
				next.delete(iso);
			}
			return next;
		});
	};

	// 첫 칸의 상태가 드래그 방향(칠/지움)을 결정 — meet-scheduler-guidelines.md
	// §3.3. A plain tap is just a one-cell drag stroke, so no separate
	// tap-vs-drag branch is needed.
	const handlePointerDown = (
		event: PointerEvent<HTMLButtonElement>,
		iso: string,
	) => {
		event.preventDefault();
		const paintMode: PaintMode = selected.has(iso) ? "erase" : "select";
		paintModeRef.current = paintMode;
		isDraggingRef.current = true;
		applyPaint(iso, paintMode);
	};

	const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
		if (!isDraggingRef.current) {
			return;
		}
		const iso = isoAtPoint(event.clientX, event.clientY);
		if (iso) {
			applyPaint(iso, paintModeRef.current);
		}
	};

	useEffect(() => {
		const endDrag = () => {
			isDraggingRef.current = false;
		};
		window.addEventListener("pointerup", endDrag);
		window.addEventListener("pointercancel", endDrag);
		return () => {
			window.removeEventListener("pointerup", endDrag);
			window.removeEventListener("pointercancel", endDrag);
		};
	}, []);

	return (
		<div>
			<GridFrame
				columns={columns}
				onPointerMove={handlePointerMove}
				renderCell={(slot) => {
					const isSelected = selected.has(slot.iso);
					return (
						<button
							type="button"
							data-testid="grid-cell-mine"
							data-iso={slot.iso}
							data-selected={isSelected}
							aria-pressed={isSelected}
							aria-label={`${slot.date} ${formatRowLabel(slot.hour, slot.minute)}`}
							onPointerDown={(event) => handlePointerDown(event, slot.iso)}
							className={cn(
								"h-9 w-11 rounded-chip border transition-colors",
								isSelected
									? "border-meet bg-meet"
									: "border-separator bg-white",
							)}
							style={{ touchAction: "none" }}
						/>
					);
				}}
			/>
			<p className="mt-2 text-[13px] text-label-secondary">
				{SAVE_STATUS_COPY[saveStatus]}
			</p>
		</div>
	);
};

const AggregateGrid = ({
	columns,
	countBySlot,
	participantCount,
}: AggregateModeProps) => (
	<GridFrame
		columns={columns}
		renderCell={(slot) => {
			const count = countBySlot[slot.iso] ?? 0;
			const level = quantizeLevel(count, participantCount);
			return (
				<div
					role="img"
					aria-label={`${slot.date} ${formatRowLabel(slot.hour, slot.minute)}, ${count}명 가능`}
					className={cn(
						"flex h-9 w-11 items-center justify-center rounded-chip border",
						level === 0 && "border-separator bg-white",
						level === 1 && "border-transparent bg-meet-wash-1",
						level === 2 && "border-transparent bg-meet-wash-2",
						level === 3 && "border-transparent bg-meet-wash-3",
						level === 4 && "border-transparent bg-meet",
					)}
				>
					{level === 4 ? (
						<span className="text-[11px] font-semibold text-white">
							{count}
						</span>
					) : null}
				</div>
			);
		}}
	/>
);
