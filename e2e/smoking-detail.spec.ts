import { expect, test } from "@playwright/test";

test.use({
	geolocation: { latitude: 37.5665, longitude: 126.978 },
	permissions: ["geolocation"],
});

// The list now lives behind the "목록" button over the map; open it to reach
// the spot rows.

test("tapping a spot row opens its detail sheet with name, category, address, and 길찾기", async ({
	page,
}) => {
	await page.goto("/smoking");
	await page.getByTestId("open-list").click();

	const firstRow = page.getByTestId("spot-row").first();
	const rowName = await firstRow.getByTestId("spot-row-name").textContent();
	await firstRow.click();

	const sheet = page.getByTestId("spot-detail-sheet");
	await expect(sheet).toBeVisible();
	await expect(sheet).toContainText(rowName ?? "");
	// One of the four fixed category labels (kit SPEC §3-2) must be shown.
	await expect(
		sheet.getByText(/실외 지정 흡연구역|실외 흡연부스|실내 흡연실|흡연구역/),
	).not.toHaveCount(0);

	// 길찾기 → Kakao Map cross-platform link.
	const directionsLink = sheet.getByRole("link", { name: "길찾기" });
	const href = await directionsLink.getAttribute("href");
	expect(href).toMatch(/^https:\/\/map\.kakao\.com\/link\/to\//);
});

test("tapping the address copies it and shows 복사됨", async ({ page }) => {
	await page.goto("/smoking");
	await page.getByTestId("open-list").click();
	await page.getByTestId("spot-row").first().click();

	const sheet = page.getByTestId("spot-detail-sheet");
	const address = sheet.getByTestId("spot-address");
	await expect(address).toBeVisible();
	await address.click();

	await expect(sheet.getByText("복사됨")).toBeVisible();
});

test("a spot with a source_reference_date 2+ years old shows the 기준일 warning", async ({
	page,
}) => {
	await page.goto("/smoking");
	await page.getByTestId("open-list").click();

	// 군위군청 (public/data/smoking_areas.json, reference_date 2022-07-12) surfaces
	// in the widened nearby list from 서울시청 and its date is past the 2-year cutoff.
	await page
		.getByTestId("spot-row")
		.filter({ hasText: "군위군청" })
		.first()
		.click();

	const sheet = page.getByTestId("spot-detail-sheet");
	await expect(
		sheet.getByText("2022년 기준 정보입니다. 현재는 운영하지 않을 수 있어요."),
	).toBeVisible();
});

test("pressing Escape closes the sheet", async ({ page }) => {
	await page.goto("/smoking");
	await page.getByTestId("open-list").click();
	await page.getByTestId("spot-row").first().click();

	const sheet = page.getByTestId("spot-detail-sheet");
	await expect(sheet).toBeVisible();

	await page.keyboard.press("Escape");
	await expect(sheet).not.toBeVisible();
});

test("closing the sheet returns focus to the row that opened it", async ({
	page,
}) => {
	await page.goto("/smoking");
	await page.getByTestId("open-list").click();

	// Clicking focuses the row (a <button>) before its onClick opens the sheet;
	// the list stays open under the detail sheet, so focus can return to the row.
	const firstRow = page.getByTestId("spot-row").first();
	await firstRow.click();

	const sheet = page.getByTestId("spot-detail-sheet");
	await expect(sheet).toBeVisible();

	await page.keyboard.press("Escape");
	await expect(sheet).not.toBeVisible();
	await expect(firstRow).toBeFocused();
});
