# 흡연구역 지도 — 작업 지시서

이 문서는 **클로드 코드가 읽고 그대로 실행하는 작업 지시서**입니다.
데이터는 이미 만들어져 있고, 지도 앱을 만드는 일이 남았습니다.

- **스택**: Next.js (App Router) + 네이버 지도 Web Dynamic Map + Supabase
- **데이터**: 전국 34개 시군구 흡연구역 1,114건 (`data/smoking_areas.json`)
- **화면·기능 사양**: `SPEC.md`
- **데이터 필드 정의**: `data/SCHEMA.md`

---

## 시작하기 전에

### 반드시 지킬 것

1. **데이터 파일을 직접 수정하지 않는다.** `data/smoking_areas.json`은 `scripts/build.py`가
   원본 CSV에서 생성한 산출물입니다. 데이터에 문제가 있으면 `build.py`를 고쳐 재생성하세요.
   단, `scripts/geocode.py`는 예외로 이 파일을 제자리에서 갱신합니다(설계된 동작).

2. **좌표가 없는 레코드를 지도에 억지로 올리지 않는다.** `lat`/`lng`가 `null`인 건은
   지오코딩 전까지 지도에 나오면 안 됩니다. 0,0으로 채우거나 시군구 중심으로 대체하지 마세요.

3. **실내 흡연실을 기본 노출하지 않는다.** 1,114건 중 644건(58%)이 당구장·PC방 내부
   흡연실입니다. 아무나 들어갈 수 있는 곳이 아니라 기본 필터에서 빼야 합니다.
   자세한 이유는 `SPEC.md`의 "카테고리 정책" 참고.

4. **`source_reference_date`를 UI에 노출한다.** 원본 기준일이 2019~2026년으로 제각각이라
   오래된 데이터에는 이미 없어진 구역이 섞여 있습니다.

### 사용자에게 먼저 받아야 하는 것

작업을 시작하려면 API 키 3개가 필요합니다. 없으면 사용자에게 요청하세요.

| 키 | 발급처 | 용도 |
|---|---|---|
| 네이버 지도 Client ID | https://console.ncloud.com/maps/application | 지도 표시 |
| Supabase URL + anon/service_role 키 | Supabase 프로젝트 설정 > API | 데이터 저장·조회 |
| 카카오 REST API 키 | https://developers.kakao.com | 지오코딩 (1단계에서만) |

`.env.example`을 `.env.local`로 복사해서 채우게 하세요.

---

## 1단계 — 지오코딩 (가장 먼저, 건너뛰지 말 것)

**현재 1,114건 중 862건(78%)에 좌표가 없습니다.** 이걸 먼저 채우지 않으면
지도에 252개 점만 찍히고 대부분의 지역이 텅 빕니다.

```bash
export KAKAO_REST_API_KEY="발급받은키"
python3 scripts/geocode.py data/smoking_areas.json
```

이 스크립트가 하는 일:

1. `geocode_status`가 `pending`인 862건에 위경도를 채웁니다.
   `address.road` → `address.jibun` → `geocode_query` 순으로 시도하고,
   주소 검색이 실패하면 키워드(POI) 검색으로 폴백합니다.
2. 도로명주소는 있는데 지번주소가 빈 727건에 정확한 지번주소를 채웁니다.
   (구로구 원본의 지번이 도로명과 어긋나 있어 비워둔 건들 포함)

**확인할 것**

- 실행 후 `geocode_status`가 `failed`인 건이 몇 개인지 보세요. 100건을 넘으면
  `geocode_query`가 부실한 것이니 사용자에게 알리고 다음 단계로 넘어가세요.
- 스크립트가 "원본 좌표와 도로명주소 위치가 300m 차이" 경고를 내면 **원본 좌표를 그대로 둡니다.**
  지자체가 실측한 좌표가 API 추정치보다 정확합니다.
- `.geocode_cache.json`이 생깁니다. 재실행 시 API 호출을 아끼므로 지우지 마세요.

```bash
# 진행 상황 확인
python3 -c "
import json, collections
d = json.load(open('data/smoking_areas.json'))
print(collections.Counter(r['geocode_status'] for r in d))
print('좌표 있음:', sum(1 for r in d if r['lat']))
"
```

---

## 2단계 — Supabase 스키마

SQL 두 개를 순서대로 실행합니다. Supabase MCP를 쓸 수 있으면 `apply_migration`으로,
아니면 SQL Editor에 붙여넣으세요.

```
sql/001_schema.sql     -- PostGIS, region/smoking_area 테이블, 인덱스, RLS
sql/002_functions.sql  -- 조회 RPC 4개
```

만들어지는 것:

| 이름 | 용도 |
|---|---|
| `smoking_area` | 본체. `geom`은 lat/lng에서 자동 생성되는 geography 컬럼 |
| `region` | 시군구 코드표 |
| `smoking_area_mapped` | 좌표 있는 것만 + 지역명 조인한 뷰 |
| `smoking_areas_in_bounds()` | 화면 영역 안의 구역 — **지도의 주력 쿼리** |
| `smoking_areas_nearby()` | 현재 위치에서 가까운 순 + 거리(m) |
| `smoking_areas_search()` | 명칭·주소 검색 |
| `smoking_areas_by_region()` | 시군구별 집계 |

RLS는 익명 읽기만 허용합니다. 쓰기는 service_role 키로만 됩니다.

---

## 3단계 — 데이터 적재

```bash
pip install supabase
export SUPABASE_URL="https://xxxx.supabase.co"
export SUPABASE_SERVICE_ROLE_KEY="eyJ..."
python3 scripts/load_supabase.py
```

`id` 기준 upsert라 여러 번 돌려도 안전합니다. 먼저 `--dry-run`으로 확인하세요.

적재 후 검증:

```sql
select count(*) from smoking_area;                        -- 1114
select count(*) from smoking_area where lat is not null;   -- 지오코딩 성공 수
select category, count(*) from smoking_area group by 1;
select * from smoking_areas_nearby(37.5665, 126.9780, 2000);  -- 서울시청 반경 2km
```

---

## 4단계 — Next.js 앱

`SPEC.md`의 화면 사양을 따라 만듭니다. 여기서는 스택 관련 함정만 정리합니다.

### 권장 구조

```
app/
  layout.tsx
  page.tsx                  지도 화면 (메인)
  api/areas/route.ts        bounds 쿼리 프록시 (선택)
components/
  NaverMap.tsx              지도 컨테이너
  MarkerLayer.tsx           마커 + 클러스터링
  AreaSheet.tsx             하단 상세 시트
  FilterBar.tsx             카테고리 필터
  NearbyButton.tsx          현재 위치 기반 탐색
lib/
  supabase.ts               클라이언트 (anon 키)
  types.ts                  SCHEMA.md 기준 타입
  naver.d.ts                네이버 지도 타입 선언
```

### 네이버 지도 로드 — 함정 3가지

**① 파라미터명은 `ncpKeyId`입니다.** 예전 문서의 `ncpClientId`를 쓰면 인증에 실패합니다.
개인/일반 기업용이 통합되면서 바뀌었습니다.

```tsx
// app/layout.tsx
import Script from 'next/script';

<Script
  strategy="beforeInteractive"
  src={`https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=${process.env.NEXT_PUBLIC_NAVER_MAP_CLIENT_ID}`}
/>
```

**② 콘솔에서 "Dynamic Map"을 체크해야 합니다.** 체크가 안 되어 있으면
지도가 안 뜨고 **429 Quota Exceed**가 납니다. 인증 오류처럼 안 보여서 헤매기 쉽습니다.

**③ Web 서비스 URL에 `http://localhost:3000`을 등록해야 로컬에서 뜹니다.**
배포 도메인도 따로 등록해야 합니다.

### 마커 클러스터링

네이버 지도 SDK에는 클러스터링이 내장되어 있지 않습니다.
`navermaps/marker-tools.js` 저장소의 `MarkerClustering.js`를 `public/`에 두고 로드하세요.
서울 도심은 마커가 겹치므로 클러스터링 없이는 쓸 수 없습니다.

### SSR 주의

지도는 `window.naver`에 의존하므로 클라이언트 전용입니다.

```tsx
const NaverMap = dynamic(() => import('@/components/NaverMap'), { ssr: false });
```

### 데이터 조회

지도를 움직일 때마다 `smoking_areas_in_bounds`를 호출합니다.
`idle` 이벤트에 200~300ms 디바운스를 걸어 과호출을 막으세요.

```ts
const { data } = await supabase.rpc('smoking_areas_in_bounds', {
  min_lat: sw.lat(), min_lng: sw.lng(),
  max_lat: ne.lat(), max_lng: ne.lng(),
  categories: ['outdoor_designated', 'outdoor_booth'],  // 기본값
});
```

---

## 5단계 — 검증

지도를 다 만든 뒤 아래를 직접 확인하고, 결과를 사용자에게 보고하세요.

- [ ] **좌표 정확도 표본 검사** — 무작위 10건을 골라 지도 위 마커 위치와
      `address_display`가 맞는지 눈으로 확인. 특히 `geocode_status = 'geocoded'`인 건 위주로.
- [ ] **필터 동작** — 실내 흡연실 토글을 껐을 때 644건이 사라지는지.
- [ ] **빈 지역 확인** — `geocode_status = 'failed'`가 몰린 시군구가 있는지
      (`select sigungu_code, count(*) ... group by 1`). 특정 지역이 통째로 비면 원인을 밝힐 것.
- [ ] **모바일 뷰** — 실제 사용은 대부분 길에서 폰으로 합니다. 375px 폭에서 확인.
- [ ] **현재 위치 권한 거부 시 동작** — 거부해도 지도는 정상 동작해야 합니다.
- [ ] **원본 기준일 노출** — 상세 시트에 기준일이 보이는지.

---

## 데이터를 다시 만들어야 할 때

원본 CSV가 갱신되거나 지자체를 추가할 때만 해당합니다.

```bash
# scripts/build.py 의 SRC 경로를 원본 CSV 폴더로 바꾸고
python3 scripts/build.py
```

지자체 추가 절차:

1. `build.py`의 `SIGUNGU` 딕셔너리에 시군구 5자리 코드 추가
2. 파서 블록 하나 추가 (기존 블록을 복사해 컬럼명만 바꾸면 됩니다)
3. 같은 지자체의 구판 데이터셋이 있으면 `SUPERSEDED`에 한 줄 추가
4. 재실행 후 콘솔에 찍히는 검증 오류·중복 제거 로그 확인

---

## 참고 자료

- 네이버 지도 API v3 문서 — https://navermaps.github.io/maps.js.ncp/
- 클라이언트 ID 발급 — https://console.ncloud.com/maps/application
- 카카오 로컬 API — https://developers.kakao.com/docs/latest/ko/local/dev-guide
- Supabase PostGIS — https://supabase.com/docs/guides/database/extensions/postgis
