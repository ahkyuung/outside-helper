import { expect, test } from "@playwright/test";

test("홈페이지가 렌더된다", async ({ page }) => {
	await page.goto("/");
	await expect(page).toHaveTitle(/./);
	await expect(page.locator("body")).toBeVisible();
});
