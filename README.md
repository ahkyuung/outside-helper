# outside-helper

바깥사람들을 위한 앱. 집을 나서기 전부터 밖에서 움직이는 동안 필요한 작은 도구들을 한곳에 모은 모바일 웹앱입니다.

**배포:** https://outside-helper.vercel.app

<p>
  <img src="docs/screenshots/home.png" width="240" alt="홈 화면" />
</p>

## 기능

### 나갈 준비 타이머

외출 준비를 단계별로 쪼개서 하나씩 카운트다운합니다.

- 샤워 15분 → 머리 말리기 10분 → 옷 입기 5분처럼 **단계를 묶어 프리셋**으로 저장
- 단계 순서 변경, 추가/삭제, 프리셋 편집
- 실행 화면에서 현재 단계 남은 시간, 전체 진행도, 다음 단계를 한눈에 확인
- 단계 시간이 끝나면 **알림음 + 진동**, 시간을 넘기면 초과 시간(`+mm:ss`) 표시
- 시작 / 중단 / 넘어가기, 마지막 단계 후 준비 완료 요약
- 로그인 없이 동작, 데이터는 브라우저(localStorage)에만 저장

| 프리셋 목록 | 프리셋 편집 | 실행 |
|:---:|:---:|:---:|
| <img src="docs/screenshots/timer-list.png" width="220" alt="프리셋 목록" /> | <img src="docs/screenshots/timer-edit.png" width="220" alt="프리셋 편집" /> | <img src="docs/screenshots/timer-run.png" width="220" alt="타이머 실행" /> |

### 필요한 구역 찾기

내 위치 주변에 있는 필요한 구역을 지도에서 바로 찾습니다.

- 카카오 지도에 **현재 위치 기준 반경 2km** 안의 구역을 마커로 표시하고, 근처에 없으면 범위를 자동으로 넓힘
- 마커를 탭하면 이름, 한 번 더 탭하면 상세 정보(유형, 주소)
- 목록 시트에서 가까운 순으로 보기, 유형별 필터
- 이름이나 주소로 검색하고, 주소를 입력하면 그 주변으로 이동
- 주소를 탭하면 복사, **길찾기**는 카카오맵으로 연결
- 데이터 기준일이 2년 넘은 곳은 "현재는 운영하지 않을 수 있어요" 안내

<p>
  <img src="docs/screenshots/area-map.png" width="240" alt="필요한 구역 찾기 지도 화면" />
</p>

### 약속시간 잡기 (준비 중)

여러 명이 만날 시간과 장소를 정하는 기능입니다. 코드는 완성됐고, Supabase 매직링크 인증 설정 후 홈에서 활성화할 예정입니다.

- 방을 만들고 초대 링크 공유, 닉네임으로 참여
- 날짜 범위와 하루 시간대 안에서 각자 가능한 시간을 그리드로 표시
- 모두가 되는 시간대를 집계해서 보여줌
- 참여자 출발지를 바탕으로 **중간 지하철역** 추천

## Tech Stack

- **Next.js** (App Router, TypeScript)
- **Supabase** (Postgres, Auth, `@supabase/ssr`)
- **Tailwind CSS** + shadcn/ui
- **Biome** (lint/format)
- **Playwright** (E2E)
- Package manager: **yarn**

## Getting Started

```bash
# 1. 환경 변수 설정
cp .env.example .env.local
# .env.local 에 Supabase URL / anon key 채우기

# 2. (선택) 로컬 Supabase 스택
yarn supabase start

# 3. 개발 서버
yarn dev            # http://localhost:3000
```

## Scripts

| 명령 | 설명 |
|------|------|
| `yarn dev` | 개발 서버 |
| `yarn build` | 프로덕션 빌드 |
| `yarn lint` | Biome 검사 |
| `yarn format` | Biome 포맷 |
| `yarn e2e` | Playwright E2E |
| `yarn supabase gen types typescript --local > lib/database.types.ts` | DB 타입 생성 |
