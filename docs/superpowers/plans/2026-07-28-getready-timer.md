# 나갈 준비 타이머 (Get-Ready Timer) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A get-ready timer: register presets of named tasks with durations, then run a preset that steps through each task with a large countdown (overtime in red), driven by 시작/중단/넘어가기 — all client-side, saved to localStorage.

**Architecture:** Next.js App Router, mobile-first iOS-HIG UI. Presets persist to localStorage behind a `PresetStore` seam (Supabase impl deferred, `//TODO`). Timer time-math is pure (`lib/timer/engine.ts`, `now` injected) and unit-tested; the run screen injects `Date.now()` on a 250ms tick. No backend, no auth — fully working now.

**Tech Stack:** Next.js (App Router, TS strict), Tailwind + shadcn/ui, Biome, Playwright (E2E, `page.clock`), vitest (unit), lucide-react. Package manager yarn. Branch `feat/getready-timer` (off main).

## Global Constraints

- Package manager **yarn**; delete any `package-lock.json` npm creates. Only `yarn.lock`.
- **No new runtime deps expected** (Web Audio, localStorage, `crypto.randomUUID` are built-in; reorder via up/down buttons, no dnd lib). If any lib is truly needed: multi-signal vetting + `yarn audit` + `npm audit --audit-level=high` before adding — download count is not a sole gate.
- No secrets (local-only). The `store.supabase.ts` stub is deferred (`//TODO`, needs auth later); the app must build/run/test with NO backend.
- iOS HIG design is authoritative: `guides/design/design-guidelines.md` + `guides/design/timer-guidelines.md`. Category `timer` = purple `#AF52DE` + Lucide `alarm-clock`.
- Code style (CLAUDE.md): readability first; Rule of Three (extract shared only at 3+ uses); arrow functions only; async/await only; `UPPER_SNAKE_CASE` consts / `camelCase` else.
- App Router: Server Components by default; the run/edit screens are Client Components (state/timers); `error.tsx`/`not-found.tsx` where a route can fail (missing preset id).
- ControlBar is **3 fixed buttons** (시작 · 중단 · 넘어가기), always visible, state toggles enable/disable only — never collapsed to a 2-button toggle.
- Per cycle: `yarn e2e` + `yarn test` pass; `code-reviewer` agent before any push; git private; do NOT push from implementer (controller reviews then pushes).
- Copy tone (design §6): 존댓말, no `!`/emoji, units 붙여쓰기 (`20분`, `+7분`, `2/3`).

---

## CYCLE 0 — Shared infra + timer domain + store seam

### Task 0.1: Bring shared infra from meet-scheduler + timer token

**Files (bring via git, do NOT re-author):**
- `components/shell/{IconChip,BlurNav,GroupList}.tsx`, `lib/design-tokens.ts`, `tailwind.config.ts`, `app/globals.css`, `vitest.config.ts`
- Modify: `package.json` (vitest devDep + `test`/`test:watch` scripts), `tailwind.config.ts` (+ `timer` token)

- [ ] **Step 1:** `git checkout feat/meet-scheduler -- components/shell lib/design-tokens.ts tailwind.config.ts app/globals.css vitest.config.ts`. These are the shared iOS shell + tokens + vitest config, identical to meet-scheduler (single source, no divergence).
- [ ] **Step 2:** `yarn add -D vitest` (vet: `yarn audit` + `npm audit --audit-level=high`; delete any `package-lock.json`). Add `"test": "vitest run"`, `"test:watch": "vitest"` to `package.json` scripts.
- [ ] **Step 3:** Add `timer` color to `tailwind.config.ts` `theme.extend.colors`: `timer: "#AF52DE"` (import a `TIMER_COLOR` const from `lib/design-tokens.ts` alongside the existing `MEET_COLOR`/`DISABLED_ICON_COLOR` pattern, and add `export const TIMER_COLOR = "#AF52DE"` to `lib/design-tokens.ts`).
- [ ] **Step 4:** `yarn build` + `yarn lint` clean, no `package-lock.json`. Commit `chore: shared iOS shell + tokens + vitest + timer token`.

### Task 0.2: Domain types + duration helpers (unit TDD)

**Files:** Create `lib/timer/types.ts`, `lib/timer/duration.ts`; Test `lib/timer/duration.test.ts`

**Interfaces:**
- Produces: `TaskItem {id,name,durationSec}`, `Preset {id,name,tasks,createdAt}`, `RunState {presetId,index,startedAt:number|null,elapsedBeforeSec,status:'idle'|'running'|'paused'|'done'}`.
- `totalPlanSec(tasks: TaskItem[]): number`; `formatPlan(sec: number): string` (`"1시간 5분"`, `"20분"`, `"45초"`); `formatClock(remainingSec: number): string` (`>=0` → `"MM:SS"`; `<0` → `"+MM:SS"`, both zero-padded, minutes uncapped).

- [ ] **Step 1: Write failing test** `duration.test.ts`:
```ts
import { describe, it, expect } from 'vitest'
import { totalPlanSec, formatPlan, formatClock } from './duration'
it('totals task durations', () => {
  expect(totalPlanSec([{id:'a',name:'x',durationSec:1200},{id:'b',name:'y',durationSec:1800}])).toBe(3000)
})
it('formats plan durations', () => {
  expect(formatPlan(3000)).toBe('50분')
  expect(formatPlan(3900)).toBe('1시간 5분')
  expect(formatPlan(45)).toBe('45초')
})
it('formats clock with overtime sign', () => {
  expect(formatClock(65)).toBe('01:05')
  expect(formatClock(0)).toBe('00:00')
  expect(formatClock(-72)).toBe('+01:12')
})
```
- [ ] **Step 2: Run** `yarn test lib/timer/duration.test.ts` → FAIL.
- [ ] **Step 3: Implement** `types.ts` + `duration.ts` (arrow fns; `formatClock` uses `Math.floor(Math.abs)`; minutes = `Math.floor(abs/60)`, secs `abs%60`).
- [ ] **Step 4: Run** → PASS. Commit `feat: timer domain types + duration helpers`.

### Task 0.3: Timer engine (unit TDD)

**Files:** Create `lib/timer/engine.ts`; Test `lib/timer/engine.test.ts`

**Interfaces:**
- Produces (all pure, `now` = epoch ms injected):
  - `elapsedSec(run: RunState, now: number): number` = `elapsedBeforeSec + (startedAt!=null ? (now-startedAt)/1000 : 0)`.
  - `remainingSec(task: TaskItem, run: RunState, now: number): number`; `overSec(task, run, now): number` = `max(0, -remaining)`.
  - `startRun(presetId: string): RunState` (idle, index 0); `start(run, now)`, `pause(run, now)`, `skip(run, preset, now): RunState`.

- [ ] **Step 1: Write failing test** `engine.test.ts`:
```ts
import { describe, it, expect } from 'vitest'
import { startRun, start, pause, skip, elapsedSec, remainingSec, overSec } from './engine'
const P = { id:'p', name:'준비', createdAt:'', tasks:[
  {id:'t1',name:'샤워',durationSec:1200},{id:'t2',name:'화장',durationSec:1800} ] }
it('idle → start accrues elapsed from now', () => {
  const r0 = startRun('p'); expect(r0.status).toBe('idle')
  const r1 = start(r0, 1_000_000); expect(r1.status).toBe('running')
  expect(elapsedSec(r1, 1_000_000 + 30_000)).toBe(30)
  expect(remainingSec(P.tasks[0], r1, 1_000_000 + 30_000)).toBe(1170)
})
it('pause freezes elapsed, resume continues', () => {
  const r = start(startRun('p'), 0)
  const paused = pause(r, 10_000)          // 10s in
  expect(paused.status).toBe('paused')
  expect(elapsedSec(paused, 999_999)).toBe(10)   // frozen regardless of now
  const resumed = start(paused, 100_000)
  expect(elapsedSec(resumed, 100_000 + 5_000)).toBe(15)  // 10 + 5
})
it('overtime after zero', () => {
  const r = start(startRun('p'), 0)
  expect(overSec(P.tasks[0], r, 1_260_000)).toBe(60)     // 1200s task, 1260s elapsed → +60
})
it('skip advances index and resets elapsed; last → done', () => {
  const r = start(startRun('p'), 0)
  const s1 = skip(r, P, 50_000); expect(s1.index).toBe(1); expect(s1.status).toBe('running'); expect(elapsedSec(s1, 50_000)).toBe(0)
  const s2 = skip(s1, P, 60_000); expect(s2.status).toBe('done')
})
```
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** `engine.ts`. `skip`: `next = run.index+1`; if `next >= preset.tasks.length` → `{...run, status:'done', startedAt:null}`; else `{...run, index:next, elapsedBeforeSec:0, startedAt: run.status==='running' ? now : null}`.
- [ ] **Step 4: Run** → PASS. Commit `feat: timer engine (pure, now-injected)`.

### Task 0.4: PresetStore seam (local now, supabase stub)

**Files:** Create `lib/timer/store.ts`, `lib/timer/store.local.ts`, `lib/timer/store.supabase.ts`; Test `lib/timer/store.local.test.ts`

**Interfaces:**
- Produces: `PresetStore` = `{ list(): Preset[]; get(id): Preset|null; create(name: string, tasks: Omit<TaskItem,'id'>[]): Preset; update(preset: Preset): void; remove(id: string): void }`; `getStore(): PresetStore`.
- localStorage key `getready.presets`; ids via `crypto.randomUUID()`. `getStore()` returns local impl now; `store.supabase.ts` is a `//TODO` stub throwing `notWired`.

- [ ] **Step 1: Write failing test** `store.local.test.ts` — use a `localStorage` shim in `vitest.config.ts` env `jsdom` (or a minimal in-memory mock injected): create→list returns it; update mutates; remove deletes; get(unknown)→null. (Keep the store pure enough to accept an injected storage for testing, e.g. `createLocalStore(storage = globalThis.localStorage)`.)
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** `store.ts` (interface + `getStore`), `store.local.ts` (`createLocalStore(storage)`; JSON in `getready.presets`), `store.supabase.ts` (stub methods `throw new Error('TODO: wire Supabase preset store (needs auth)')`, each with `//TODO`). If jsdom isn't already the vitest env, set per-file `// @vitest-environment jsdom` on the store test.
- [ ] **Step 4: Run** → PASS. Commit `feat: PresetStore seam (localStorage + supabase stub)`.

### Cycle 0 gate
- [ ] `yarn test` all pass; `yarn build` pass; `yarn lint` clean; no `package-lock.json`. `code-reviewer` → fix → (controller pushes after review).

---

## CYCLE 1 — Preset list + home row

### Task 1.1: Home row + /timer list

**Files:** Modify `app/page.tsx` (add timer row to 모든 기능 list); Create `app/timer/page.tsx`, `components/timer/PresetCard.tsx`; Test `e2e/timer-list.spec.ts`

**Interfaces:**
- Consumes: `getStore`, `totalPlanSec`, `formatPlan`, shell `BlurNav`/`GroupList`/`GroupRow`/`IconChip`, `TIMER_COLOR`.
- Produces: `/timer` route; home has a `alarm-clock` row → `/timer`.

- [ ] **Step 1: Write failing E2E** `e2e/timer-list.spec.ts`:
```ts
import { test, expect } from '@playwright/test'
test('home routes to timer; empty state shows', async ({ page }) => {
  await page.goto('/')
  const row = page.getByRole('link', { name: /나갈 준비 타이머/ })
  await expect(row).toBeVisible()
  await row.click()
  await expect(page).toHaveURL(/\/timer$/)
  await expect(page.getByText(/아직 프리셋이 없습니다/)).toBeVisible()
  await expect(page.getByRole('link', { name: '새 프리셋' })).toBeVisible()
})
```
- [ ] **Step 2: Run** `yarn e2e e2e/timer-list.spec.ts` → FAIL.
- [ ] **Step 3: Implement** `app/page.tsx` — this branch's home is the create-next-app template; replace it with the iOS home shell (Large Title "밖에서" + 모든 기능 `GroupList`) carrying only the **timer row** (purple `alarm-clock` → `/timer`); a disabled 흡연구역 "준비 중" row is optional (keep the home minimal — timer row is the only active one on this branch). `app/timer/page.tsx` — Client Component reading `getStore().list()` (localStorage is client-only): `BlurNav` (back "홈", title "나갈 준비") + `PresetCard` list + bottom "새 프리셋" link (→ `/timer/new`) + empty-state copy per design §4.1. `PresetCard`: name + `formatPlan(totalPlanSec(tasks))` + task summary.
- [ ] **Step 4: Run** → PASS. Commit `feat: home timer row + preset list`.

### Cycle 1 gate
- [ ] `yarn e2e` + `yarn test` pass; lint clean; no lockfile; `code-reviewer` → fix → push.

---

## CYCLE 2 — Preset editor (create / edit / delete)

### Task 2.1: Preset editor form

**Files:** Create `app/timer/new/page.tsx`, `app/timer/[id]/edit/page.tsx`, `app/timer/[id]/edit/not-found.tsx`, `components/timer/PresetForm.tsx`, `components/timer/TaskEditRow.tsx`; Test `e2e/timer-edit.spec.ts`

**Interfaces:**
- Consumes: `getStore`, types.
- Produces: create/edit/delete flow writing to the store.

- [ ] **Step 1: Write failing E2E** `e2e/timer-edit.spec.ts`: goto `/timer/new`; type 이름 "기본 나갈준비"; add three tasks (샤워 20, 화장 30, 옷입기 15); 저장 → back on `/timer` with a `PresetCard` showing "기본 나갈준비" + "1시간 5분"; open its `…` → 삭제 → card gone (empty state returns).
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** `PresetForm` (Client): name field + `TaskEditRow` list (name text + minutes number input, "분" suffix; delete `x`; up/down reorder buttons — no dnd lib) + "+ 단계 추가"; 저장 → `getStore().create/update` → `router.push('/timer')`. Min 1분 per task; 저장 disabled if name empty or 0 tasks. `/timer/[id]/edit` loads via `getStore().get(id)` → `notFound()` if null. Delete lives on the `PresetCard` `…` menu on `/timer` (calls `getStore().remove`). Style per design §3.1/§3.2/§4.2.
- [ ] **Step 4: Run** → PASS. Commit `feat: preset editor (create/edit/delete)`.

### Cycle 2 gate
- [ ] `yarn e2e` + `yarn test` pass; lint clean; no lockfile; `code-reviewer` → fix → push.

---

## CYCLE 3 — Run screen + alert + completion

### Task 3.1: Run screen wired to engine

**Files:** Create `app/timer/[id]/run/page.tsx`, `components/timer/RunScreen.tsx`, `components/timer/{TimerDisplay,StepProgress,ControlBar,NextUp,DoneSummary}.tsx`, `lib/timer/alert.ts`, `lib/timer/runStorage.ts`; Test `e2e/timer-run.spec.ts`

**Interfaces:**
- Consumes: engine (`startRun/start/pause/skip/elapsedSec/remainingSec/overSec`), `duration` (`formatClock`), `getStore`.
- Produces: full run flow with reload-restore.

- [ ] **Step 1: Write failing E2E** `e2e/timer-run.spec.ts` using Playwright clock:
```ts
import { test, expect } from '@playwright/test'
test('run steps through tasks with overtime', async ({ page }) => {
  await page.clock.install()
  // seed a preset via the editor (or a helper), then open its run screen:
  // ...create "테스트" preset with 샤워 60초, 화장 60초 (use short durations)...
  // start
  await page.getByRole('button', { name: '시작' }).click()
  await page.clock.fastForward('00:30')
  await expect(page.getByTestId('clock')).toHaveText('00:30')   // remaining shown counts down
  await page.clock.fastForward('01:00')                          // past zero → overtime
  await expect(page.getByTestId('clock')).toContainText('+')
  await page.getByRole('button', { name: '넘어가기' }).click()   // → task 2
  await expect(page.getByText('화장')).toBeVisible()
  await page.getByRole('button', { name: '넘어가기' }).click()   // last → done
  await expect(page.getByText('준비 완료')).toBeVisible()
})
```
(Adjust selectors to the real markup; key asserts: countdown, overtime `+`, task advance, completion.)
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement**: `runStorage.ts` (save/load/clear `RunState` in `getready.run`). `RunScreen` (Client): loads preset by id (`notFound()` if missing), restores or inits `RunState`, ticks every 250ms with `Date.now()`, renders `StepProgress` + `TimerDisplay` (`formatClock(remainingSec)`; red + `+` when over; `data-testid="clock"`) + `NextUp` + `ControlBar` (**3 fixed buttons** 시작/중단/넘어가기 with state-based disabled per design §3.5). On a tick crossing zero (prev remaining > 0 && now ≤ 0) fire `alert.ts` (Web Audio beep — AudioContext unlocked on the 시작 tap; `navigator.vibrate?.(...)`; red flash). 넘어가기 on last → `status:'done'` → `DoneSummary` (`formatPlan` expected vs actual + over). Close `x` clears run + routes to `/timer`. `app/timer/[id]/run/page.tsx` renders `RunScreen`.
- [ ] **Step 4: Run** → PASS. Commit `feat: run screen + alert + completion`.

### Cycle 3 gate
- [ ] `yarn e2e` full + `yarn test` pass; lint clean; no lockfile; `code-reviewer` → fix → push. Confirm the `store.supabase.ts` `//TODO` is the only deferred seam.

---

## Self-Review (against spec)
- **Spec coverage:** localStorage + PresetStore seam ✓ 0.4; overtime+manual skip ✓ 3.1; timestamp engine + reload restore ✓ 0.3/3.1; 3 fixed buttons ✓ 3.1/§3.5; purple `alarm-clock` home row ✓ 0.1/1.1; preset CRUD + reorder ✓ 2.1; alert (beep/vibrate/flash) ✓ 3.1; done summary ✓ 3.1; no new deps ✓ (Global Constraints). 
- **Placeholders:** none — `store.supabase.ts` `//TODO` is the one intentional deferred seam.
- **Type consistency:** `RunState` shape identical across engine/runStorage/RunScreen; `formatClock(remainingSec)` sign convention consistent 0.2↔3.1; `PresetStore` method names consistent 0.4↔all consumers; `TIMER_COLOR` in design-tokens ↔ tailwind `timer`.
- **Isolation:** all persistence behind `getStore()`; time math pure + injected — swappable/testable without touching UI.
