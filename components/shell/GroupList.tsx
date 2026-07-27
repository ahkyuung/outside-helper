import type { LucideIcon } from "lucide-react";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { DISABLED_ICON_COLOR } from "@/lib/design-tokens";
import { cn } from "@/lib/utils";
import { IconChip } from "./IconChip";

interface GroupListProps {
	children: ReactNode;
}

/**
 * Settings-style grouped list card — design-guidelines.md §4.2.
 * White card, radius 16; rows are direct children (GroupRow).
 */
export const GroupList = ({ children }: GroupListProps) => (
	<div className="overflow-hidden rounded-card bg-white">{children}</div>
);

interface GroupRowProps {
	icon?: LucideIcon;
	iconColor?: string;
	title: string;
	value?: string;
	href?: string;
	disabled?: boolean;
	onClick?: () => void;
}

/**
 * One row in a GroupList. Separator sits inset 55px when an icon is present,
 * 15px otherwise, and is removed on the last row via `group-last`.
 * Disabled rows show "준비 중", drop the chevron, and are not tappable.
 */
export const GroupRow = ({
	icon: Icon,
	iconColor = DISABLED_ICON_COLOR,
	title,
	value,
	href,
	disabled = false,
	onClick,
}: GroupRowProps) => {
	const body = (
		<div
			className={cn(
				"flex min-h-12 items-center gap-3 pl-4",
				disabled && "opacity-[.42]",
			)}
		>
			{Icon ? (
				<IconChip
					icon={Icon}
					color={disabled ? DISABLED_ICON_COLOR : iconColor}
				/>
			) : null}
			<div
				className={cn(
					"flex flex-1 items-center justify-between gap-2 border-b border-separator py-3 pr-4 group-last:border-b-0",
					Icon ? "" : "pl-1",
				)}
			>
				<span className="text-[16.5px] font-semibold text-label-primary">
					{title}
				</span>
				{disabled ? (
					<span className="text-[15px] text-label-tertiary">준비 중</span>
				) : (
					<span className="flex items-center gap-1">
						{value ? (
							<span className="text-[15px] text-label-tertiary">{value}</span>
						) : null}
						{href ? (
							<ChevronRight
								size={17}
								strokeWidth={1.8}
								className="text-label-tertiary"
							/>
						) : null}
					</span>
				)}
			</div>
		</div>
	);

	if (disabled) {
		return <div className="group">{body}</div>;
	}

	if (href) {
		return (
			<Link href={href} className="group block active:opacity-80">
				{body}
			</Link>
		);
	}

	return (
		<button
			type="button"
			onClick={onClick}
			className="group block w-full text-left active:opacity-80"
		>
			{body}
		</button>
	);
};
