# outside-helper

바깥사람들을 위한 앱.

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
