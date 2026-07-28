import { expect, test } from "@playwright/test";

test("create a preset with three steps, then delete it from the list", async ({
	page,
}) => {
	await page.goto("/timer/new");

	await page.getByLabel("이름").fill("기본 나갈준비");

	const steps = [
		{ name: "샤워", minutes: "20" },
		{ name: "화장", minutes: "30" },
		{ name: "옷입기", minutes: "15" },
	];
	const addStep = page.getByRole("button", { name: "단계 추가" });
	for (let i = 0; i < steps.length; i++) {
		await addStep.click();
		await page.getByLabel(`${i + 1}번째 단계 이름`).fill(steps[i].name);
		await page.getByLabel(`${i + 1}번째 단계 분`).fill(steps[i].minutes);
	}

	await page.getByRole("button", { name: "저장" }).click();

	await expect(page).toHaveURL(/\/timer$/);
	await expect(page.getByText("기본 나갈준비")).toBeVisible();
	await expect(page.getByText("1시간 5분")).toBeVisible();

	await page.getByRole("button", { name: "기본 나갈준비 메뉴" }).click();
	await page.getByRole("menuitem", { name: "삭제" }).click();

	await expect(page.getByText("기본 나갈준비")).toHaveCount(0);
	await expect(page.getByText(/아직 프리셋이 없습니다/)).toBeVisible();
});

test("editing an unknown preset id shows the not-found page", async ({
	page,
}) => {
	await page.goto("/timer/does-not-exist/edit");

	await expect(page.getByText("프리셋을 찾을 수 없습니다")).toBeVisible();
	await page.getByRole("link", { name: "목록으로" }).click();
	await expect(page).toHaveURL(/\/timer$/);
});
