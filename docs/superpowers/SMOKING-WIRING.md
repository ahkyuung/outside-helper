# 흡연구역 — Kakao · Supabase 연결 체크리스트

흡연구역 기능은 **mock 데이터로 완성**돼 있고(리스트·필터·검색·상세·길찾기 다 동작), 외부 연결은 seam 뒤에 격리돼 있다. 아래만 채우면 진짜 데이터 + 지도로 켜진다. 모든 seam엔 `//TODO`가 달려 있다. kit: `guides/data-smoking-map-kit/`.

## 1. 좌표 채우기 (Kakao geocode) — 데이터 전제
- [ ] 현재 `smoking_areas.json`은 `lat/lng=null`(geocode pending). `guides/data-smoking-map-kit/scripts/geocode.py`로 **Kakao geocode** 실행해 좌표를 채운다. `KAKAO_REST_API_KEY` 필요(kit `.env.example` 참조).
- [ ] 설명형 주소(옥상 등)는 `failed`로 남을 수 있음 — 지도/리스트에서 제외(이미 처리됨).
- ⚠️ 좌표가 채워지면 `lib/smoking/geocode.ts`의 **mockGeocode는 더 이상 안 씀** — store가 실좌표를 그대로 사용. mockGeocode는 삭제하거나 `//TODO` 유지.

## 2. Supabase 스키마 + 데이터
- [ ] `guides/data-smoking-map-kit/sql/001_schema.sql`(테이블 + RLS anon-read + region) 적용, 이어서 `002_functions.sql`(4개 RPC) 적용. `supabase db push` 또는 SQL Editor.
- [ ] `scripts/load_supabase.py`로 geocode된 1114건 적재(service_role 키). `region` 테이블도 채운다.
- [ ] `.env.local`: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`(+ 적재용 `SUPABASE_SERVICE_ROLE_KEY`). RLS는 anon SELECT만 허용 — 클라이언트 anon 키로 안전.

## 3. `lib/smoking/store.supabase.ts` 구현 (현재 4개 stub)
- [ ] `nearby`/`inBounds`/`search`/`byRegion`을 `supabase.rpc('smoking_areas_nearby' | '_in_bounds' | '_search' | '_by_region', {...})`로. 인터페이스는 이미 **async** — 시그니처 그대로 맞음(호출부 안 건드림).
- [ ] `getStore()`(`lib/smoking/store.ts`)가 Supabase 키 있으면 supabase store 반환하도록 게이트.
- [ ] `search`는 kit RPC가 `similarity(name,q)` 랭킹을 하므로 mock의 단순 contains보다 정확해짐(`store.mock.ts`의 `//TODO` 참조).

## 4. Kakao Maps SDK (실지도)
- [ ] `components/smoking/MapPlaceholder.tsx`를 실제 Kakao 지도로 교체(kit SPEC §3-1): 마커(카테고리별 형태·명도 구분)·클러스터, 지도 `idle` 200~300ms 디바운스 → `store.inBounds(bounds, categories)` 호출. Kakao JS 키.
- [ ] 마커에 좌표가 필요하니 `GeocodedSpot`/`hasCoords`를 `lib/smoking/types.ts`로 추출해 공유(현재 2곳 중복 — 지도 연결이 3번째 사용처).
- [ ] 세그먼티드(지도/리스트) 전환은 이때 추가(kit §3-1). 현재는 리스트 전용.

## 5. 배포 (Vercel)
- [ ] Vercel env에 Kakao 키(REST·JS)·Supabase 키 등록. 서버 전용 키는 서버 env로.

## 6. 정본·참고
- 제품 정본: `guides/data-smoking-map-kit/SPEC.md` · 데이터: `.../data/SCHEMA.md` · 디자인: `guides/design/smoking-guidelines.md` · 스펙: `docs/superpowers/specs/2026-07-29-smoking-design.md`.
- 커버리지는 34개 시군구만 — kit §5대로 정직하게 배너로 고지(이미 구현, `byRegion` 기준 동적).

## 나중 (연결과 무관한 후속)
- 검색 화살표키 내비게이션(`SpotSearch` //TODO) · 로딩 스켈레톤 · 다크모드.
