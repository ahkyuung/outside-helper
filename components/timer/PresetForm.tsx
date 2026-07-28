"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BlurNav } from "@/components/shell/BlurNav";
import { getStore } from "@/lib/timer/store";
import type { Preset, TaskItem } from "@/lib/timer/types";
import { TaskEditRow } from "./TaskEditRow";

const MIN_TASK_MINUTES = 1;
const DEFAULT_NEW_TASK_MINUTES = 5;

interface TaskDraft {
	id: string;
	name: string;
	minutes: number;
}

const toDraft = (task: TaskItem): TaskDraft => ({
	id: task.id,
	name: task.name,
	minutes: Math.max(MIN_TASK_MINUTES, Math.round(task.durationSec / 60)),
});

interface PresetFormProps {
	/** Omit to create a new preset; pass an existing one to edit it in place. */
	preset?: Preset;
}

/**
 * 프리셋 편집 폼 — timer-guidelines.md §4.2. Serves both `/timer/new` (no
 * `preset`) and `/timer/[id]/edit` (`preset` supplied): 저장 calls
 * `getStore().create` or `.update` depending on which, then routes back to
 * the list. Client Component: form state + writes to the localStorage-backed
 * store, neither of which a Server Component can do.
 */
export const PresetForm = ({ preset }: PresetFormProps) => {
	const router = useRouter();
	const [name, setName] = useState(preset?.name ?? "");
	const [tasks, setTasks] = useState<TaskDraft[]>(
		preset?.tasks.map(toDraft) ?? [],
	);

	const canSave =
		name.trim().length > 0 &&
		tasks.length > 0 &&
		tasks.every((task) => task.name.trim().length > 0);

	const addTask = () => {
		setTasks((prev) => [
			...prev,
			{ id: crypto.randomUUID(), name: "", minutes: DEFAULT_NEW_TASK_MINUTES },
		]);
	};

	const updateTask = (
		id: string,
		patch: Partial<Pick<TaskDraft, "name" | "minutes">>,
	) => {
		setTasks((prev) =>
			prev.map((task) => (task.id === id ? { ...task, ...patch } : task)),
		);
	};

	const removeTask = (id: string) => {
		setTasks((prev) => prev.filter((task) => task.id !== id));
	};

	const moveTask = (index: number, direction: -1 | 1) => {
		setTasks((prev) => {
			const target = index + direction;
			if (target < 0 || target >= prev.length) {
				return prev;
			}
			const next = [...prev];
			[next[index], next[target]] = [next[target], next[index]];
			return next;
		});
	};

	const handleSave = () => {
		if (!canSave) {
			return;
		}
		const items: TaskItem[] = tasks.map((task) => ({
			id: task.id,
			name: task.name.trim(),
			durationSec: Math.max(MIN_TASK_MINUTES, Math.round(task.minutes)) * 60,
		}));
		if (preset) {
			getStore().update({ ...preset, name: name.trim(), tasks: items });
		} else {
			getStore().create(name.trim(), items);
		}
		router.push("/timer");
	};

	return (
		<main className="min-h-screen pb-10">
			<BlurNav
				title="프리셋"
				back={{ href: "/timer", label: "취소" }}
				action={
					<button
						type="button"
						onClick={handleSave}
						disabled={!canSave}
						className="text-[17px] font-semibold text-tint-blue disabled:text-label-tertiary active:opacity-60"
					>
						저장
					</button>
				}
			/>
			<div className="px-5 pt-4">
				<label
					htmlFor="preset-name"
					className="mb-2 block text-[13px] font-semibold text-label-secondary"
				>
					이름
				</label>
				<input
					id="preset-name"
					type="text"
					value={name}
					onChange={(event) => setName(event.target.value)}
					placeholder="예: 기본 나갈준비"
					className="w-full rounded-card bg-white px-4 py-3 text-[16px] text-label-primary placeholder:text-label-tertiary focus:outline-none"
				/>

				<div className="mt-6 flex flex-col gap-2">
					{tasks.map((task, index) => (
						<TaskEditRow
							key={task.id}
							task={task}
							index={index}
							total={tasks.length}
							onNameChange={(value) => updateTask(task.id, { name: value })}
							onMinutesChange={(value) =>
								updateTask(task.id, { minutes: value })
							}
							onMoveUp={() => moveTask(index, -1)}
							onMoveDown={() => moveTask(index, 1)}
							onDelete={() => removeTask(task.id)}
						/>
					))}
				</div>

				<button
					type="button"
					onClick={addTask}
					className="mt-3 flex h-11 w-full items-center justify-center gap-1 rounded-btn bg-blue-wash text-[15.5px] font-semibold text-tint-blue active:opacity-80"
				>
					<Plus size={16} strokeWidth={1.8} />
					단계 추가
				</button>
			</div>
		</main>
	);
};
