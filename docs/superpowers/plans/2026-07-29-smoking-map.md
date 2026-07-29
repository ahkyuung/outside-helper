# 흡연구역 (Smoking Areas) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A "find the nearest smoking area" feature over the 1,114-record kit dataset — nearest-first list, category filter (indoor off by default), search, coverage banner, detail sheet with 네이버 길찾기 — all on mock data, structured so connecting real Supabase + Kakao lights it up.

**Architecture:** Next.js App Router, mobile-first iOS-HIG. The dataset has NO coordinates (`lat/lng=null`), so a deterministic **mock-geocode** assigns synthetic coords; a `SpotStore` seam reproduces the kit's 4 RPCs in TS over the bundled JSON, with a `//TODO` Supabase impl. Kakao map is deferred → the map is a placeholder and the **nearest-first list is the primary screen**. Pure logic (haversine, nearby, mock-geocode, search) is unit-tested; UI is gated per cycle by Playwright E2E.

**Tech Stack:** Next.js (App Router, TS strict), Tailwind + shadcn/ui, Biome, Playwright, vitest, lucide-react. Package manager yarn. Branch `feat/smoking-map` (off main).

## Global Constraints

- Package manager **yarn**; delete any `package-lock.json`. **No new runtime deps** (haversine hand-written; JSON via fetch). Vet with `yarn audit` + `npm audit --audit-level=high` if any lib is truly needed — download count is not a sole gate.
- Product spec of record is `guides/data-smoking-map-kit/SPEC.md` (map-centric, **no reviews**, honest coverage). Data model: `guides/data-smoking-map-kit/data/SCHEMA.md` + `sql/`. Visual system: `guides/design/design-guidelines.md` + `guides/design/smoking-guidelines.md`. Smoking category = blue `#007AFF` + Lucide `cigarette`.
- Category default filter: `outdoor_designated`, `outdoor_booth`, `unspecified` ON; `indoor_smoking_room` OFF. Filter state lives in the **URL query**, not localStorage.
- All external connections (Supabase RPCs, Kakao map + geocode) are **mock/placeholder behind seams**, each marked `//TODO`; the app builds/runs/tests with NO keys.
- Copy tone (design §7 / kit §8): 존댓말, no `!`/emoji, units 붙여쓰기 (`120m`, `75㎡`, `34개 시군구`); surface data limits (기준일, 추정 위치, 커버리지), don't hide them.
- Code style (CLAUDE.md): readability; Rule of Three; arrow functions only; async/await only; UPPER_SNAKE_CASE consts / camelCase else.
- App Router: Server Components default; `/smoking` is a Client Component (geolocation, URL query, sheet state). `error.tsx`/`not-found.tsx` where relevant.
- Per cycle: `yarn e2e` + `yarn test` pass; `code-reviewer` before push; git private; implementer does NOT push (controller reviews then pushes).

---

## CYCLE 0 — Data + domain + store seam

### Task 0.1: Dataset into public/ + Spot types

**Files:** Copy `guides/data-smoking-map-kit/data/smoking_areas.json` → `public/data/smoking_areas.json`; Create `lib/smoking/types.ts`

**Interfaces:**
- Produces: `Category` union (4 values); `Spot` (fields per SCHEMA.md — id, name, aka, category, facility_form, region{sigungu_code,sido,sigungu,region_key}, address{road,jibun,display,precision}, lat, lng, geocode_status, detail, area_sqm, unit_count, installed_at, operator, source_reference_date); `SpotWithDistance = Spot & { distanceM: number }`; `Bounds`; `RegionAgg = { sigunguCode, sido, sigungu, total, outdoor, indoor }`; `DEFAULT_CATEGORIES: Category[]` (the 3 ON by default); `CATEGORY_LABEL: Record<Category,string>` (kit §3-2).

- [ ] **Step 1:** `cp guides/data-smoking-map-kit/data/smoking_areas.json public/data/smoking_areas.json`.
- [ ] **Step 2:** Write `types.ts` mapping the JSON shape (inspect a couple of records first). Include `DEFAULT_CATEGORIES` and `CATEGORY_LABEL`.
- [ ] **Step 3:** `yarn build` clean. Commit `chore: bundle smoking dataset + Spot types`.

### Task 0.2: haversine (unit TDD)

**Files:** Create `lib/smoking/geo.ts`; Test `lib/smoking/geo.test.ts`

**Interfaces:** `haversineM(a: {lat:number;lng:number}, b: {lat:number;lng:number}): number` (meters).

- [ ] **Step 1: Write failing test**:
```ts
import { describe, it, expect } from 'vitest'
import { haversineM } from './geo'
it('computes known distance', () => {
  // 서울시청 → 강남역 ≈ 8.7km (±5%)
  const d = haversineM({ lat: 37.5665, lng: 126.9780 }, { lat: 37.4979, lng: 127.0276 })
  expect(d).toBeGreaterThan(8200); expect(d).toBeLessThan(9200)
})
it('zero for same point', () => {
  expect(haversineM({lat:37.5,lng:127}, {lat:37.5,lng:127})).toBe(0)
})
```
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** haversine (R=6371000). **Step 4: Run** → PASS. **Step 5: Commit** `feat: haversine distance`.

### Task 0.3: mock-geocode (unit TDD)

**Files:** Create `lib/smoking/geocode.ts`; Test `lib/smoking/geocode.test.ts`

**Interfaces:**
- `mockGeocode(spot: Spot): { lat: number; lng: number } | null` — deterministic synthetic coords: base point from a hash of `region.sigungu_code` mapped into a Seoul-metro bounding box (lat 37.42–37.70, lng 126.80–127.18), plus a small deterministic jitter from a hash of `spot.id` (±~0.01°). Returns `null` if `geocode_status === 'failed'`. `//TODO: replace with real Kakao geocode (lat/lng from the address) when wired.`
- `applyMockGeocode(spots: Spot[]): Spot[]` — returns spots with `lat`/`lng` filled (and `geocode_status: 'geocoded'` where it was `'pending'`) via `mockGeocode`, dropping coords for `failed`.

- [ ] **Step 1: Write failing test**: same `id` → identical coords (deterministic); two different ids → different coords; all coords within the Seoul bbox; a `geocode_status:'failed'` spot → `null`; `applyMockGeocode` fills `lat/lng` + sets `geocoded`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** (a small string-hash → [0,1) helper; map into bbox + jitter). **Step 4: Run** → PASS. **Step 5: Commit** `feat: deterministic mock-geocode`.

### Task 0.4: SpotStore seam — mock (unit TDD)

**Files:** Create `lib/smoking/store.ts`, `lib/smoking/store.mock.ts`, `lib/smoking/store.supabase.ts`; Test `lib/smoking/store.mock.test.ts`

**Interfaces:**
- `SpotStore`: `nearby(lat,lng,radiusM,categories): SpotWithDistance[]` (within radius, sorted by distanceM asc, category-filtered, only spots with coords); `inBounds(b: Bounds, categories): Spot[]`; `search(q: string): Spot[]` (max 20, name/address_display case-insensitive contains); `byRegion(): RegionAgg[]` (distinct covered sigungu + counts).
- `createMockStore(rawSpots: Spot[]): SpotStore` — applies `applyMockGeocode` internally.
- `getStore(): SpotStore` — loads `public/data/smoking_areas.json` (fetch, cached module-level promise) and returns a mock store; when Supabase is wired, returns the supabase store instead. `store.supabase.ts` methods `throw new Error('TODO: wire Supabase RPC — <name>')` each with `//TODO` naming the kit RPC (`smoking_areas_nearby` etc.).

- [ ] **Step 1: Write failing test** `store.mock.test.ts` — build ~5 hand-made spots across 2 sigungu + categories (incl. one indoor, one failed), inject via `createMockStore`: `nearby` returns only within-radius, distance-sorted, category-filtered, no-coords excluded; `search` matches name/address and caps at 20; `byRegion` lists both sigungu with correct outdoor/indoor counts.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** `store.ts`/`store.mock.ts`/`store.supabase.ts` (mock computes over geocoded spots using `haversineM`). **Step 4: Run** → PASS. **Step 5: Commit** `feat: SpotStore seam (mock over dataset + supabase stub)`.

### Cycle 0 gate
- [ ] `yarn test` all pass; `yarn build` pass; `yarn lint` clean; no `package-lock.json`. `code-reviewer` → fix → (controller pushes).

---

## CYCLE 1 — Home row + /smoking list (filter, coverage, map placeholder)

### Task 1.1: Home activation + list screen

**Files:** Modify `app/page.tsx` (activate smoking row); Create `app/smoking/page.tsx` (replace the "준비 중" placeholder), `components/smoking/SpotRow.tsx`, `components/smoking/FilterPanel.tsx`, `components/smoking/CoverageBanner.tsx`, `components/smoking/MapPlaceholder.tsx`; Test `e2e/smoking-list.spec.ts`

**Interfaces:**
- Consumes: `getStore`, `haversineM`(via store), `DEFAULT_CATEGORIES`, `CATEGORY_LABEL`, shell components, blue token, `cigarette`.
- Produces: `/smoking` route; home has an active `cigarette` row → `/smoking`.

- [ ] **Step 1: Write failing E2E** `e2e/smoking-list.spec.ts`:
```ts
import { test, expect } from '@playwright/test'
test.use({ geolocation: { latitude: 37.5665, longitude: 126.9780 }, permissions: ['geolocation'] })
test('home → smoking list, distance-sorted, indoor off by default', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: /흡연구역/ }).click()
  await expect(page).toHaveURL(/\/smoking/)
  const rows = page.getByTestId('spot-row')
  await expect(rows.first()).toBeVisible()
  await expect(rows.first()).toContainText('m')            // distance label
  await expect(page.getByText('실내 흡연실')).toHaveCount(0) // indoor filtered out by default
})
test('enabling indoor filter adds rows', async ({ page }) => {
  await page.goto('/smoking')
  await page.getByRole('button', { name: '필터' }).click()
  await page.getByRole('switch', { name: /실내 흡연실/ }).click()
  await expect(page).toHaveURL(/cat=/)                      // filter state in URL
})
```
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement**: activate the smoking `GroupRow` in `app/page.tsx` (remove disabled/"준비 중" → href `/smoking`). `app/smoking/page.tsx` (Client): `BlurNav` (back "홈", title "흡연구역") + `CoverageBanner`(conditional) + search field + 필터 button opening `FilterPanel` (3 toggles, default per `DEFAULT_CATEGORIES`, state synced to URL `?cat=`) + `MapPlaceholder` (gray card, `map-pin`, "지도는 준비 중입니다", `//TODO: Kakao Maps SDK`) + nearest-first `SpotRow` list from `getStore().nearby(origin, 1000..broaden, categories)`. Origin = geolocation (effect) else 서울시청 fallback (silent). Empty state distinguishes "주변에 없음" vs "데이터 미비" (kit §4). `SpotRow` per smoking-guidelines §3.1 (name + `{distanceM}m` blue + category label·area + detail summary; indoor dimmed + "업소 전용"). Style per iOS tokens.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: smoking list + filter + coverage + map placeholder`.

### Cycle 1 gate
- [ ] `yarn e2e` + `yarn test` pass; lint clean; no lockfile; `code-reviewer` → fix → push.

---

## CYCLE 2 — Detail sheet + search

### Task 2.1: Detail sheet + 길찾기

**Files:** Create `components/smoking/SpotDetailSheet.tsx`; Modify `app/smoking/page.tsx` (open sheet on row tap); Test `e2e/smoking-detail.spec.ts`

**Interfaces:** Consumes a `Spot`, `CATEGORY_LABEL`. Produces the detail sheet.

- [ ] **Step 1: Write failing E2E** `e2e/smoking-detail.spec.ts` (geolocation set): tap the first `spot-row` → sheet shows name + category label + `address_display` + a **길찾기** link whose `href` starts with `nmap://route/walk` (assert `href`); tapping 주소 shows "복사됨"; if a spot's `source_reference_date` is 2+ years old, the 기준일 warning text appears.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** `SpotDetailSheet` per smoking-guidelines §3.5: name (Sheet Title), aka ("다른 이름: …"), category label · area_sqm(`㎡`) · facility_form label · unit_count(`n개소`) when present; address card (`address_display` + tap-to-copy → 1.6s "복사됨"; `detail` when present); `operator` ("관리: …"); `source_reference_date` always, with the 2년+ warning (orange) computed from the date; "추정 위치" note when `geocode_status==='geocoded'`; **길찾기** anchor `nmap://route/walk?dlat={lat}&dlng={lng}&dname={encodeURIComponent(name)}&appname=outside-helper` with a web-map fallback href. Wire row tap → sheet in `app/smoking/page.tsx`.
- [ ] **Step 4: Run** → PASS. Commit `feat: spot detail sheet + 길찾기`.

### Task 2.2: Search

**Files:** Create `components/smoking/SpotSearch.tsx`; Modify `app/smoking/page.tsx`; Test `e2e/smoking-search.spec.ts`

**Interfaces:** Consumes `getStore().search`. Produces search-driven list/sheet.

- [ ] **Step 1: Write failing E2E** `e2e/smoking-search.spec.ts`: type a query present in the dataset (pick a name substring that exists, e.g. a common 역/건물 token) into the search field → results (≤20) appear within the debounce; selecting a result opens its detail sheet.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** `SpotSearch` (input, 300ms debounce, `getStore().search(q)` max 20; result rows → open sheet). Wire into `/smoking`. Per smoking-guidelines §3.6.
- [ ] **Step 4: Run** → PASS. Commit `feat: spot search`.

### Cycle 2 gate
- [ ] `yarn e2e` full + `yarn test` pass; lint clean; no lockfile; `code-reviewer` → fix → push. Confirm every real-connection seam (`store.supabase.ts` RPCs, `mockGeocode` → Kakao geocode, `MapPlaceholder` → Kakao Maps SDK) carries an accurate `//TODO`.

---

## Self-Review (against spec)
- **Spec coverage:** kit-SPEC behavior (filter indoor-off/URL, nearby, search, coverage, detail, 네이버 길찾기, no reviews) ✓ C1/C2; mock-geocode (coords null → synthetic, //TODO) ✓ 0.3; SpotStore seam = 4 kit RPCs + supabase stub ✓ 0.4; list-primary + map placeholder ✓ 1.1; geolocation + 서울시청 fallback ✓ 1.1; data limits surfaced (기준일/추정/커버리지) ✓ C1/C2; no new deps ✓.
- **Placeholders:** none pending — `store.supabase.ts`, `mockGeocode`, `MapPlaceholder` `//TODO`s are the intentional deferred seams (enumerated in the Cycle 2 gate).
- **Type consistency:** `Spot`/`SpotWithDistance`/`Category`/`RegionAgg` consistent 0.1↔store↔UI; `SpotStore` method names consistent 0.4↔consumers; `CATEGORY_LABEL`/`DEFAULT_CATEGORIES` single source in types.
- **External isolation:** all Supabase/Kakao behind `getStore()`/`mockGeocode`/`MapPlaceholder` — swappable without touching list/detail/search UI.
