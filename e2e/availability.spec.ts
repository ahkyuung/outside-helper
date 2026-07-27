import { expect, test } from "@playwright/test";
import { createRoom } from "./helpers";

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
