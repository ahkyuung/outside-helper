import {
	CATEGORY_LABEL,
	type Category,
	FILTERABLE_CATEGORIES,
} from "@/lib/smoking/types";
import { cn } from "@/lib/utils";

interface FilterPanelProps {
	categories: Category[];
	onChange: (categories: Category[]) => void;
}

/**
 * 3-toggle filter panel — smoking-guidelines.md §3.2 / kit SPEC §3-3. A
 * controlled component: it owns no state of its own, just renders
 * `categories` and reports the next set through `onChange` — the caller
 * (`/smoking`) is the single place that reads/writes the `?cat=` URL query
 * (kit §3-3: filter state lives in the URL, not localStorage), so parsing
 * logic isn't duplicated between this component and the page.
 */
export const FilterPanel = ({ categories, onChange }: FilterPanelProps) => {
	const handleToggle = (category: Category) => {
		const next = categories.includes(category)
			? categories.filter((c) => c !== category)
			: [...categories, category];
		onChange(next);
	};

	return (
		<div className="mx-5 mt-3 rounded-card bg-white px-4">
			{FILTERABLE_CATEGORIES.map((category, index) => {
				const checked = categories.includes(category);
				return (
					<div
						key={category}
						className={cn(
							"flex items-center justify-between py-3",
							index > 0 && "border-t border-separator",
						)}
					>
						<div>
							<p className="text-[16px] text-label-primary">
								{CATEGORY_LABEL[category]}
							</p>
							{category === "indoor_smoking_room" ? (
								<p className="mt-0.5 text-[12.5px] text-label-secondary">
									업소 이용 시에만
								</p>
							) : null}
						</div>
						<button
							type="button"
							role="switch"
							aria-checked={checked}
							aria-label={CATEGORY_LABEL[category]}
							onClick={() => handleToggle(category)}
							className={cn(
								"relative h-[31px] w-[51px] shrink-0 rounded-pill transition-colors",
								checked ? "bg-tint-blue" : "bg-fill-tertiary",
							)}
						>
							<span
								aria-hidden="true"
								className={cn(
									"absolute top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow transition-transform",
									checked ? "translate-x-[22px]" : "translate-x-[2px]",
								)}
							/>
						</button>
					</div>
				);
			})}
		</div>
	);
};
