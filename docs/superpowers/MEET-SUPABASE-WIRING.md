# 약속시간 잡기(meet) — Supabase 연결 가이드

코드는 배선 완료. **실제로 동작시키려면** 아래 대시보드 설정 + 키만 넣으면 된다.
(흡연구역과 달리 meet는 서버측 쓰기가 있어 `service_role`이 **필수**다 — 서버 전용,
`import "server-only"` 가드로 브라우저 유출 차단됨.)

## 동작 방식 (요약)

- **단일 스위치**: `getSession()`(생성자 인증)과 `getRepo()`(DB) 둘 다
  `NEXT_PUBLIC_SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` **둘 다 있을 때만** 실
  Supabase로 전환한다 (repo가 URL·키 둘 다 필요하므로).
  - 하나라도 없음 → 인증·저장 **둘 다 mock** (로그인 없이 meet 전 기능 동작, E2E 그대로).
    부분 설정된 배포에서도 크래시 없이 mock 폴백.
  - 둘 다 있음 → **둘 다 실 Supabase** (생성자 매직링크 로그인 + rooms/participants/availabilities 실 저장)
- **생성자만 로그인** (매직링크, 비밀번호 없음). 참가자는 초대링크로 로그인 없이 참여.
- 참가자 쓰기는 서버액션이 `service_role`로 수행(RLS 우회) — 익명 참가자를 허용하기 위함.

## 1. 키 (로컬 + Vercel)

### 로컬 `.env.local` (gitignore됨)
이미 들어있는 것: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `KAKAO_REST_API_KEY`.
meet 활성화하려면 **추가**:
```
SUPABASE_SERVICE_ROLE_KEY=<stories 프로젝트 → Project Settings → API Keys → service_role>
```

### Vercel (Settings → Environment Variables)
- 서버 전용(Sensitive로 저장): `SUPABASE_SERVICE_ROLE_KEY`, `KAKAO_REST_API_KEY` — ✅ 이미 넣음
- **공개(추가 필요)**: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
  (이거 없으면 배포본이 mock으로 폴백)

## 2. Supabase 대시보드 — 매직링크 인증 설정

1. **Authentication → Providers → Email**: `Email` provider 활성화. (매직링크 OTP 사용)
2. **Authentication → URL Configuration**:
   - **Site URL**: 프로덕션 URL (예: `https://outside-helper.vercel.app`)
   - **Redirect URLs**에 아래 추가 (콜백/확인 라우트 허용):
     - `http://localhost:3000/**`
     - `https://<your-vercel-domain>/**`
3. **이메일 템플릿**: 기본 "Magic Link" 템플릿 그대로 OK.
   우리 폼은 `signInWithOtp(emailRedirectTo=/auth/callback)` → 기본 템플릿의
   `{{ .ConfirmationURL }}`가 `/auth/callback?code=...`로 오고, 콜백이 PKCE code를
   세션으로 교환한다(`app/auth/callback/route.ts`). 커스터마이즈 불필요.

## 3. (선택) 타입 생성으로 완전 타입안전

`repo.supabase.ts`는 현재 생성된 `Database` 타입이 없어 permissive 클라이언트로
쓰고, 읽기는 로컬 row 인터페이스로 매핑한다. 완전 타입안전을 원하면:
```
yarn supabase login
yarn supabase link --project-ref xjppoqillkpuqyfimjze
yarn supabase gen types typescript --linked > lib/database.types.ts
```
그 후 `repo.supabase.ts`의 `createClient` / `SupabaseClient`에 `<Database>`를 붙이면 됨.

## 4. 검증 절차 (키 넣은 뒤)

1. `SUPABASE_SERVICE_ROLE_KEY`를 `.env.local`에 넣고 `yarn dev`
2. `/meet/new` 접속 → 로그인 안 돼 있으면 `/auth/login?next=/meet/new`로 이동
3. 이메일 입력 → "로그인 링크 받기" → 메일의 링크 클릭 → `/meet/new`로 복귀(로그인됨)
4. 약속 생성 → 초대링크 획득 (rooms 행 생성 확인)
5. 초대링크를 시크릿창에서 열기 → 닉네임으로 참여(로그인 없이) → 가능시간 선택
6. 생성자 화면에서 집계(히트맵) + 중간 지하철역 확인
7. Supabase에서 확인:
   ```sql
   select count(*) from rooms;
   select count(*) from participants;
   select count(*) from availabilities;
   ```

## 보안 메모

- `service_role`는 DB 전권. **절대 커밋/클라이언트 노출 금지** — `.env.local`(gitignore) +
  Vercel Sensitive에만. `repo.supabase.ts`의 `import "server-only"`가 클라이언트
  import 시 빌드 에러로 막는다.
- rooms/participants/availabilities에는 owner-only RLS 정책이 걸려 있으나, 앱은 이
  테이블들을 **서버액션에서 service_role로만** 접근하므로 RLS는 대시보드/직접쿼리
  보호용 안전망이다. 클라이언트가 publishable 키로 이 테이블을 직접 읽지 않는다.
- 적재/설정 끝나면 노출됐던 키(Kakao REST, 필요시 service_role) **rotate 권장**.
