import { Suspense } from "react";
import { MagicLinkForm } from "@/components/magic-link-form";

export default function Page() {
	return (
		<div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10">
			<div className="w-full max-w-sm">
				{/* MagicLinkForm reads `next` via useSearchParams — needs a Suspense
				    boundary so the login route can still be statically rendered. */}
				<Suspense>
					<MagicLinkForm />
				</Suspense>
			</div>
		</div>
	);
}
