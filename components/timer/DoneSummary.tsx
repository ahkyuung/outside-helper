import { Check } from "lucide-react";
import Link from "next/link";
import { formatPlan } from "@/lib/timer/duration";

interface DoneSummaryProps {
	expectedSec: number;
	actualSec: number;
}

/**
 * 완료 화면 — timer-guidelines.md §3.6: "예상 65분 · 실제 72분 (+7분)", the
 * over-amount in red and only shown when the run actually ran long.
 * `actualSec` is already the finished run's total — RunScreen only renders
 * this once `status === 'done'`, so there's nothing left ticking here.
 */
export const DoneSummary = ({ expectedSec, actualSec }: DoneSummaryProps) => {
	const overMinutes = Math.max(0, Math.round((actualSec - expectedSec) / 60));

	return (
		<main className="flex min-h-screen flex-col items-center justify-center gap-4 px-8 text-center">
			<div className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-green">
				<Check size={18} strokeWidth={2.2} className="text-white" />
			</div>
			<h1 className="text-[26px] font-bold tracking-[-0.025em] text-label-primary">
				준비 완료
			</h1>
			<p className="text-[15.5px] text-label-secondary">
				예상 {formatPlan(expectedSec)} · 실제{" "}
				{formatPlan(Math.round(actualSec))}
				{overMinutes > 0 ? (
					<span className="text-red"> (+{overMinutes}분)</span>
				) : null}
			</p>
			<Link
				href="/timer"
				className="mt-4 flex h-11 items-center justify-center rounded-btn bg-blue-wash px-6 text-[16px] font-semibold text-tint-blue active:opacity-80"
			>
				처음으로
			</Link>
		</main>
	);
};
