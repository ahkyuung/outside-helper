# 흡연구역 (Smoking Areas) — 설계 스펙

날짜: 2026-07-29 · 상태: 승인됨 · 디자인셋: `guides/design/smoking-guidelines.md` · 제품 정본: `guides/data-smoking-map-kit/SPEC.md` · 데이터: `guides/data-smoking-map-kit/data/`(SCHEMA.md, smoking_areas.json 1114건), `sql/`

## 1. 목표
"지금 여기서 담배 피울 수 있는 곳"을 가까운 순으로 보여준다. kit SPEC이 제품 정본(지도 중심, 리뷰 없음, 커버리지 정직 고지). outside-helper 홈에서 진입.

## 2. 확정된 결정
- **정본: kit SPEC** — 카테고리 필터(실내 흡연실 기본 끔), 가까운 순, 검색, 커버리지 배너, 상세 시트, 네이버 길찾기. **리뷰·신선도 배지 없음**.
- **mock 현실:** `smoking_areas.json` 전부 `lat/lng=null`. → **mock-geocode**로 좌표를 채우고, **Kakao 지도 SDK·Supabase는 나중**(seam 뒤 //TODO). mock에서는 **리스트가 주 화면**, 지도는 placeholder. "연결만 하면 동작": 데이터 seam을 Supabase RPC로, placeholder를 Kakao 지도로 바꾸면 라이브.
- **데이터 seam:** `lib/smoking/store.ts` `SpotStore` — kit의 4개 RPC를 TS로: `nearby(lat,lng,radiusM,categories)`, `inBounds(bounds,categories)`, `search(q)`, `byRegion()`. mock 구현은 번들 JSON, `store.supabase.ts`는 //TODO 스텁.
- **거리:** haversine 순수 함수(kit `st_distance` 대체).
- **기준 위치:** geolocation 허용 시 현위치, 없거나 거부 시 **서울시청(37.5665,126.9780)** 조용히 폴백(권한 거부를 오류 처리 금지).
- **의존성 추가 없음**(haversine 직접, JSON fetch). Kakao/Supabase는 //TODO.

## 3. 아키텍처
- **라우트:** 홈 "흡연구역" 행 활성화 → `/smoking`(리스트+필터+검색+커버리지+지도 placeholder+상세 시트). 필터 상태는 **URL 쿼리**.
- **데이터 파일:** `smoking_areas.json`(1.3MB)을 `public/data/smoking_areas.json`으로 복사, mock store가 fetch+캐시(번들 부담 회피). 원본 kit 폴더는 참조용으로 유지.
- **순수 로직:** `lib/smoking/` — `geo.ts`(haversine), `geocode.ts`(mock-geocode), `types.ts`, `store.mock.ts`(nearby/inBounds/search/byRegion 계산). vitest.
- **UI:** `/smoking`은 클라이언트(geolocation·URL 쿼리·시트 상태). 모바일 우선 iOS HIG.

## 4. 데이터 모델
`guides/data-smoking-map-kit/data/SCHEMA.md` + `sql/001_schema.sql` 그대로. TS `Spot` 타입: id, name, aka, category('outdoor_designated'|'outdoor_booth'|'indoor_smoking_room'|'unspecified'), facility_form, region{sigungu_code,sido,sigungu,region_key}, address{road,jibun,display,precision}, lat, lng, geocode_status, detail, area_sqm, unit_count, installed_at, operator, source{...,reference_date} 등.

## 5. mock-geocode (`lib/smoking/geocode.ts`)
- 각 spot에 **결정론적 합성 좌표** 부여: `sigungu_code` 해시 → 서울권 바운딩박스 내 기준점 + `id` 해시 → 소반경(~±0.01°) jitter. 같은 입력엔 항상 같은 좌표(안정적). `geocode_status`를 `'geocoded'`로 표시 → 상세에 "추정 위치" 안내.
- `geocode_status==='failed'`(설명형 주소 등)는 좌표 없이 남겨 리스트/거리에서 제외(kit §8).
- 실제 Kakao geocode 연결 시 이 mock 좌표만 교체(로직 불변). `//TODO`로 표시.

## 6. Store seam (`lib/smoking/store.ts`)
- `SpotStore`: `nearby(lat,lng,radiusM,categories): SpotWithDistance[]`(거리순, radius 내), `inBounds(minLat,minLng,maxLat,maxLng,categories): Spot[]`, `search(q): Spot[]`(최대 20, name/address ilike), `byRegion(): RegionAgg[]`(커버 시군구 목록·집계).
- `store.mock.ts`: 로드된 JSON(+mock-geocode) 위에서 순수 계산. `store.supabase.ts`: 각 메서드 //TODO 스텁(kit `smoking_areas_nearby`/`_in_bounds`/`_search`/`_by_region` RPC 호출). `getStore()`가 선택(지금 mock).

## 7. 화면/플로우
`guides/design/smoking-guidelines.md` §3~4를 정본으로. 요약: `/smoking` = 커버리지 배너(조건부) + 검색 + 필터(URL 쿼리) + 지도 placeholder + 가까운 순 SpotRow 리스트 → 행 탭 시 SpotDetailSheet(주소 복사·기준일 경고·추정위치 안내·네이버 길찾기). 빈 상태 "없음 vs 데이터 미비" 구분.

## 8. 라이브러리 & 보안
- **신규 의존성 없음.** 비밀 없음(mock 로컬). Kakao/Supabase 연결은 나중(//TODO seam) — 그때 키는 env+gitignore, 서버측.
- 아이콘 lucide `cigarette`(기존).

## 9. 구현 단계 (사이클마다 E2E→수정→커밋, 마일스톤마다 code-reviewer→push, private)
- **0** — `public/data/smoking_areas.json` 배치 + `lib/smoking/`(types·geo haversine·geocode mock·store.mock 4개 RPC + store.supabase 스텁). vitest(거리·nearby 정렬/필터·mock-geocode 결정론·search).
- **1** — 홈 "흡연구역" 행 활성화 + `/smoking`: 검색+필터(URL 쿼리)+커버리지 배너+지도 placeholder+가까운 순 리스트(기준위치 geolocation/서울시청). E2E: 리스트·필터·거리순·빈 상태.
- **2** — SpotDetailSheet(필드 규칙·주소 복사·기준일 경고·추정 안내·네이버 길찾기) + 검색 동작. E2E: 상세·검색.

## 10. 테스트/보안
- 순수 로직 vitest. 플로우 Playwright(리스트/필터/거리순/상세/검색; geolocation은 `context.setGeolocation` 또는 서울시청 폴백 경로). 각 사이클 `package-lock.json` 잔존 검사.

## 11. 범위 밖 / 다음
- Kakao Maps SDK 실지도+마커/클러스터 · Supabase RPC 연결 · 실제 Kakao geocode 좌표 · 지도 이동(in_bounds) 실시간 · 다크모드. (전부 //TODO seam으로 격리, "연결만 하면 동작".)
