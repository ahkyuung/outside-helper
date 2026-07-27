# 내일 연결 체크리스트 — Supabase · Auth · Kakao

약속시간 잡기 기능은 **목데이터로 완성**돼 있고, 외부 연결은 전부 seam 뒤에 격리돼 있다. 아래만 채우면 실제 동작한다. 모든 seam에는 `//TODO`가 달려 있다.

## 1. Supabase 프로젝트 + env
- [ ] 클라우드 프로젝트 생성.
- [ ] `.env.local`(gitignore됨)에 채우기:
  - `NEXT_PUBLIC_SUPABASE_URL=...`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY=...`
  - `SUPABASE_SERVICE_ROLE_KEY=...` (**서버 전용**)
- ⚠️ `getRepo()`(`lib/meet/repo.ts`)는 **`SUPABASE_SERVICE_ROLE_KEY`가 있으면** mock→실제로 전환된다 (`NEXT_PUBLIC_SUPABASE_URL`이 아님 — Auth만 켜다가 repo가 깨지지 않도록 일부러 이렇게 함).

## 2. 스키마 적용 + 타입
- [ ] `supabase/migrations/0001_meet_schema.sql` 적용: `supabase db push` (CLI가 요구하면 파일명을 타임스탬프 규칙으로 rename).
- [ ] `supabase gen types typescript --linked > lib/database.types.ts` (현재는 손으로 쓴 임시 타입).
- 스키마는 RLS 켜짐: `rooms` 소유자 스코프 / `participants`·`availabilities`는 소유자 select만, 쓰기는 service_role(서버액션). (스케일 시 RLS 조건을 `(select auth.uid())`로 바꾸면 initplan 최적화.)

## 3. `lib/meet/repo.supabase.ts` 구현 (현재 9개 메서드 전부 stub)
- [ ] `createRoom / getRoomByToken / deleteRoom / addParticipant / getParticipant / listParticipants / setLocation / replaceAvailability / listAvailability` 를 supabase-js + service_role로.
- ⚠️ **`slot_start` 왕복 포맷:** 읽을 때 `"YYYY-MM-DDTHH:MM:SS"`(19자)로 정규화(`String(row.slot_start).slice(0,19)`)한 뒤 `aggregate()`에 넘길 것. `countBySlot`이 정확 문자열 매칭이라, 소수초/`Z`가 붙으면 히트맵이 조용히 빈다.
- [ ] (최적화) `getMyAvailability`용 참여자별 조회 메서드 추가(현재는 방 전체 조회 후 필터). `joinRoom`의 중복 `getRoomByToken` 하나로 합치기.

## 4. Supabase Auth
- [ ] `lib/auth.ts` `getSession()`: 목 제거 → `(await createServerClient()).auth.getUser()`. 템플릿의 `/auth/*` 페이지 재사용.
- ⚠️ 지금 목은 **모든 방문자를 같은 유저로** 취급해 `isOwner`/`deleteRoom`이 항상 통과된다. 실제 Auth가 붙어야 생성자(방장) vs 익명 참여자가 구분된다.

## 5. Kakao Local REST
- [ ] `KAKAO_REST_API_KEY`(서버 env) 설정.
- [ ] `lib/kakao.ts`의 실제 브랜치(`geocodeViaKakao` 주소검색 + `nearestStationViaKakao` 카테고리 `SW8&sort=distance`) 응답 형태를 라이브 API로 검증. 키 있으면 자동으로 실제 경로 사용.
- 실패 시 `getMidStation`이 `{status:"error"}` 반환 → 배너가 "위치를 다시 확인해 주세요" + 다시 시도 표시.

## 6. 배포 (Vercel)
- [ ] Vercel 프로젝트 env에 위 키들 등록 (`SUPABASE_SERVICE_ROLE_KEY`·`KAKAO_REST_API_KEY`는 서버 전용).

---

## 나중 (연결과 무관한 후속 기능)
- 집계 셀 탭 → 가능 참여자 이름 팝오버 (§3.3)
- 주소 아래 "위치 입력 현황 n/m" 라인 (§4.2)
- 삭제 플로우 e2e
- 재입장 시 쿠키 maxAge 슬라이딩 갱신
- 슬롯 30분 옵션 / 결과시간 확정·알림 / 다크모드

설계 정본: `guides/design/meet-scheduler-guidelines.md`. 스펙: `docs/superpowers/specs/2026-07-28-meet-scheduler-design.md`.
