import Link from "next/link";

/**
 * 편집 대상 프리셋을 찾을 수 없을 때 — timer-guidelines.md §4.2 소속 라우트의
 * not-found 바운더리. 삭제되었거나 잘못된 주소로 들어온 경우.
 */
const EditPresetNotFound = () => (
	<main className="flex min-h-screen flex-col items-center justify-center gap-3 px-8 text-center">
		<p className="text-[17px] font-semibold text-label-primary">
			프리셋을 찾을 수 없습니다
		</p>
		<p className="text-[14px] text-label-secondary">
			삭제되었거나 잘못된 주소일 수 있습니다.
		</p>
		<Link
			href="/timer"
			className="mt-2 text-[16px] font-semibold text-tint-blue active:opacity-60"
		>
			목록으로
		</Link>
	</main>
);

export default EditPresetNotFound;
