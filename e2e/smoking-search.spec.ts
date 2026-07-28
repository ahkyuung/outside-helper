import { expect, test } from "@playwright/test";

test.use({
	geolocation: { latitude: 37.5665, longitude: 126.978 },
	permissions: ["geolocation"],
});

// "서울역" appears in 5 records' name/address in public/data/smoking_areas.json
// — a real substring, under the 20-result cap.
const QUERY = "서울역";

test("searching shows matching results after the debounce, and selecting one opens its detail sheet", async ({
	page,
}) => {
	await page.goto("/smoking");

	await page.getByPlaceholder("이름, 주소로 검색").fill(QUERY);

	const results = page.getByTestId("search-result-row");
	// 300ms debounce + async store.search — Playwright's expect polls past it.
	await expect(results.first()).toBeVisible();
	const count = await results.count();
	expect(count).toBeGreaterThan(0);
	expect(count).toBeLessThanOrEqual(20);

	const firstResultName = await results
		.first()
		.getByTestId("search-result-name")
		.textContent();
	await results.first().click();

	const sheet = page.getByTestId("spot-detail-sheet");
	await expect(sheet).toBeVisible();
	await expect(sheet).toContainText(firstResultName ?? "");
});

test("closing a sheet opened from a search result returns focus to the search input", async ({
	page,
}) => {
	await page.goto("/smoking");

	const searchInput = page.getByPlaceholder("이름, 주소로 검색");
	await searchInput.fill(QUERY);

	const results = page.getByTestId("search-result-row");
	await expect(results.first()).toBeVisible();
	// Selecting a result unmounts the results dropdown (and the clicked row
	// with it) in the same commit that opens the sheet — app/smoking/page.tsx
	// can't restore focus to a since-removed row, so it falls back to this
	// still-mounted search input instead.
	await results.first().click();

	const sheet = page.getByTestId("spot-detail-sheet");
	await expect(sheet).toBeVisible();

	await page.keyboard.press("Escape");
	await expect(sheet).not.toBeVisible();
	await expect(searchInput).toBeFocused();
});
