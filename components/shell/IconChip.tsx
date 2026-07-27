import type { LucideIcon } from "lucide-react";

interface IconChipProps {
	icon: LucideIcon;
	color: string;
	size?: number;
}

/**
 * 29×29 rounded-square icon chip — design-guidelines.md §4.8, meet-scheduler-guidelines.md §1.
 * Background is the category color; icon is always white, stroke 1.8.
 */
export const IconChip = ({ icon: Icon, color, size = 29 }: IconChipProps) => (
	<div
		className="flex shrink-0 items-center justify-center rounded-chip"
		style={{ width: size, height: size, backgroundColor: color }}
	>
		<Icon size={17} strokeWidth={1.8} className="text-white" />
	</div>
);
