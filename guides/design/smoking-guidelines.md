# 흡연구역 (Smoking Areas) — 디자인 가이드라인 v1

`design-guidelines.md`의 확장 문서. **토큰·타이포·레이아웃·버튼·아이콘·카피 톤은 본 가이드라인 상속.** 제품 동작의 정본은 `guides/data-smoking-map-kit/SPEC.md`(지도 중심, 리뷰 없음). 데이터 모델은 `guides/data-smoking-map-kit/data/SCHEMA.md` + `sql/`.

## 0. 정본·범위
- **kit SPEC 우선**: 지도 + 하단 시트, 카테고리 필터, 가까운 순, 검색, 커버리지 정직 고지. **리뷰·신선도 배지 없음**(design-guidelines §5.6은 이 기능엔 적용 안 함 — kit SPEC이 명시적으로 리뷰를 범위 밖으로 둠).
- **mock 현실**: `smoking_areas.json` 1114건은 `lat/lng=null`. mock-geocode로 좌표를 채우고, **Kakao 지도 SDK·Supabase는 나중**(seam 뒤 //TODO). 따라서 mock에서는 **리스트가 주 화면**, 지도는 placeholder.

## 1. 카테고리 배정 (본 §9 확장)
| 항목 | 값 |
|---|---|
| `Category`(홈) | `smoking` |
| 카테고리 컬러 | **`#007AFF` (blue, 본 §1 흡연구역 지정색)** |
| Lucide 아이콘 | `cigarette` |
| 지도 | Kakao(나중) — mock은 placeholder |

**흡연구역 데이터 category**(kit §2, 마커·행 구분에 사용):
| category | 라벨 | 기본 노출 | 시각 |
|---|---|---|---|
| `outdoor_designated` | 실외 지정 흡연구역 | 켬 | blue 채운 칩 |
| `outdoor_booth` | 실외 흡연부스 | 켬 | blue 테두리 칩(부스 느낌) |
| `indoor_smoking_room` | 실내 흡연실 | **끔** | 명도 낮춘 회청색 + "업소 이용 시에만" |
| `unspecified` | 흡연구역 | 켬 | blue |
색은 blue 한 계열, 명도로만 구분(kit §3-1: 무지개색 금지).

## 2. 홈 통합
- 기존 "흡연구역" **준비 중 행을 활성화**(본 §4.2 비활성 스타일 해제) → `/smoking`. 아이콘 칩 blue `cigarette`.

## 3. 추가 컴포넌트 (본 §1·§3·§4.4 상속)

### 3.1 흡연구역 행 (`SpotRow`) — 본 §4.4 기반
```
{name} (16.5/600)                         {거리}m (17/600/blue)  ›
{category 라벨} · {area_sqm}㎡ (13.5/sec)   {sigungu} (12/tert)
[detail 있으면] {detail 요약} (12.5/sec)
```
- 거리 표기 `120m`(kit §4). 실내 흡연실 행은 명도 낮춤 + 우측에 작은 "업소 전용" 캡션.
- detail(예 "10층 옥상")은 kit §8에서 마커 위치만큼 중요 → 요약 노출.

### 3.2 필터 패널 (`FilterPanel`) — kit §3-3
- 상단 바 "필터" → 3개 토글: 실외 흡연구역(켬) / 실외 흡연부스(켬) / 실내 흡연실(끔, "업소 이용 시에만" 라벨).
- **선택 상태는 URL 쿼리**(`?cat=outdoor_designated,outdoor_booth`) — 공유 시 그대로 열림.

### 3.3 커버리지 배너 (`CoverageBanner`) — kit §5
- 현재 위치/지도 중심이 지원 시군구(현재 34개) 밖이면 상단 얇은 배너: "이 지역은 아직 데이터가 없어요 · 현재 34개 시군구 지원". mock은 `byRegion()`로 커버 시군구 목록 확보.

### 3.4 지도 placeholder (`MapPlaceholder`)
- 상단 지도 자리에 회색 카드 + `map-pin` + "지도는 준비 중입니다"(내부적으로 //TODO: Kakao Maps SDK). Kakao 연결 시 실지도+마커로 교체. mock에선 리스트가 답을 준다.

### 3.5 상세 시트 (`SpotDetailSheet`) — 본 §5.5 + kit §3-2
바텀시트(지도가 보이도록 전체 덮지 않음; mock에선 리스트 위 시트). 필드 규칙 kit §3-2 준수:
- name(Sheet Title 26/700) / aka 있으면 "다른 이름: ○○" / category 한국어 라벨 · area_sqm(`75㎡`) · facility_form(개방형/부분개방형/밀폐형, 있을 때) / unit_count(`흡연구역 2개소`, 있을 때).
- 주소 카드: address_display(항상, **탭 복사** — 본 §5.5 복사 패턴) + detail(있을 때, 상세 위치).
- operator("관리: ○○") / **source_reference_date 항상** — 2년 이상 경과 시 경고 병기: "2021년 기준 정보입니다. 현재는 운영하지 않을 수 있어요."(orange, 본 §1).
- geocode_status==='geocoded' → "주소를 기준으로 추정한 위치입니다."(secondary).
- **길찾기**(Primary): 네이버 지도 `nmap://route/walk?dlat={lat}&dlng={lng}&dname={name}&appname={도메인}`, 앱 없으면 웹 지도 폴백.

### 3.6 검색 (`SpotSearch`) — kit §3-4
- 상단 검색 필드(본 §5.3 스타일). 입력 300ms 디바운스, `search` RPC(mock), 결과 최대 20, 선택 → 상세 시트.

### 3.7 빈 상태 (kit §4)
- 반경 내 없음: "주변 1km 안에 등록된 흡연구역이 없어요." + "이 지역은 아직 데이터가 없을 수 있습니다." — **"없음"과 "데이터 미비"를 구분**.

## 4. 화면 (`/smoking`)
블러 내비(뒤로 "홈" + 타이틀 "흡연구역"). 위→아래: CoverageBanner(조건부) → 검색 필드 + 필터 버튼 → MapPlaceholder → **가까운 순 SpotRow 리스트**. 행 탭 → SpotDetailSheet.
- 초기 기준 위치: geolocation 허용 시 현위치, 없거나 거부 시 **서울시청(37.5665, 126.9780)** 조용히 폴백(kit §3-1, 권한 거부를 오류로 처리 금지).

## 5. 카피 톤 (본 §7 상속)
- 존댓말, 느낌표·이모지 금지. 숫자 단위 붙여쓰기: `120m`, `75㎡`, `2개소`, `34개 시군구`.
- 데이터 한계는 숨기지 말고 밝힌다(kit §8: 기준일·추정위치·커버리지).

## 6. 데이터 모델 — `guides/data-smoking-map-kit/data/SCHEMA.md` + `sql/001_schema.sql` 그대로. mock store가 4개 RPC(`nearby`/`inBounds`/`search`/`byRegion`)를 TS로 재현.

## 7. 미해결 / 다음
- Kakao Maps SDK 실지도 + 마커/클러스터(kit §3-1) · Supabase 연결(RPC) · 실제 Kakao geocode 좌표 · 다크모드.
