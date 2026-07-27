# data/

| 파일 | 내용 |
|---|---|
| `smoking_areas.json` | 통합 데이터셋 1,114건 (JSON 배열) — **주력 파일** |
| `region_codes.json` | 행정표준코드 시도/시군구 코드표 |
| `dedup_log.json` | 중복 제거 이력 6건 (무엇을 왜 합쳤는지) |
| `coord_dropped.json` | 원본 좌표 오류로 폐기하고 지오코딩 대상으로 돌린 2건 |
| `SCHEMA.md` | **필드 정의·코드값·데이터 한계 — 코드 짜기 전에 읽을 것** |

`smoking_areas.json`은 `scripts/build.py`가 원본 공공데이터 CSV 35개에서 생성한 산출물입니다.
직접 편집하지 말고 `build.py`를 고쳐 재생성하세요.
단 `scripts/geocode.py`는 이 파일을 제자리에서 갱신합니다(설계된 동작).
