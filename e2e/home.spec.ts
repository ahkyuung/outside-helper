import { expect, test } from "@playwright/test";

test("home lists features and routes", async ({ page }) => {
	await page.goto("/");
	await expect(page.getByRole("heading", { name: "밖에서" })).toBeVisible();
	const meet = page.getByRole("link", { name: /약속시간 잡기/ });
	await expect(meet).toBeVisible();
	await expect(page.getByText("흡연구역")).toBeVisible();
	await expect(page.getByText("준비 중")).toBeVisible(); // smoking disabled
	await meet.click();
	await expect(page).toHaveURL(/\/meet\/new/);
});

test("smoking placeholder", async ({ page }) => {
	await page.goto("/smoking");
	await expect(page.getByText(/곧 열립니다|준비/)).toBeVisible();
});
