import { expect, type Page, test } from "@playwright/test";
import { createRoom } from "./helpers";

const joinAndSetAddress = async (
	page: Page,
	token: string,
	nickname: string,
	address: string,
) => {
	await page.goto(`/meet/${token}`);
	await page.getByPlaceholder("닉네임").fill(nickname);
	await page.getByRole("button", { name: "참여하기" }).click();
	await expect(page.getByText("내 가능 시간")).toBeVisible();

	await page.getByPlaceholder("동, 도로명으로 검색").fill(address);
	await page.getByRole("button", { name: "이 주소로 설정" }).click();
	// Waits for the save to actually land (not just the click to register) —
	// AddressField briefly confirms "설정됨" on success.
	await expect(page.getByText("설정됨")).toBeVisible();
};

test("두 참여자가 주소를 입력하면 중간 지하철역 배너가 뜬다", async ({
	page,
	browser,
}) => {
	const token = await createRoom(page);

	const contextA = await browser.newContext();
	const pageA = await contextA.newPage();
	await joinAndSetAddress(pageA, token, "참여자A", "서울시 성동구 성수동");

	const contextB = await browser.newContext();
	const pageB = await contextB.newPage();
	// By the time B's own save confirms, A's has already landed in the
	// shared (in-memory, single dev-server-process) repo, so B's own
	// post-save `router.refresh()` picks up both locations — no extra
	// reload needed, same as a real user would see.
	await joinAndSetAddress(pageB, token, "참여자B", "서울시 강남구 역삼동");

	await expect(pageB.getByText(/중간 거리 지하철역은 .+입니다/)).toBeVisible();

	await contextA.close();
	await contextB.close();
});
