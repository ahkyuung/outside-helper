# 나갈 준비 타이머 (Get-Ready Timer) — 설계 스펙

날짜: 2026-07-28 · 상태: 승인됨 · 디자인셋: `guides/design/timer-guidelines.md`

## 1. 목표
나갈 준비 단계별 소요시간을 프리셋으로 저장하고, 프리셋을 골라 실행하면 현재 단계를 큰 타이머로 하나씩 진행한다(시작/중단/넘어가기). 로그인 없이 브라우저에 저장. outside-helper 홈에서 진입하는 독립 기능.

## 2. 확정된 결정
- **저장:** localStorage. 단 `PresetStore` 인터페이스 뒤에 두고 localStorage 구현(now) + Supabase 스텁(`//TODO` later). 로그인·백엔드 불필요, 지금 완전 동작.
- **0 도달 동작:** 멈추지 않고 빨강 +초과시간 카운트업 + 알림. 넘어가기로만 다음 단계.
- **타이머 엔진:** 타임스탬프 기반(시작 시각으로부터 경과 계산; 표시만 250ms 갱신). 탭 전환·화면잠금·백그라운드에도 정확. 실행 상태를 localStorage에 저장해 새로고침 복원.
- **버튼:** 고정 3개 — **시작 · 중단 · 넘어가기**. 항상 나란히 보이고 상태에 따라 활성/비활성만 바뀐다(시작=idle/일시정지에서 활성, 중단=실행 중에만 활성, 넘어가기=항상 활성·마지막이면 "완료"). 토글로 합치지 않는다.
- **홈:** 새 카테고리 `timer`(purple `#AF52DE` + lucide `alarm-clock`), 모든 기능 리스트 행 → `/timer`.
- **의존성 추가 없음:** Web Audio(비프)·localStorage·`crypto.randomUUID`는 내장. 순서변경은 위/아래 버튼(드래그 라이브러리 안 씀, 접근성 우선).

## 3. 아키텍처
- **라우트:** `/timer`(프리셋 목록) · `/timer/new` · `/timer/[id]/edit`(편집) · `/timer/[id]/run`(실행).
- **저장 seam:** `lib/timer/store.ts` — `PresetStore` 인터페이스 + `getStore()`. 지금은 `store.local.ts`(localStorage). `store.supabase.ts`는 //TODO 스텁(나중, 인증 필요).
- **순수 로직:** `lib/timer/` — `types.ts`, `duration.ts`(총시간·포맷), `engine.ts`(RunState 계산: remaining/over/advance/pause/resume, `now` 주입). 전부 vitest 단위 테스트.
- **UI:** 실행 화면은 클라이언트 컴포넌트가 250ms 틱으로 `Date.now()` 주입해 `engine` 호출. 모바일 우선 iOS HIG, 지도 없음.

## 4. 데이터 모델
```ts
interface TaskItem { id: string; name: string; durationSec: number }   // 최소 60초
interface Preset   { id: string; name: string; tasks: TaskItem[]; createdAt: string }
interface RunState {
  presetId: string; index: number;
  startedAt: number | null;      // 현재 task 시작 epoch(ms), null=일시정지
  elapsedBeforeSec: number;      // 일시정지 누적
  status: 'idle' | 'running' | 'paused' | 'done';
}
```
- `PresetStore`: `list(): Preset[]`, `get(id)`, `create(name, tasks)`, `update(preset)`, `remove(id)`. localStorage 키 `getready.presets`. id는 `crypto.randomUUID()`.
- `RunState`는 localStorage 키 `getready.run`(단일 실행 세션). 실행 시작/틱/일시정지/넘어가기마다 저장, 완료·닫기 시 삭제.

## 5. 타이머 엔진 (`lib/timer/engine.ts`, 순수)
- `elapsedSec(run, now)` = `elapsedBeforeSec + (startedAt ? (now-startedAt)/1000 : 0)`.
- `remainingSec(task, run, now)` = `task.durationSec - elapsedSec`; `overSec` = `max(0, -remaining)`.
- `start/pause/resume/skip(run, now)` → 새 RunState. skip: index+1, 경과 리셋; 마지막이면 status=done.
- 0 통과 감지(알림 트리거)는 UI가 이전 틱 remaining>0 && 현재 ≤0로 판단(엣지). 엔진은 값만 제공.

## 6. 화면/플로우
`guides/design/timer-guidelines.md` §4를 정본으로. 요약: `/timer` 목록(빈 상태 + 기본 프리셋 시드 버튼) → `/timer/new`·`/edit` 편집(이름 + 단계 이름/분, 추가/삭제/위아래) → `/timer/[id]/run` 실행(StepProgress·TimerDisplay 초과 빨강·NextUp·ControlBar) → DoneSummary(예상/실제/초과).

## 7. 알림 (0 도달)
- 비프: Web Audio 오실레이터(짧게 2회). **AudioContext는 첫 사용자 제스처(시작 탭)에서 언락**(모바일 오토플레이 정책). 실패해도 무음으로 진행.
- 진동: `navigator.vibrate?.([200,100,200])`(지원 시).
- 시각: 화면 빨강 플래시(0.4s) + TimerDisplay red.

## 8. 라이브러리 & 보안
- **신규 의존성 없음.** 설치가 필요해지면 다신호 점검 + `yarn audit` + `npm audit --audit-level=high`(npm이 만든 package-lock.json은 제거).
- 비밀 없음(로컬 저장). Supabase 스텁은 인증 붙는 나중 작업(//TODO).
- 아이콘: lucide-react(기존).

## 9. 구현 단계 (사이클마다 E2E→수정→커밋, 마일스톤마다 code-reviewer→push, private)
- **0** — 공용 인프라를 `feat/meet-scheduler`에서 가져오기(`git checkout feat/meet-scheduler -- components/shell lib/design-tokens.ts tailwind.config.ts app/globals.css vitest.config.ts`; vitest devDep+scripts 추가) + Tailwind에 `timer`(purple) 토큰 추가 + `lib/timer/`(types·duration·engine 순수 + vitest) + `PresetStore` seam(local + supabase 스텁). 단위테스트.
- **1** — `/timer` 프리셋 목록 + 홈 행(→/timer) + PresetStore 연결 + 빈 상태/기본 시드. E2E.
- **2** — 프리셋 편집(new/edit/삭제, 단계 추가/삭제/위아래). E2E.
- **3** — 실행 화면(TimerDisplay 초과·ControlBar·StepProgress·NextUp·알림·새로고침 복원) + DoneSummary. E2E는 Playwright `page.clock`로 시간 결정적 제어.

## 10. 테스트/보안
- 순수 로직(engine·duration) vitest. 실행 플로우는 Playwright(clock 조작으로 카운트다운·초과·완료 검증). 각 사이클 `package-lock.json` 잔존 검사.

## 11. 범위 밖 / 다음
- Supabase 동기화(인증) · 다크모드 · 단계별 알림음 선택 · 프리셋 복제 · 드래그 순서변경 · 오래 방치된 실행 세션 정리.
