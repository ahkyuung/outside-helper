import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

interface BlurNavProps {
	title: string;
	back?: { href: string; label: string };
	action?: ReactNode;
}

/**
 * Sticky blurred navigation bar — design-guidelines.md §1 (bg/nav) + §4.
 * Centered title, optional left back-link, optional right action slot.
 */
export const BlurNav = ({ title, back, action }: BlurNavProps) => (
	<div
		className="sticky top-0 z-10 h-11 px-4 backdrop-blur-xl"
		style={{ backgroundColor: "rgba(249,249,249,.88)" }}
	>
		<div className="relative flex h-11 items-center justify-center">
			<div className="absolute left-0 flex items-center">
				{back ? (
					<Link
						href={back.href}
						className="flex items-center gap-0.5 text-tint-blue active:opacity-60"
					>
						<ChevronLeft size={21} strokeWidth={1.8} />
						<span className="text-[17px]">{back.label}</span>
					</Link>
				) : null}
			</div>
			<h1 className="max-w-[60%] truncate text-[17px] font-semibold text-label-primary">
				{title}
			</h1>
			<div className="absolute right-0 flex items-center">{action}</div>
		</div>
	</div>
);
