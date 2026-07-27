# 약속시간 잡기 (Meet Scheduler) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a link-based group meeting-time scheduler (when2meet-style grid) that also reports the nearest subway station to participants' midpoint — home + routing included.

**Architecture:** Next.js App Router, mobile-first iOS-HIG UI. Participant reads/writes go through Server Actions; all external connections (Supabase, Supabase Auth, Kakao) sit behind a mock seam now and are wired by the user tomorrow (marked `//TODO`). Pure logic (slot generation, overlap aggregation, centroid) lives in `lib/meet/` and is unit-tested; UI is gated per cycle by Playwright E2E.

**Tech Stack:** Next.js (App Router, TS strict), Tailwind + shadcn/ui, react-day-picker (via shadcn Calendar), zod, Biome, Playwright (E2E), vitest (unit), lucide-react. Package manager: yarn.

## Global Constraints

- Package manager **yarn**; if any `npm audit` created `package-lock.json`, delete it each cycle. Only `yarn.lock`.
- Before every `yarn add`: multi-signal vetting (age, maintainer, typosquat, dep depth) + `yarn audit` + `npm audit --audit-level=high`. Download count is NOT a sole gate.
- Secrets → `.env*` + gitignored; never hardcoded/committed. Kakao/Supabase keys server-only.
- iOS HIG design is authoritative: `guides/design/design-guidelines.md` + `guides/design/meet-scheduler-guidelines.md`. Reuse tokens; category `meet` = indigo `#5856D6` + Lucide `clock`.
- Code style (CLAUDE.md): readability first; Rule of Three (extract shared only at 3+ uses); arrow functions only; async/await only; `UPPER_SNAKE_CASE` consts / `camelCase` else.
- App Router: intentional caching, Suspense, `error.tsx`/`not-found.tsx`, Server Actions.
- Every external-connection seam gets a `//TODO` for the user to wire real Supabase/Kakao/Auth tomorrow. Mock impls keep the app fully runnable + E2E-green.
- Per cycle: `yarn e2e` must pass; `code-reviewer` agent before any push; git private.
- Copy tone (design §7): 존댓말, no `!`/emoji/"OO님", units 붙여쓰기.

---

## CYCLE 0 — Foundations (tokens, shell, pure logic, seams, migration)

### Task 0.1: Design tokens + base styles

**Files:**
- Modify: `tailwind.config.ts` (add iOS color tokens + radius)
- Modify: `app/globals.css` (letter-spacing, bg/grouped, font stack)

**Interfaces:**
- Produces: Tailwind colors `label-primary`, `label-secondary`, `label-tertiary`, `separator`, `fill-tertiary`, `tint-blue`, `tint-blue-pressed`, `blue-wash`, `green`, `green-text`, `green-wash`, `orange`, `red`, `gray`, `teal`, `meet` (`#5856D6`), `meet-wash-1/2/3`; radii `card:16px`, `btn:14px`, `chip:8px`, `pill:100px`.

- [ ] **Step 1:** Add the color/radius tokens to `tailwind.config.ts` `theme.extend` using exact hex/rgba from design §1 and meet §1.
- [ ] **Step 2:** In `app/globals.css` set `body { letter-spacing:-0.01em; background:#F2F2F7; font-family:-apple-system,"Apple SD Gothic Neo",system-ui,sans-serif; }` and a `.text-title-lg{font-size:34px;font-weight:700;letter-spacing:-0.028em;line-height:1.15}` helper set for the type scale in design §2.
- [ ] **Step 3:** Verify build: `yarn build` → PASS (no type/css errors). Commit `chore: iOS design tokens`.

### Task 0.2: Shell components (BlurNav, GroupList, IconChip)

**Files:**
- Create: `components/shell/IconChip.tsx`, `components/shell/BlurNav.tsx`, `components/shell/GroupList.tsx`
- Test: `e2e/shell.spec.ts` (smoke via a temporary `/dev/shell` page, deleted after — OR fold into Cycle 1 home E2E)

**Interfaces:**
- Produces:
  - `IconChip({ icon: LucideIcon, color: string, size?: number })` — 29×29 rounded-square, white 17px stroke-1.8 icon.
  - `BlurNav({ title: string, back?: { href: string, label: string }, action?: ReactNode })` — sticky blur bar (design §1 `bg/nav`).
  - `GroupList({ children })` + `GroupRow({ icon?, iconColor?, title, value?, href?, disabled?, onClick? })` — Settings-style grouped list; disabled row = opacity .42, no chevron, "준비 중".

- [ ] **Step 1:** Implement `IconChip` (arrow fn component). Background = color, `border-radius:8px`, center Lucide icon 17px white strokeWidth 1.8.
- [ ] **Step 2:** Implement `BlurNav` — `position:sticky; top:0; backdrop-filter:blur(20px); background:rgba(249,249,249,.88)`, centered title (17/600), optional left back (`chevron-left` + label, tint-blue), optional right action slot.
- [ ] **Step 3:** Implement `GroupList`/`GroupRow` — white card radius 16, 0.5px separators inset 55px when icon present else 15px, min row height 48, chevron-right tertiary. Disabled per design §4.2.
- [ ] **Step 4:** No standalone test here; these are exercised by Cycle 1 home E2E. Commit `feat: iOS shell components`.

### Task 0.3: Domain types + slot generation (unit TDD)

**Files:**
- Create: `lib/meet/types.ts`, `lib/meet/slots.ts`
- Test: `lib/meet/slots.test.ts`
- Modify: `package.json` (add `"test": "vitest run"`, `"test:watch": "vitest"`), create `vitest.config.ts`

**Interfaces:**
- Produces:
  - Types: `Room, Participant, Availability, RoomInput` (fields per spec §5).
  - `generateSlots(meetStart: string, meetEnd: string, dailyStartHour: number, dailyEndHour: number, slotMinutes: number): Slot[]` where `Slot = { date: string /*YYYY-MM-DD*/, hour: number, minute: number, iso: string /*slot_start ISO, local*/ }`. Days inclusive of both ends; hours `[dailyStartHour, dailyEndHour)` stepped by slotMinutes.
  - `slotColumns(slots: Slot[]): { date: string; slots: Slot[] }[]` (grid columns by date).

- [ ] **Step 1:** Vet + add vitest: multi-signal + `yarn audit`; `yarn add -D vitest`; if `package-lock.json` appeared, delete it. Create `vitest.config.ts` (`test.environment:'node'`).
- [ ] **Step 2: Write failing test** `lib/meet/slots.test.ts`:
```ts
import { describe, it, expect } from 'vitest'
import { generateSlots, slotColumns } from './slots'

describe('generateSlots', () => {
  it('inclusive days × [start,end) hours', () => {
    const s = generateSlots('2026-08-01', '2026-08-02', 9, 11, 60)
    // 2 days × 2 hours (9,10) = 4
    expect(s).toHaveLength(4)
    expect(s[0]).toMatchObject({ date: '2026-08-01', hour: 9, minute: 0 })
    expect(s[1]).toMatchObject({ date: '2026-08-01', hour: 10 })
    expect(s[2]).toMatchObject({ date: '2026-08-02', hour: 9 })
  })
  it('30-min slots', () => {
    const s = generateSlots('2026-08-01', '2026-08-01', 9, 10, 30)
    expect(s.map(x => x.minute)).toEqual([0, 30])
  })
})
describe('slotColumns', () => {
  it('groups by date preserving order', () => {
    const cols = slotColumns(generateSlots('2026-08-01', '2026-08-02', 9, 10, 60))
    expect(cols.map(c => c.date)).toEqual(['2026-08-01', '2026-08-02'])
    expect(cols[0].slots).toHaveLength(1)
  })
})
```
- [ ] **Step 3: Run** `yarn test lib/meet/slots.test.ts` → FAIL (module not found).
- [ ] **Step 4: Implement** `types.ts` (interfaces) and `slots.ts`. Iterate dates with a UTC-noon anchor to avoid DST/offset drift; format `date` as `YYYY-MM-DD`; `iso` = `${date}T${HH}:${MM}:00` (local wall-clock, no Z — storage is a wall-clock slot key). Arrow functions only.
- [ ] **Step 5: Run** `yarn test lib/meet/slots.test.ts` → PASS.
- [ ] **Step 6: Commit** `feat: slot generation + domain types`.

### Task 0.4: Overlap aggregation + centroid (unit TDD)

**Files:**
- Create: `lib/meet/aggregate.ts`, `lib/meet/geo.ts`
- Test: `lib/meet/aggregate.test.ts`, `lib/meet/geo.test.ts`

**Interfaces:**
- Produces:
  - `aggregate(availabilities: Availability[], participantCount: number): { countBySlot: Record<string, number>; peak: { iso: string; count: number } | null; level: (iso: string) => 0|1|2|3|4 }` — level buckets: 0 none, 4 = all participants (peak), 1/2/3 quantized between.
  - `centroid(points: { lat: number; lng: number }[]): { lat: number; lng: number } | null` — arithmetic mean; null if empty.

- [ ] **Step 1: Write failing tests**:
```ts
// aggregate.test.ts
import { describe, it, expect } from 'vitest'
import { aggregate } from './aggregate'
const av = (participantId: string, iso: string) => ({ participantId, roomId: 'r', slotStart: iso })
it('counts overlaps and finds peak', () => {
  const a = aggregate([av('p1','S1'), av('p2','S1'), av('p1','S2')], 2)
  expect(a.countBySlot['S1']).toBe(2)
  expect(a.countBySlot['S2']).toBe(1)
  expect(a.peak).toEqual({ iso: 'S1', count: 2 })
  expect(a.level('S1')).toBe(4)   // all participants
  expect(a.level('S2')).toBe(2)   // partial (1 of 2 → mid bucket, non-zero, non-peak)
  expect(a.level('S3')).toBe(0)
})
```
```ts
// geo.test.ts
import { describe, it, expect } from 'vitest'
import { centroid } from './geo'
it('mean of points', () => {
  expect(centroid([{lat:0,lng:0},{lat:2,lng:4}])).toEqual({lat:1,lng:2})
})
it('null when empty', () => { expect(centroid([])).toBeNull() })
```
- [ ] **Step 2: Run** both → FAIL.
- [ ] **Step 3: Implement** `aggregate.ts` (level = 0 if 0; 4 if count===participantCount; else `Math.min(3, Math.max(1, Math.round((count/participantCount)*3)))`) and `geo.ts`.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: overlap aggregation + centroid`.

### Task 0.5: Invite token + repo seam (mock now, //TODO Supabase)

**Files:**
- Create: `lib/token.ts`, `lib/meet/repo.ts`, `lib/meet/repo.mock.ts`, `lib/meet/repo.supabase.ts`
- Test: `lib/token.test.ts`, `lib/meet/repo.mock.test.ts`

**Interfaces:**
- Produces:
  - `newInviteToken(): string` — 22-char base64url from `crypto.randomBytes(16)`.
  - `Repo` interface: `createRoom(input: RoomInput & { ownerId: string }): Promise<Room>`, `getRoomByToken(token): Promise<Room|null>`, `getRoomById(id): Promise<Room|null>`, `deleteRoom(id, ownerId): Promise<void>`, `addParticipant(roomId, nickname, isOwner): Promise<Participant>`, `getParticipant(id): Promise<Participant|null>`, `listParticipants(roomId): Promise<Participant[]>`, `setLocation(participantId, address, lat, lng): Promise<void>`, `replaceAvailability(participantId, roomId, isos: string[]): Promise<void>`, `listAvailability(roomId): Promise<Availability[]>`.
  - `getRepo(): Repo` — returns supabase impl if `process.env.NEXT_PUBLIC_SUPABASE_URL` set, else mock.

- [ ] **Step 1: Write failing tests** for `newInviteToken` (length 22, urlsafe charset, unique across 1000) and a `repo.mock` round-trip (create room → getByToken returns it; addParticipant + replaceAvailability → listAvailability reflects).
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** `token.ts`; `repo.ts` (interface + `getRepo`); `repo.mock.ts` (module-level `Map`s, deep-cloned returns). `repo.supabase.ts`: full method stubs that `throw new Error('TODO: wire Supabase')` each with `//TODO: implement with supabase-js + service_role (user, tomorrow)`.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: invite token + repo seam (mock)`.

### Task 0.6: Auth seam + Kakao seam (mock now, //TODO)

**Files:**
- Create: `lib/auth.ts`, `lib/kakao.ts`
- Test: `lib/kakao.test.ts`

**Interfaces:**
- Produces:
  - `getSession(): Promise<{ userId: string } | null>` — mock returns `{ userId: 'mock-user' }` unless `E2E_LOGGED_OUT` env set. `//TODO: replace with Supabase Auth (createServerClient().auth.getUser())`.
  - `geocode(address: string): Promise<{ lat: number; lng: number } | null>` and `nearestStation(lat: number, lng: number): Promise<{ name: string; distanceM: number } | null>`. When `!process.env.KAKAO_REST_API_KEY` → deterministic mock (hash address → coords near Seoul; nearestStation → pick from a small fixed station list by centroid). Real branch scaffolded but guarded, marked `//TODO`.

- [ ] **Step 1: Write failing test** `kakao.test.ts`: mock `geocode('서울시 성동구')` returns finite lat/lng in Seoul bbox; `nearestStation(37.55,127.04)` returns a `{name}` from the fixed list.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** both seams. Fixed station list (~12 major Seoul stations w/ coords) in `lib/kakao.ts` for mock nearest. Real Kakao branch: `fetch('https://dapi.kakao.com/v2/local/search/address.json'...)` and `.../category.json?category_group_code=SW8&sort=distance` with `Authorization: KakaoAK ${KAKAO_REST_API_KEY}` — written but only taken when key present; `//TODO` note.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: auth + kakao seams (mock)`.

### Task 0.7: Supabase migration SQL (written, NOT applied)

**Files:**
- Create: `supabase/migrations/0001_meet_schema.sql`
- Create: `lib/database.types.ts` (hand-written interim types matching schema; `//TODO: regenerate via supabase gen types after connect`)

- [ ] **Step 1:** Write `0001_meet_schema.sql`: `create table rooms/participants/availabilities` per spec §5, `enable row level security`, policies (rooms owner-scoped; participants/availabilities owner select-only), indexes on invite_token/room_id/participant_id, `create extension if not exists pgcrypto`.
- [ ] **Step 2:** Add a header comment: `-- NOT YET APPLIED. Apply after connecting Supabase (user, tomorrow): supabase db push / migration up.`
- [ ] **Step 3:** Write interim `lib/database.types.ts` so server code typechecks now.
- [ ] **Step 4:** `yarn build` → PASS. Commit `feat: meet schema migration (not applied) + interim types`.

### Cycle 0 gate
- [ ] `yarn test` (all unit) PASS; `yarn build` PASS; `yarn lint` (biome) clean; no `package-lock.json`. E2E unchanged (still green smoke). `code-reviewer` agent → fix → (optional push).

---

## CYCLE 1 — Home + routing

### Task 1.1: Home screen

**Files:**
- Modify: `app/page.tsx` (replace template home)
- Create: `app/smoking/page.tsx`
- Test: `e2e/home.spec.ts`

**Interfaces:**
- Consumes: `BlurNav`, `GroupList`/`GroupRow`, `IconChip` (Task 0.2).
- Produces: routes `/` and `/smoking`.

- [ ] **Step 1: Write failing E2E** `e2e/home.spec.ts`:
```ts
import { test, expect } from '@playwright/test'
test('home lists features and routes', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: '밖에서' })).toBeVisible()
  const meet = page.getByRole('link', { name: /약속시간 잡기/ })
  await expect(meet).toBeVisible()
  await expect(page.getByText('흡연구역')).toBeVisible()
  await expect(page.getByText('준비 중')).toBeVisible()   // smoking disabled
  await meet.click()
  await expect(page).toHaveURL(/\/meet\/new/)
})
test('smoking placeholder', async ({ page }) => {
  await page.goto('/smoking')
  await expect(page.getByText(/곧 열립니다|준비/)).toBeVisible()
})
```
- [ ] **Step 2: Run** `yarn e2e e2e/home.spec.ts` → FAIL.
- [ ] **Step 3: Implement** `app/page.tsx` (Server Component): 위치 라인 + Large Title "밖에서" + 검색필드(비기능, 표시용) + **모든 기능** GroupList with a `meet` row (indigo `clock`, href `/meet/new`) and a disabled `smoking` row (gray `cigarette`, "준비 중"). `app/smoking/page.tsx`: BlurNav + empty-state card (design §4.2 tone).
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: home + routing`.

### Cycle 1 gate
- [ ] `yarn e2e` all PASS; lint clean; delete `package-lock.json` if present; `code-reviewer` → fix → push (private).

---

## CYCLE 2 — Create room + invite link

### Task 2.1: zod schema + createRoom / getRoomByToken server actions

**Files:**
- Create: `app/meet/actions.ts`, `lib/meet/schema.ts`
- Test: `lib/meet/schema.test.ts`

**Interfaces:**
- Consumes: `getRepo`, `getSession`, `newInviteToken`.
- Produces:
  - `roomInputSchema` (zod): name 1..60, headcount int 1..100 optional, meetStart/meetEnd ISO dates with `meetEnd >= meetStart` and span ≤ 31 days, dailyStartHour 0..23, dailyEndHour 1..24 with `end>start`, slotMinutes ∈ {30,60}.
  - `createRoom(form: RoomInput): Promise<{ token: string }>` — requires session (`getSession()`; if null throw `AUTH_REQUIRED`); inserts via repo with `newInviteToken()`; also adds owner participant (isOwner).
  - `getRoomByToken(token): Promise<Room | null>`.

- [ ] **Step 1:** Vet + `yarn add zod` (audit; remove any package-lock.json).
- [ ] **Step 2: Write failing test** `schema.test.ts`: valid input passes; `meetEnd<meetStart` fails; span 40 days fails; `dailyEndHour<=dailyStartHour` fails.
- [ ] **Step 3: Run** → FAIL.
- [ ] **Step 4: Implement** `schema.ts`; `actions.ts` (`'use server'`) with `createRoom`/`getRoomByToken` using repo+session. Validate with `roomInputSchema.parse`.
- [ ] **Step 5: Run** → PASS.
- [ ] **Step 6: Commit** `feat: room schema + create/get server actions`.

### Task 2.2: /meet/new form + invite link UI

**Files:**
- Create: `app/meet/new/page.tsx`, `components/meet/MeetWeekRange.tsx`, `components/meet/DailyWindow.tsx`, `components/meet/InviteLink.tsx`
- Modify: add shadcn Calendar (`components/ui/calendar.tsx`) via `npx shadcn@latest add calendar`
- Test: `e2e/create-room.spec.ts`

**Interfaces:**
- Consumes: `createRoom`, `roomInputSchema`, shadcn Calendar.
- Produces: `/meet/new` page; on submit redirects to `/meet/[token]` showing `InviteLink`.

- [ ] **Step 1:** Vet + `npx shadcn@latest add calendar` (pulls react-day-picker + date-fns; audit both; **delete `package-lock.json`** if shadcn/npx created one).
- [ ] **Step 2: Write failing E2E** `e2e/create-room.spec.ts`: goto `/meet/new` (mock session logged in), fill 모임 이름, pick a date range in the Calendar, submit "만들고 링크 받기", expect URL `/meet/<token>` and an element containing the invite URL + a "복사" button.
- [ ] **Step 3: Run** → FAIL.
- [ ] **Step 4: Implement** form (Client Component) with `MeetWeekRange` (Calendar range mode, ≤31d guard), `DailyWindow` (start/end hour selects, default 9/24), name field, optional headcount stepper; call `createRoom` (Server Action) → `redirect`. `/meet/[token]` renders `InviteLink` (copy → 1.6s "복사됨"). Style per meet §3.1–3.2, §3.6.
- [ ] **Step 5: Run** → PASS.
- [ ] **Step 6: Commit** `feat: create-room form + invite link`.

### Cycle 2 gate
- [ ] `yarn e2e` PASS; lint clean; no package-lock.json; `code-reviewer` → fix → push.

---

## CYCLE 3 — Join + availability grid + aggregate

### Task 3.1: join/availability server actions + cookie identity

**Files:**
- Modify: `app/meet/actions.ts`
- Test: `lib/meet/actions-availability.test.ts` (test the repo-backed logic via mock repo)

**Interfaces:**
- Produces:
  - `joinRoom(token, nickname): Promise<{ participantId: string }>` — creates participant, sets httpOnly cookie `room_<roomId>=<participantId>.<secret>`.
  - `currentParticipant(token): Promise<Participant | null>` — reads cookie, validates secret.
  - `saveAvailability(token, isos: string[]): Promise<void>` — resolves participant from cookie; `replaceAvailability`.
  - `getAggregate(token): Promise<{ countBySlot: Record<string,number>; peak: {iso:string;count:number}|null; participantCount: number }>`.

- [ ] **Step 1: Write failing test**: with mock repo — join creates participant; saveAvailability then getAggregate returns expected counts/peak for 2 participants.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** actions using `cookies()` (next/headers), `getRepo`, `aggregate`. Cookie httpOnly, sameSite lax, path `/meet`.
- [ ] **Step 4: Run** → PASS. Commit `feat: join + availability aggregate actions`.

### Task 3.2: AvailabilityGrid + NicknameSheet + room page

**Files:**
- Create: `components/meet/AvailabilityGrid.tsx`, `components/meet/NicknameSheet.tsx`, `components/meet/AggregateSummary.tsx`
- Modify: `app/meet/[token]/page.tsx`, `app/meet/[token]/not-found.tsx`
- Test: `e2e/availability.spec.ts`

**Interfaces:**
- Consumes: `getRoomByToken`, `joinRoom`, `currentParticipant`, `saveAvailability`, `getAggregate`, `generateSlots`, `slotColumns`, `aggregate`.
- Produces: room page with my-grid (edit) + aggregate grid (read).

- [ ] **Step 1: Write failing E2E** `e2e/availability.spec.ts`: create a room (reuse helper), open `/meet/<token>` in a fresh context (no cookie) → NicknameSheet; enter 닉네임 → 참여하기; tap several grid cells → they show selected; reload → selection persists (cookie); assert "가장 많이 겹치는 시간" summary appears.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement**: `not-found.tsx` when `getRoomByToken` null (call `notFound()`). `NicknameSheet` (Client) → `joinRoom`. `AvailabilityGrid` (Client): columns from `slotColumns(generateSlots(...))`, tap-toggle + pointer-drag paint, debounced `saveAvailability`. `AggregateSummary` + read-only grid colored by `aggregate().level` (meet §1 buckets, peak shows count). Style per meet §3.3, §4.2.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: availability grid + aggregate view`.

### Cycle 3 gate
- [ ] `yarn e2e` PASS; lint clean; no package-lock.json; `code-reviewer` → fix → push.

---

## CYCLE 4 — Address → nearest subway station

### Task 4.1: location action + midpoint station

**Files:**
- Modify: `app/meet/actions.ts`
- Test: `lib/meet/actions-location.test.ts`

**Interfaces:**
- Produces:
  - `saveLocation(token, address): Promise<{ ok: boolean }>` — `geocode(address)`; if null return `{ok:false}`; else `repo.setLocation`.
  - `getMidStation(token): Promise<{ station: string; participantsWithLocation: number } | null>` — `centroid` of located participants (need ≥2), `nearestStation` → name.

- [ ] **Step 1: Write failing test** (mock kakao): two participants with addresses → getMidStation returns a `station` string and count 2; one participant → null (needs ≥2).
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** actions using `geocode`/`nearestStation`/`centroid`.
- [ ] **Step 4: Run** → PASS. Commit `feat: location + mid-station actions`.

### Task 4.2: AddressField + MidStationBanner

**Files:**
- Create: `components/meet/AddressField.tsx`, `components/meet/MidStationBanner.tsx`
- Modify: `app/meet/[token]/page.tsx`
- Test: `e2e/mid-station.spec.ts`

**Interfaces:**
- Consumes: `saveLocation`, `getMidStation`.
- Produces: address input + result banner on room page.

- [ ] **Step 1: Write failing E2E** `e2e/mid-station.spec.ts`: with a room + 2 participants entering addresses (via two contexts), assert banner text matches `/중간 거리 지하철역은 .+입니다/`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** `AddressField` (search field → `saveLocation`, error copy on `{ok:false}`), `MidStationBanner` (empty state <2, skeleton while loading, result per meet §3.4). Wire into room page.
- [ ] **Step 4: Run** → PASS. Commit `feat: address input + mid-station banner`.

### Cycle 4 gate
- [ ] `yarn e2e` full PASS; lint clean; no package-lock.json; `code-reviewer` → fix → push. Final: confirm every seam has a `//TODO` (grep `TODO`) listing what the user wires tomorrow (Supabase client, Supabase Auth, Kakao REST, apply migration, `supabase gen types`).

---

## Self-Review (against spec)
- **Spec coverage:** identity(mock auth, owner participant) ✓ 2.1/0.6; no-map/station-text ✓ C4; Kakao mock+//TODO ✓ 0.6/4; grid within 만남주 ✓ 0.3/3.2; on-load aggregate ✓ 3.x; RLS/service_role path ✓ 0.5/0.7 (SQL) + server actions; home/routing ✓ C1; design set adherence ✓ (referenced per component). 
- **Placeholders:** none pending — `//TODO`s are intentional user-wiring seams, enumerated in Cycle 4 gate.
- **Type consistency:** `Slot.iso` used as availability key end-to-end; `aggregate()`/`level()` names consistent 0.4↔3.2; repo method names consistent 0.5↔actions.
- **External-connection isolation:** all Supabase/Kakao/Auth behind `getRepo`/`getSession`/`lib/kakao.ts`; swappable without touching UI.
