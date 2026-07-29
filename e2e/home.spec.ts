import { expect, test } from "@playwright/test";

// 나갈 준비 타이머 · 흡연구역 are live links. 약속시간 잡기 is held as "준비 중"
// (disabled, no login setup yet) — see app/page.tsx — so it renders as text with
// a 준비 중 badge, not a link.
test("home lists features; meet is 준비 중, others route", async ({ page }) => {
	await page.goto("/");
	await expect(page.getByRole("heading", { name: "밖에서" })).toBeVisible();

	// 약속시간 잡기 present but disabled: no link role, shows 준비 중.
	await expect(page.getByText("약속시간 잡기")).toBeVisible();
	await expect(page.getByText("준비 중")).toBeVisible();
	await expect(page.getByRole("link", { name: /약속시간 잡기/ })).toHaveCount(
		0,
	);

	// The other two are live links.
	await expect(
		page.getByRole("link", { name: /나갈 준비 타이머/ }),
	).toBeVisible();
	await expect(page.getByRole("link", { name: /흡연구역/ })).toBeVisible();

	await page.getByRole("link", { name: /흡연구역/ }).click();
	await expect(page).toHaveURL(/\/smoking/);
});
