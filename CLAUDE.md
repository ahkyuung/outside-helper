# Project Guidelines

## Core principles
- **가독성 우선** — 의도를 드러내는 이름, 작고 단일책임 단위, early return, 주변 코드 컨벤션 준수. clever함보다 명확함.
- **Rule of Three** — 공통 컴포넌트/유틸은 3곳 이상 쓰이거나 명백한 범용 유틸일 때만 추출. 그 전엔 인라인. 조기 추상화는 중복보다 나쁨.
- **Next.js App Router** — 캐싱(revalidate/revalidateTag), Suspense/스트리밍, 에러바운더리(error.tsx/not-found.tsx), Server Actions를 설계 단계부터 활용.
- **Supabase 보안** — 사용자 데이터 테이블은 RLS 필수, `auth.uid()` 기준 정책. service_role 키는 서버 전용.

## Architecture
- Single Responsibility Principle — 함수/모듈은 한 가지만.
- Functional style over procedural — 순수 함수 선호, 사이드이펙트·뮤테이션 최소화.

## Naming
- 상수: `UPPER_SNAKE_CASE`
- 그 외(변수/함수/파라미터): `camelCase`

## JS/TS
- Arrow functions only (no `function` keyword)
- `async/await` only (no `.then()` chains)
- 모던 문법 (구조분해, optional chaining, nullish coalescing 등)

## Tooling
- 패키지 매니저: **yarn**
- 린트/포맷: **Biome** (`yarn lint`, `yarn format`) — ESLint/Prettier 사용 안 함
- E2E: **Playwright** (`yarn e2e`) — 구현 사이클마다 실행
- DB: **Supabase** — 스키마 변경은 `supabase/migrations/`, 타입은 `yarn supabase gen types`

## Review
- 버그·보안 이슈 확인. 간결하게 — 실제 위반만 보고.
