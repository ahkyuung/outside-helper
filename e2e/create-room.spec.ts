import { expect, test } from "@playwright/test";

// getSession() mocks a logged-in user unless E2E_LOGGED_OUT is set (lib/auth.ts),
// so /meet/new is reachable without any real auth setup here.
test("creating a room lands on its invite link", async ({ page }) => {
	await page.goto("/meet/new");

	await page.getByLabel("모임 이름").fill("저녁 약속");

	// Pick a 3-day range in the currently displayed month via the stable
	// data-date hooks (components/meet/MeetWeekRange.tsx) rather than the
	// locale-formatted day number/aria-label.
	const dayCells = page.locator("button[data-date]");
	await dayCells.nth(0).click(); // range start
	await dayCells.nth(2).click(); // range end, two days later

	await page.getByRole("button", { name: "만들고 링크 받기" }).click();

	// Excludes literal "/meet/new" — that URL itself would otherwise satisfy
	// `[^/]+$` before the post-submit redirect actually happens, which races
	// this assertion into a false-positive match on the form page.
	await expect(page).toHaveURL(/\/meet\/(?!new$)[^/]+$/);
	const inviteCard = page.getByText(/^http:\/\/localhost:3000\/meet\//);
	await expect(inviteCard).toBeVisible();
	await expect(page.getByRole("button", { name: "복사" })).toBeVisible();
});
