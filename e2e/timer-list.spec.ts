import { expect, test } from "@playwright/test";

test("home routes to timer; empty state shows", async ({ page }) => {
	await page.goto("/");
	const row = page.getByRole("link", { name: /나갈 준비 타이머/ });
	await expect(row).toBeVisible();
	await row.click();
	await expect(page).toHaveURL(/\/timer$/);
	await expect(page.getByText(/아직 프리셋이 없습니다/)).toBeVisible();
	await expect(page.getByRole("link", { name: "새 프리셋" })).toBeVisible();
});
