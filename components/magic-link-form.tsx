"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

/**
 * Passwordless magic-link sign-in for the room creator (약속 생성자만 로그인,
 * spec §5). `signInWithOtp` emails a link that lands on /auth/callback, which
 * exchanges the code for a session and returns the user to `next` (e.g.
 * /meet/new). Participants never see this — they join anonymously by token.
 */
export function MagicLinkForm({
	className,
	...props
}: React.ComponentPropsWithoutRef<"div">) {
	const searchParams = useSearchParams();
	const next = searchParams.get("next") ?? "/";
	const [email, setEmail] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [isLoading, setIsLoading] = useState(false);
	const [sent, setSent] = useState(false);

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		const supabase = createClient();
		setIsLoading(true);
		setError(null);
		try {
			const { error } = await supabase.auth.signInWithOtp({
				email,
				options: {
					emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
				},
			});
			if (error) throw error;
			setSent(true);
		} catch (err: unknown) {
			setError(err instanceof Error ? err.message : "오류가 발생했어요");
		} finally {
			setIsLoading(false);
		}
	};

	if (sent) {
		return (
			<div className={cn("flex flex-col gap-6", className)} {...props}>
				<Card>
					<CardHeader>
						<CardTitle className="text-2xl">메일을 확인하세요</CardTitle>
						<CardDescription>
							<span className="font-medium">{email}</span>로 로그인 링크를
							보냈어요. 메일의 링크를 열면 로그인됩니다.
						</CardDescription>
					</CardHeader>
				</Card>
			</div>
		);
	}

	return (
		<div className={cn("flex flex-col gap-6", className)} {...props}>
			<Card>
				<CardHeader>
					<CardTitle className="text-2xl">로그인</CardTitle>
					<CardDescription>
						이메일로 로그인 링크를 보내드려요. 비밀번호는 필요 없어요.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<form onSubmit={handleSubmit}>
						<div className="flex flex-col gap-6">
							<div className="grid gap-2">
								<Label htmlFor="email">이메일</Label>
								<Input
									id="email"
									type="email"
									placeholder="me@example.com"
									required
									value={email}
									onChange={(e) => setEmail(e.target.value)}
								/>
							</div>
							{error && <p className="text-sm text-red-500">{error}</p>}
							<Button type="submit" className="w-full" disabled={isLoading}>
								{isLoading ? "보내는 중..." : "로그인 링크 받기"}
							</Button>
						</div>
					</form>
				</CardContent>
			</Card>
		</div>
	);
}
