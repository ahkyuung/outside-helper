# 약속시간 잡기 (Meet Scheduler) — 설계 스펙

날짜: 2026-07-28 · 상태: 승인됨 · 관련 디자인셋: `guides/design/meet-scheduler-guidelines.md`

## 1. 목표
여러 명이 되는 요일·시간을 겹쳐 보고, 참여자들의 주소 중간 지점에서 가장 가까운 지하철역을 알려주는, 로그인 없이 링크로 참여하는 약속 잡기. 홈에서 진입하는 첫 기능.

## 2. 확정된 결정
- **신원:** 생성자만 로그인(Supabase Auth), 참여자는 익명(초대 링크 + 닉네임).
- **지도 없음:** "중간 거리 지하철역은 ○○입니다" 텍스트 배너만.
- **위치→역:** 주소 지오코딩 + 중간점 근처 지하철역(SW8)을 Kakao Local REST로. 키는 env·서버측.
- **가용시간:** when2meet식 날짜×시간 그리드, 만남주(날짜 범위) 내. 기본 09–24시·60분.
- **집계:** 입장/새로고침 시 조회(겹침 히트맵). 실시간 아님.
- **참여자 보안:** 참여자 관련 읽기/쓰기는 Server Action(service_role)만. `participants`·`availabilities`는 RLS 전면 차단(소유자 select 정책만 예외). `rooms`는 `owner_id = auth.uid()` RLS.

## 3. Mock-now 제약 (2026-07-28)
사용자가 **내일 직접** Kakao + Supabase(Auth 포함)를 연결한다. 따라서:
- 모든 외부 연결부는 **깨끗한 seam 뒤에서 목데이터**로 구현하고, 사용자가 완성할 지점마다 `//TODO`.
- 마이그레이션 SQL은 **작성하되 적용하지 않음**(내일 사용자가 적용).
- Seam 목록:
  - `lib/meet/repo.ts` — 데이터 접근 인터페이스. 지금은 `repo.mock.ts`(인메모리 싱글턴). `repo.supabase.ts`는 //TODO 스텁. env 유무로 선택.
  - `lib/auth.ts` — 생성자 세션. 지금은 목 세션(고정 유저). //TODO: Supabase Auth 연결.
  - `lib/kakao.ts` — `geocode(address)`, `nearestStation(lat,lng)`. 지금은 고정 좌표/역명 목. //TODO: 실제 REST + `KAKAO_REST_API_KEY`.
- 인메모리 목은 dev 서버 프로세스 내에서만 유지(재시작 시 초기화). E2E는 한 세션 내 통과.

## 4. 아키텍처
- **라우트:** `/`(홈) · `/smoking`(준비중) · `/meet/new`(생성, 로그인) · `/meet/[token]`(방).
- **서버 경계:** `app/meet/actions.ts` 서버액션 — `createRoom`(auth), `getRoomByToken`, `joinRoom`, `saveAvailability`, `saveLocation`, `getAggregate`, `getMidStation`. 클라이언트는 스케줄러 테이블 직접접근 없음.
- **순수 로직:** `lib/meet/` — `slots.ts`(범위→슬롯), `aggregate.ts`(겹침 집계), `geo.ts`(중심좌표). 단위 테스트 대상.
- **UI:** 모바일 우선 iOS HIG. Tailwind 테마에 디자인셋 토큰. 블러 내비 + 그룹리스트 공용 셸. 지도 없음.

## 5. 데이터 모델 & RLS (마이그레이션 파일로 작성, 적용은 내일)
```
rooms(id uuid pk, owner_id uuid→auth.users, name text, headcount int null,
      meet_start date, meet_end date, daily_start_hour int d9, daily_end_hour int d24,
      slot_minutes int d60, invite_token text unique, created_at timestamptz)
participants(id uuid pk, room_id uuid→rooms cascade, nickname text, is_owner bool,
      secret uuid, address text null, lat float8 null, lng float8 null, created_at)
availabilities(id uuid pk, participant_id uuid→participants cascade, room_id uuid,
      slot_start timestamptz, unique(participant_id, slot_start))
```
- RLS: `rooms` → owner_id=auth.uid() (select/insert/update/delete). 공개 select 없음.
- `participants`·`availabilities` → anon/authenticated 정책 없음(전면 차단). 소유자 편의 select만: `room_id in (select id from rooms where owner_id = auth.uid())`. 쓰기는 service_role.
- 인덱스: `rooms.invite_token`, `participants.room_id`, `availabilities.room_id`, `availabilities.participant_id`.
- 초대 토큰: 내장 `crypto` base64url ~16B(의존성 0).

## 6. 화면/플로우
`guides/design/meet-scheduler-guidelines.md` §4를 정본으로 따른다. 요약:
- `/meet/new`(모달, 로그인): 모임명·인원(선택)·만남주·시간창 → "만들고 링크 받기" → `/meet/[token]` + 초대링크.
- `/meet/[token]`: (최초) 닉네임 시트 → 내 가능시간 그리드(자동저장) → 모두의 시간(집계) → 주소 입력 → 중간역 배너. 생성자 전용 "관리(삭제)".
- `/smoking`: 준비중 플레이스홀더.

## 7. 라이브러리 & 보안 게이트
설치 전 각 라이브러리: 다신호 점검(나이·메인테이너·typosquat·의존성 깊이) + `yarn audit` + `npm audit --audit-level=high`. npm이 만든 `package-lock.json`은 사이클에서 제거(yarn 기반).
- `react-day-picker`(+`date-fns`) — shadcn Calendar 경유(만남주 범위).
- `zod` — 서버액션 입력 검증.
- 초대 토큰: 내장 `crypto`. 시간 그리드: 커스텀. Kakao: fetch(목).
- 아이콘: lucide-react(기존).

## 8. 구현 단계 (사이클마다 E2E→수정→커밋, 마일스톤마다 code-reviewer→push, private)
- **0** — Tailwind 토큰/공용 셸 + `lib/meet/` 순수로직 + repo/auth/kakao seam(목) + 마이그레이션 SQL(미적용).
- **1** — 홈 + 라우팅(약속시간 잡기→/meet/new, 흡연구역 준비중→/smoking). E2E: 홈 렌더·링크.
- **2** — 방 만들기(목 로그인) + 초대링크. E2E: 생성·링크.
- **3** — 입장(닉네임) + 가용시간 그리드 + 집계. E2E: 참여·선택·집계.
- **4** — 주소 입력 → 중간역 배너(목). E2E: 주소·역명.

## 9. 테스트/보안
- E2E: Kakao·Auth는 목(seam이 곧 테스트 더블). 순수 로직은 단위 테스트.
- 매 사이클: `package-lock.json` 잔존 검사·제거. 키는 env+gitignore.

## 10. 범위 밖 / 다음
- 실제 Supabase/Kakao 연결(사용자, 내일) · 실시간 반영 · 슬롯 30분 · 결과시간 확정/알림 · 다크모드 · 흡연구역 데이터 로드.
