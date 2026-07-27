import { expect, type Page } from "@playwright/test";

/**
 * Creates a room via `/meet/new` and returns its invite token. Shared by
 * every spec that needs an existing room as a starting point (availability,
 * mid-station) — `e2e/create-room.spec.ts` keeps its own inline version
 * since that flow itself, plus its invite-link assertions, is what that
 * spec is testing.
 */
export const createRoom = async (page: Page): Promise<string> => {
	await page.goto("/meet/new");
	await page.getByLabel("모임 이름").fill("스터디 모임");

	const dayCells = page.locator("button[data-date]");
	await dayCells.nth(0).click();
	await dayCells.nth(1).click();

	await page.getByRole("button", { name: "만들고 링크 받기" }).click();
	// Excludes literal "/meet/new" — that URL itself would otherwise satisfy
	// `[^/]+$` before the post-submit redirect actually happens, which races
	// this assertion into a false-positive match on the form page.
	await expect(page).toHaveURL(/\/meet\/(?!new$)[^/]+$/);

	const token = page.url().split("/meet/").at(-1);
	if (!token) {
		throw new Error("room creation did not redirect to a token URL");
	}
	return token;
};
