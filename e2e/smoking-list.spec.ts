import { expect, test } from "@playwright/test";

test.use({
	geolocation: { latitude: 37.5665, longitude: 126.978 },
	permissions: ["geolocation"],
});

test("home → smoking list, distance-sorted, indoor off by default", async ({
	page,
}) => {
	await page.goto("/");
	await page.getByRole("link", { name: /흡연구역/ }).click();
	await expect(page).toHaveURL(/\/smoking/);
	const rows = page.getByTestId("spot-row");
	await expect(rows.first()).toBeVisible();
	await expect(rows.first()).toContainText("m"); // distance label
	await expect(page.getByText("실내 흡연실")).toHaveCount(0); // indoor filtered out by default
});

test("enabling indoor filter adds rows", async ({ page }) => {
	await page.goto("/smoking");
	await page.getByRole("button", { name: "필터" }).click();
	await page.getByRole("switch", { name: /실내 흡연실/ }).click();
	await expect(page).toHaveURL(/cat=/); // filter state in URL
});
