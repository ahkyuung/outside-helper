import { expect, test } from "@playwright/test";

// After merging all three features to main, the home lists them all as active
// rows under 모든 기능. (The old "흡연구역 준비 중" placeholder is gone — /smoking
// is a real screen now, covered by e2e/smoking-list.spec.ts.)
test("home lists all features and routes to meet", async ({ page }) => {
	await page.goto("/");
	await expect(page.getByRole("heading", { name: "밖에서" })).toBeVisible();
	await expect(page.getByRole("link", { name: /약속시간 잡기/ })).toBeVisible();
	await expect(
		page.getByRole("link", { name: /나갈 준비 타이머/ }),
	).toBeVisible();
	await expect(page.getByRole("link", { name: /흡연구역/ })).toBeVisible();

	await page.getByRole("link", { name: /약속시간 잡기/ }).click();
	await expect(page).toHaveURL(/\/meet\/new/);
});
