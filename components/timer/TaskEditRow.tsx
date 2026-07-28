import { ChevronDown, ChevronUp, X } from "lucide-react";
import type { ChangeEvent } from "react";

interface TaskEditRowTask {
	id: string;
	name: string;
	minutes: number;
}

interface TaskEditRowProps {
	task: TaskEditRowTask;
	index: number;
	total: number;
	onNameChange: (name: string) => void;
	onMinutesChange: (minutes: number) => void;
	onMoveUp: () => void;
	onMoveDown: () => void;
	onDelete: () => void;
}

/**
 * 단계 편집 행 — timer-guidelines.md §3.2. Reorder is up/down buttons rather
 * than drag-and-drop (accessibility-first substitute the guideline calls out
 * explicitly; also keeps us off a dnd dependency per the plan's global
 * constraints). Every control gets its own position-based accessible label
 * since a form can have several rows with visually identical controls.
 */
export const TaskEditRow = ({
	task,
	index,
	total,
	onNameChange,
	onMinutesChange,
	onMoveUp,
	onMoveDown,
	onDelete,
}: TaskEditRowProps) => {
	const position = index + 1;

	const handleMinutesChange = (event: ChangeEvent<HTMLInputElement>) => {
		const raw = Number(event.target.value);
		onMinutesChange(Number.isFinite(raw) ? Math.max(1, Math.trunc(raw)) : 1);
	};

	return (
		<div className="flex items-center gap-2 rounded-card bg-white p-3">
			<div className="flex flex-col gap-1">
				<button
					type="button"
					aria-label={`${position}번째 단계 위로 이동`}
					onClick={onMoveUp}
					disabled={index === 0}
					className="flex h-11 w-11 items-center justify-center text-label-tertiary active:opacity-60 disabled:opacity-30"
				>
					<ChevronUp size={16} strokeWidth={1.8} />
				</button>
				<button
					type="button"
					aria-label={`${position}번째 단계 아래로 이동`}
					onClick={onMoveDown}
					disabled={index === total - 1}
					className="flex h-11 w-11 items-center justify-center text-label-tertiary active:opacity-60 disabled:opacity-30"
				>
					<ChevronDown size={16} strokeWidth={1.8} />
				</button>
			</div>

			<input
				type="text"
				aria-label={`${position}번째 단계 이름`}
				value={task.name}
				onChange={(event) => onNameChange(event.target.value)}
				placeholder="단계 이름"
				className="min-w-0 flex-1 border-b border-separator py-1 text-[16px] text-label-primary placeholder:text-label-tertiary focus:outline-none"
			/>

			<div className="flex shrink-0 items-center gap-1">
				<input
					type="number"
					min={1}
					inputMode="numeric"
					aria-label={`${position}번째 단계 분`}
					value={task.minutes}
					onChange={handleMinutesChange}
					className="w-12 border-b border-separator py-1 text-right text-[16px] text-label-primary focus:outline-none"
				/>
				<span className="text-[15px] text-label-secondary">분</span>
			</div>

			<button
				type="button"
				aria-label={`${position}번째 단계 삭제`}
				onClick={onDelete}
				className="flex h-11 w-11 items-center justify-center text-label-tertiary active:opacity-60"
			>
				<X size={18} strokeWidth={1.8} />
			</button>
		</div>
	);
};
