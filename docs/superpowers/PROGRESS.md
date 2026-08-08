# outside-helper 진행상황 (이어하기용)

> 마지막 갱신: 2026-08-08. 다음 세션이 이 문서만 읽고 이어서 작업할 수 있도록 정리.

## 0. 한눈에 보기

- **3개 기능 전부 `main`에 병합 + Vercel 배포 중**: 나갈 준비 타이머(완전 로컬), 흡연구역(실 Supabase), 약속시간 잡기(코드 완성·**"준비 중"으로 닫아둠**).
- **Supabase**: 사용자의 기존 클라우드 프로젝트 **`stories` (project_id `xjppoqillkpuqyfimjze`)** 를 공용으로 사용.
- **자동 커밋 훅**: 파일 편집 시 현재 브랜치에 "Update from Claude Code"로 자동 커밋(+push). 커밋 메시지가 뭉뚱그려지지만 내용은 반영됨.
- **DB 변경은 즉시 프로덕션 반영**(코드가 아니라 데이터라 배포 불필요). 코드 변경은 push → Vercel 자동배포(1~2분).

## 1. 흡연구역 지오코딩 정확도 작업 ⭐ (가장 최근/진행 중인 핵심)

### 현재 데이터 상태 (`smoking_area` 테이블)
- 총 **1,114행** / 좌표 있음 **1,026** / 좌표 없음 **88**.
- `geom` 컬럼은 **`GENERATED ALWAYS`** (lat/lng에서 자동 계산). → **lat/lng만 UPDATE하면 geom 자동 갱신**, `nearby` RPC에 바로 반영. geom을 직접 set하면 에러.
- 지역 조인용 `region` 테이블 34개 시군구. `smoking_area.sigungu_code`(bpchar) → `region.sigungu_code`.
- `category`는 enum이 아니라 **text**.

### 지오코딩 방법 (⚠️ 반드시 이 방식 — 과거 실수의 교훈)
초기엔 주소검색만 썼고, 실패분은 "지역명 + 이름" 키워드검색을 썼는데 **이게 틀렸음**:
- **지역명을 붙여 키워드검색하면 Kakao 랭킹이 오염**됨. 예: `"경기도 안양시 동안구 범계역 2번출구"` → 1등 결과가 **"평촌역명당복권방"**(복권방!). 지역만 검증하고 place_name을 안 봐서 그걸 채택 → 범계역이 평촌역 근처로 잘못 찍힘.

**올바른 정밀 방법** (2026-08-08 파이프라인):
1. **plain 이름으로** Kakao 키워드검색 (`keyword.json`, 지역명 안 붙임). 예: `"범계역 2번출구"` → 1등 `"범계역 4호선 2번출구"` (정확).
2. 결과 중 **place_name이 스팟 이름과 실제 일치**하는 것만 채택: 이름 첫 토큰(앵커)이 place_name에 포함 + 토큰 겹침 점수 최대 + **시군구 일치**(안전망).
3. **도로명+건물번호 있는 주소는 `address.json`으로 교차검증**(`road_address.main_building_no` 존재 시 정밀). 이름검색과 주소검색이 <300m로 **일치하면 최고 신뢰(A)**.
4. 신뢰 등급: **A** = 이름∩주소 일치 / **B** = 이름이 고유 랜드마크로 정밀 매칭 / **C** = 도로명주소 정밀.
5. 기존 좌표와 **70m↑ 차이**일 때만 제안. 적용은 **검수 후**.

### 적용 규칙 (안전 우선 — 틀릴 위험 있으면 안 건드림)
- **A 전부 적용** (주소 교차검증됨).
- **B는 화이트리스트 + 거리<800m만**: `대학교|병원|출구|구청|시청|보건소|경찰서|소방서|세무서|우체국|도서관|휴게소|의료원|아이파크몰|백화점|이마트|…`. → 체인/일반명("이디야","하나병원","PC방","당구장")과 동명 다른 도시/지점을 배제.
- **C(도로명주소) 적용.**

### 지금까지 처리 결과
- ✅ **43곳 교정 적용** (자동 42 + 범계역 수동). 대표: 평촌역·범계역·을지로입구역 8번출구·국민대·서경대·한성대·순천향대병원·아이파크몰 달/해·서울의료원·부산광역시의료원/의회·동아대병원·안양종합운동장·서대문구청 등.
- ⏸️ **11곳 보류** (적용하면 오히려 틀려짐 — 손 안 댐): 서구청(344km)·서부경찰서(197km) 등 **동명 다른 도시**, 탐앤탐스 "군자역점"·PC방·당구장 등 **체인 다른 지점**, 용마스크린골프 등 **엉뚱 매칭**.
- ⚪ **88곳 좌표 미정**: 상호가 자주 바뀌는 중랑구 PC방/당구장류. 신뢰할 매칭 없음.

### 다음에 이어서 할 방법
- **재실행**: `.env.local`의 `KAKAO_REST_API_KEY`로 위 "올바른 정밀 방법"을 스크립트로 돌린다. (지난 스크립트는 스크래치에 있었고 세션 종료로 삭제됨 → 위 알고리즘대로 재작성.)
  - 스팟 조회: **anon(publishable) 키로 PostgREST 읽기 가능** — `GET {SUPABASE_URL}/rest/v1/smoking_area?select=id,name,address_display,lat,lng&limit=1000&offset=N` (헤더 `apikey`, `Authorization: Bearer`). RLS에 public-read 있음.
  - 쓰기(UPDATE)는 anon 불가 → **Supabase MCP `execute_sql`(어드민, RLS 우회)** 로 `update ... from jsonb_array_elements('[...]'::jsonb)`. service_role 불필요.
  - 컨텍스트 절약: 대량 데이터는 서브에이전트/백그라운드로 처리하고 요약만 받기.
- **개별 교정**(가장 안전): 사용자가 "○○ 위치 이상해"라고 하면 → `keyword.json`에서 plain 이름으로 실좌표 확인 → 해당 id UPDATE. (평촌역·범계역이 이 방식.)
- **미정 88곳**: 상호 검색이 어려워 자동화 한계. 지번 주소 기반 근사 좌표라도 원하면 별도 논의.

## 2. 흡연구역 지도 / UX (코드, `app/smoking/`)
- **지도 중심 레이아웃**: 전체화면 Kakao 지도 + 위에 떠 있는 검색/필터/뒤로가기(z-10) + 하단 **"목록" 햄버거 버튼** → `SpotListSheet`(하단 시트).
- 지도: **패닝 고정(setDraggable false) + 줌아웃 2km 상한(setMaxLevel) + 줌인 무제한**. 초기 레벨 6.
- **내 위치**: 파란 점 + 확산 펄스 halo(WAAPI). 실 GPS일 때만 표시(`myLocation`, 거부 시 null).
- **마커 탭 → 이름 툴팁 → 툴팁 탭 → 상세 시트**.
- **반경 2km**(`RADIUS_LADDER_M=[2000,5000,10000,30000,100000]`, 비면 확장).
- **주소 검색 → 현위치 이동**: 검색창에 주소 입력 → "'…' 주변 보기" → `geocodeAddress` 서버액션(`lib/kakao.ts`, 주소→키워드 폴백) → origin 이동.
- **길찾기**: `nmap://`(먹통) → **Kakao 링크** `https://map.kakao.com/link/to/{name},{lat},{lng}`(웹·앱 동작).
- 핵심 파일: `components/smoking/SmokingMap.tsx`, `SpotListSheet.tsx`, `SpotSearch.tsx`, `SpotDetailSheet.tsx`, `lib/kakao-map.ts`(JS SDK 로더), `app/smoking/page.tsx`, `app/smoking/actions.ts`.
- JS SDK는 `NEXT_PUBLIC_KAKAO_JS_KEY` 필요(로컬엔 없어서 `MapPlaceholder` 폴백, 프로덕션은 배포 도메인 등록됨).

## 3. 약속시간 잡기(meet) — 코드 완성, "준비 중"으로 닫힘
- 홈에서 **"준비 중"(disabled)** — 재활성화하려면 `app/page.tsx`의 해당 `GroupRow`에 `href="/meet/new"` + `iconColor={MEET_COLOR}` 복원.
- 배선 완료: `lib/meet/repo.supabase.ts`(service_role, server-only), 매직링크 인증(`components/magic-link-form.tsx` → `app/auth/callback` PKCE), `getRepo()`/`getSession()`은 **`NEXT_PUBLIC_SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` 둘 다 있을 때만** 실모드(아니면 mock 폴백).
- **활성화 남은 것**: Supabase 대시보드 매직링크 설정(Email provider + URL Configuration의 Site URL/Redirect URLs에 localhost + Vercel 도메인). 가이드: `docs/superpowers/MEET-SUPABASE-WIRING.md`.

## 4. 키 / 환경
- 로컬 `.env.local`(gitignore, 커밋 안 됨): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `KAKAO_REST_API_KEY`. (service_role은 로컬에 없음 → meet 로컬은 mock.)
- Vercel: 위 공개키들 + `NEXT_PUBLIC_KAKAO_JS_KEY` + `SUPABASE_SERVICE_ROLE_KEY` + `KAKAO_REST_API_KEY` 모두 있음.
- 노출됐던 `KAKAO_REST_API_KEY`는 **rotate 권장**(대화 중 붙여넣어짐).
- 테스트: `yarn test`(vitest), `yarn playwright test`(E2E — `playwright.config.ts`에서 NEXT_PUBLIC_* 공란 처리해 **강제 mock**으로 결정론 유지), `yarn lint`(biome, env `!` noNonNull 경고는 템플릿 관례), `yarn build`.

## 5. 다음 할 일 후보
1. **지오코딩**: 보류 11곳/미정 88곳 개별 검토, 또는 정밀 파이프라인 재실행(§1 방법).
2. **meet 활성화**: 대시보드 매직링크 설정 후 홈 행 복원 + 실 DB 왕복 테스트.
3. **Kakao REST 키 rotate**.
4. 흡연 지도 줌 레벨(2km 상한=레벨 6) 미세조정 필요 시 `SmokingMap.tsx`의 `MAP_LEVEL` 숫자만 변경.
