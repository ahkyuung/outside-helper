# 나갈 준비 타이머 (Get-Ready Timer) — 디자인 가이드라인 v1

`design-guidelines.md`의 확장 문서. **토큰·타이포·레이아웃·버튼·아이콘·카피 톤은 본 가이드라인을 그대로 상속**하고, 여기서는 타이머 기능에만 필요한 추가 규칙과 화면만 정의한다. 지도가 없는 리스트/전체화면 기능이며, 같은 셸(블러 내비 + 그룹 리스트)을 쓴다(§9.3). 새 내비게이션 패턴을 만들지 않는다.

## 0. 제품 한 줄

나갈 준비 각 단계(샤워·화장·옷…)에 시간을 정해 프리셋으로 저장하고, 프리셋을 골라 실행하면 **현재 단계를 큰 타이머로 하나씩** 진행하는 앱. 로그인 없음, 브라우저에 저장.

핵심 원칙 3개:
1. **지금 할 일 하나만.** 실행 화면은 현재 task를 화면 중앙에 크게. 나머지는 작게.
2. **늦으면 빨강.** 0을 지나면 멈추지 않고 빨간 +초과시간을 세서 "얼마 늦었는지"를 즉시 보여준다.
3. **버튼 셋이 전부.** 시작 · 중단 · 넘어가기.

## 1. 카테고리 배정 (본 §9 확장 3곳)

| 항목 | 값 |
|---|---|
| `Category` | `timer` |
| 카테고리 컬러 | **`#AF52DE` (iOS purple)** — 흡연 blue·화장실 teal·약속 indigo와 구분. 29×29 아이콘 칩에만 |
| Lucide 아이콘 | `alarm-clock` |
| 지도 | 없음 |

파생(실행 화면 전용):
| 토큰 | 값 | 용도 |
|---|---|---|
| `timer/tint` | `#AF52DE` | 진행바, 강조 |
| `timer/track` | `fill/tertiary` | 진행바 트랙 |
| 초과 상태 | `red` `#FF3B30` (본 §1) | 0 지난 뒤 카운트업 숫자·링 |

## 2. 홈 통합 (본 §5.3)
- **모든 기능** 그룹 리스트에 행 1개 추가: 아이콘 칩(purple, `alarm-clock`) + "나갈 준비 타이머" + 셰브런 → `/timer`.
- 추천 카드는 만들지 않는다(위치 기반 아님). 리스트 행으로만 진입.

## 3. 추가 컴포넌트 스펙 (본 §1·§3 상속)

### 3.1 프리셋 카드 (`PresetCard`)
흰 카드 radius 16. 이름(Card Title 20/600) + 우측 총 시간(강조 숫자 축약: `1시간 5분`, 17/600/`timer/tint`). 아래 task 요약(Footnote/sec: "샤워 · 화장 · 옷입기 …" 최대 3개 + "외 n"). 탭 → 실행. 우측 상단 `…` → 편집/삭제 시트.

### 3.2 task 편집 행 (`TaskEditRow`)
프리셋 편집 화면. 좌측 드래그 핸들(`grip-vertical`, 순서변경은 위/아래 버튼으로 대체 가능—접근성 우선) + task 이름 텍스트필드 + 우측 분 입력(number, "분" suffix) + 삭제(`x`). 하단 "+ 단계 추가" 틴티드 버튼.

### 3.3 타이머 디스플레이 (`TimerDisplay`) — 핵심
- 현재 task 이름 Sheet Title(26/700) 중앙.
- 남은 시간 **`MM:SS` 초대형**(약 72px/700/-0.03em, tabular-nums). 정상은 `label/primary`, **0 지나면 `red` + 앞에 `+`**(예: `+01:12`).
- 그 아래 원형 링 or 가로 진행바(`timer/tint`, 초과 시 `red`)로 현재 task 잔여 비율.
- 색만으로 전달 금지(본 §8): 초과 시 숫자 앞 `+`와 "초과" 라벨(Caption/red) 병기.

### 3.4 단계 진행 (`StepProgress`) + 다음 미리보기 (`NextUp`)
- 상단: `n / 총 m` (Subhead) + 얇은 세그먼트 바(완료=`timer/tint`, 현재=반투명, 대기=`separator`).
- 하단: "다음 · {task 이름} {분}" (Footnote/sec). 마지막 task면 "마지막 단계".

### 3.5 컨트롤 바 (`ControlBar`) — 고정 버튼 3개
하단 고정, 홈 인디케이터 위 32px. 항상 **3개**가 나란히 보이고, 상태에 따라 활성/비활성만 바뀐다(라벨은 고정 — 버튼이 사라지거나 뒤바뀌지 않음).
- **시작** (`play`, Primary) — idle/일시정지에서 활성(시작/재개). 실행 중엔 비활성.
- **중단** (`pause`, Tinted) — 실행 중에만 활성(일시정지). idle/일시정지에선 비활성.
- **넘어가기** (`skip-forward`, Tinted) — 항상 활성(현재 단계 건너뛰고 다음). 마지막 단계면 라벨 "완료".

각 버튼 최소 히트영역 44×44, 3등분 가로 배치. 비활성은 `label/tertiary` + opacity, 본 §4.7 프레스 규칙 준수.

### 3.6 완료 화면 (`DoneSummary`)
30px green 원 + `check` → "준비 완료" → 총 소요(예상 대비): "예상 65분 · 실제 72분 (+7분)" (+초과는 red). 틴티드 "처음으로".

## 4. 화면 스펙 (모두 블러 내비 셸)

### 4.1 프리셋 목록 (`/timer`)
블러 내비(뒤로 "홈" + 타이틀 "나갈 준비"). `PresetCard` 리스트 + 하단 고정 Primary "새 프리셋". 빈 상태(본 §7): "아직 프리셋이 없습니다. 나갈 준비 단계를 추가해 보세요." + 기본 프리셋 예시("샤워 20분 · 화장 30분 · 옷입기 15분")를 한 번에 만드는 틴티드 버튼(선택).

### 4.2 프리셋 편집 (`/timer/new`, `/timer/[id]/edit`)
내비: 취소 / "프리셋" / 우측 "저장"(변경 있을 때 활성). 이름 필드 + `TaskEditRow` 리스트 + "+ 단계 추가". 각 단계 최소 1분. 이름 비면 저장 비활성.

### 4.3 실행 (`/timer/[id]/run`)
전체화면(블러 내비 없이 상단 좌측 원형 "닫기" `x` + 중앙 프리셋 이름 소형). 세로 중앙 정렬: `StepProgress`(상) → `TimerDisplay`(중앙) → `NextUp` → `ControlBar`(하). 새로고침 복원: 실행 상태를 localStorage에 저장(§ 스펙). 마지막 task에서 "완료" → `DoneSummary`.

## 5. 타이머 동작
- **시작** = 시작/재개, **중단** = 일시정지, **넘어가기** = 다음 task.
- 타임스탬프 기반: 표시만 250ms 갱신, 시간 계산은 시작 시각으로부터. 탭 전환·화면잠금에도 정확.
- **0 도달**: 알림(짧은 비프 + 화면 빨강 플래시 + 모바일 진동) 후 멈추지 않고 빨간 +초과 카운트업. 넘어가기로만 다음.
- 완료: 모든 task 끝 → `DoneSummary`(예상/실제/초과).

## 6. 카피 톤 (본 §7 상속)
- 좋은 예: "새 프리셋" / "단계 추가" / "넘어가기" / "준비 완료" / "예상 65분 · 실제 72분"
- 피할 것: 느낌표·이모지·"OO님". 숫자 단위 붙여쓰기: `20분`, `+7분`, `2/3`.

## 7. 데이터 모델 (구현 스펙과 일치)
```ts
interface TaskItem { id: string; name: string; durationSec: number }
interface Preset   { id: string; name: string; tasks: TaskItem[]; createdAt: string }
// 실행 세션(새로고침 복원용, localStorage)
interface RunState {
  presetId: string; index: number;         // 현재 task
  startedAt: number | null;                 // 현재 task 시작 epoch(ms); null=일시정지
  elapsedBeforeSec: number;                 // 일시정지 누적 경과
  status: 'idle' | 'running' | 'paused' | 'done';
}
```
파생: `remainingSec = durationSec - elapsed`, `overSec = max(0, -remainingSec)`, `totalPlanSec`, `totalActualSec`.

## 8. 미해결 / 다음
- 다크 모드 토큰 · 단계별 알림음 선택 · 프리셋 복제 · Supabase 동기화(저장 seam 뒤) · 백그라운드 종료 후 오래 지난 세션 처리
