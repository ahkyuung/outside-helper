import { expect, type Page, test } from "@playwright/test";

/** Creates a preset with two 1분(=60초) steps via the real editor UI — the
 * same seeding approach as `timer-edit.spec.ts` — so the run screen has
 * short, deterministic durations to drive with `page.clock`. */
const createTestPreset = async (page: Page): Promise<void> => {
	await page.goto("/timer/new");
	await page.getByLabel("이름").fill("테스트");

	const steps = [
		{ name: "샤워", minutes: "1" },
		{ name: "화장", minutes: "1" },
	];
	const addStep = page.getByRole("button", { name: "단계 추가" });
	for (let i = 0; i < steps.length; i++) {
		await addStep.click();
		await page.getByLabel(`${i + 1}번째 단계 이름`).fill(steps[i].name);
		await page.getByLabel(`${i + 1}번째 단계 분`).fill(steps[i].minutes);
	}

	await page.getByRole("button", { name: "저장" }).click();
	await expect(page).toHaveURL(/\/timer$/);
};

test("run screen counts down, goes overtime, advances, and completes", async ({
	page,
}) => {
	await createTestPreset(page);

	// Install the fake clock only once we're past setup — everything from
	// here on (the run screen's Date.now()-driven tick + our fastForwards)
	// runs on virtual time. `install()` alone still lets time drift forward
	// in real time (handy for letting a page load naturally); `pauseAt` right
	// after freezes it, so every later `fastForward` is exact regardless of
	// how much real wall-clock time the test itself takes.
	await page.clock.install();
	await page.clock.pauseAt(new Date());

	await page.getByText("테스트").click();
	await expect(page).toHaveURL(/\/timer\/[^/]+\/run$/);
	await expect(page.getByTestId("clock")).toHaveText("01:00");

	await page.getByRole("button", { name: "시작" }).click();

	await page.clock.fastForward("00:30");
	await expect(page.getByTestId("clock")).toHaveText("00:30");

	// 30s more pushes total elapsed past the 60s task duration → overtime.
	await page.clock.fastForward("00:35");
	await expect(page.getByTestId("clock")).toContainText("+");
	await expect(page.getByText("초과")).toBeVisible();

	await page.getByRole("button", { name: "넘어가기" }).click();
	await expect(page.getByRole("heading", { name: "화장" })).toBeVisible();

	await page.getByRole("button", { name: "완료" }).click();
	await expect(page.getByText("준비 완료")).toBeVisible();
});

test("skipping right at the overtime crossing leaves no stuck flash overlay", async ({
	page,
}) => {
	await createTestPreset(page);

	await page.clock.install();
	await page.clock.pauseAt(new Date());

	await page.getByText("테스트").click();
	await expect(page).toHaveURL(/\/timer\/[^/]+\/run$/);

	await page.getByRole("button", { name: "시작" }).click();

	// Two 30s hops land exactly on the 60s task boundary (both grid-aligned
	// to the 250ms tick), so the running→overtime crossing tick — which
	// turns the flash on and schedules its own +400ms "turn back off"
	// timeout — is the last thing this fastForward processes. That 400ms
	// timeout's target is past this call's target, so it's still pending:
	// the flash is on, and stays on, until something else clears it.
	await page.clock.fastForward("00:30");
	await page.clock.fastForward("00:30");
	await expect(page.getByTestId("flash-overlay")).toHaveCount(1);

	// 넘어가기 within that pending 400ms window — before the timeout would
	// have cleared it on its own — must still turn the overlay off itself.
	await page.getByRole("button", { name: "넘어가기" }).click();
	await expect(page.getByTestId("flash-overlay")).toHaveCount(0);
});

test("opening the run screen for an unknown preset id shows not-found", async ({
	page,
}) => {
	await page.goto("/timer/does-not-exist/run");
	await expect(page.getByText("프리셋을 찾을 수 없습니다")).toBeVisible();
});
