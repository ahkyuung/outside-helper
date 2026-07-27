import { expect, type Page, test } from "@playwright/test";

// Reuses the same creation flow as e2e/create-room.spec.ts, returning just
// the invite token so this spec can open the room fresh.
const createRoom = async (page: Page): Promise<string> => {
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

test("joining a room, marking availability, and seeing the aggregate", async ({
	browser,
	page,
}) => {
	const token = await createRoom(page);

	// A fresh context = a fresh browser with no participant cookie, so the
	// room opens on the nickname sheet regardless of who created it.
	const context = await browser.newContext();
	const roomPage = await context.newPage();
	await roomPage.goto(`/meet/${token}`);

	await roomPage.getByPlaceholder("닉네임").fill("테스터");
	await roomPage.getByRole("button", { name: "참여하기" }).click();

	await expect(roomPage.getByText("내 가능 시간")).toBeVisible();

	const cells = roomPage.locator('[data-testid="grid-cell-mine"]');
	await cells.nth(0).click();
	await cells.nth(1).click();
	await expect(cells.nth(0)).toHaveAttribute("data-selected", "true");
	await expect(cells.nth(1)).toHaveAttribute("data-selected", "true");

	// Wait for the debounced autosave to actually land before reloading.
	await expect(roomPage.getByText("저장됨")).toBeVisible();

	await roomPage.reload();
	await expect(cells.nth(0)).toHaveAttribute("data-selected", "true");
	await expect(cells.nth(1)).toHaveAttribute("data-selected", "true");

	await expect(roomPage.getByText("가장 많이 겹치는 시간")).toBeVisible();

	await context.close();
});
