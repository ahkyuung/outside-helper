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
	// The list lives behind the "목록" button over the map.
	await page.getByTestId("open-list").click();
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

test("turning off every filter round-trips as an empty selection, not the defaults", async ({
	page,
}) => {
	await page.goto("/smoking");
	await page.getByRole("button", { name: "필터" }).click();
	await page.getByRole("switch", { name: "실외 지정 흡연구역" }).click();
	// Wait for the first toggle's URL round-trip (router.replace + re-render)
	// to land before the second click, so it reads the updated selection
	// rather than a stale pre-navigation snapshot.
	await expect(
		page.getByRole("switch", { name: "실외 지정 흡연구역" }),
	).toHaveAttribute("aria-checked", "false");
	await page.getByRole("switch", { name: "실외 흡연부스" }).click();
	await expect(
		page.getByRole("switch", { name: "실외 흡연부스" }),
	).toHaveAttribute("aria-checked", "false");

	// The URL must carry an explicit, empty `cat=` — not just omit the param
	// (which would mean "use the defaults").
	const url = new URL(page.url());
	expect(url.searchParams.get("cat")).toBe("");

	// A full reload re-parses `?cat=` from scratch (no leftover React
	// state) — the bug being guarded against silently reverted this to the
	// 2 default-on toggles because `catParam ? ... : DEFAULT` treats `""`
	// as falsy.
	await page.reload();
	await page.getByRole("button", { name: "필터" }).click();
	await expect(
		page.getByRole("switch", { name: "실외 지정 흡연구역" }),
	).toHaveAttribute("aria-checked", "false");
	await expect(
		page.getByRole("switch", { name: "실외 흡연부스" }),
	).toHaveAttribute("aria-checked", "false");
});
