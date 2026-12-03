# Supabase 방명록 연결 안내

## 구현된 기능

- 메인 페이지 우상단의 **방명록 ↗** 버튼에서 별도 방명록 페이지로 이동합니다.
- 이름(최대 40자)과 하고 싶은 말(최대 500자)을 입력하고 **작성하기**를 누르면 Supabase에 저장됩니다.
- 저장이 확인되면 새 포스트잇이 즉시 붙습니다. 다른 방문자의 글도 Supabase Realtime으로 자동 표시됩니다.
- 첫 조회는 최신 48개이며 **이전 방명록 더 보기**로 과거 글도 읽을 수 있습니다.
- 공백 입력, 중복 클릭, 저장 실패, 목록 로딩 실패, 연결 재시도 및 실시간 이벤트 중복을 처리합니다. 저장 실패 시 입력 내용을 유지합니다.
- 메인 페이지의 각 실험 코드는 수정하지 않았습니다. 방명록은 독립적인 HTML 진입점입니다.

브라우저가 Supabase의 Data API와 Realtime에 직접 연결합니다. GitHub Pages는 정적 파일만 제공하며 별도 Node 서버, Edge Function, 로그인 설정은 필요하지 않습니다.

새 Supabase 프로젝트로 옮길 때는 아래 순서로 테이블과 배포 변수를 설정합니다. 현재 프로젝트에서는 방명록 테이블 조회와 실시간 구독 연결을 확인했습니다.

## 1. Supabase에 테이블과 권한 만들기

1. [Supabase Dashboard](https://supabase.com/dashboard)에서 이미 생성한 프로젝트를 선택합니다.
2. 왼쪽 **SQL Editor**를 열고 **New query**를 선택합니다.
3. 저장소의 [`supabase/guestbook.sql`](../supabase/guestbook.sql) 파일 내용을 **처음부터 끝까지 복사**해 붙여 넣습니다.
4. **Run**을 눌러 실행합니다.
5. **Table Editor → public → guestbook_entries**가 생겼는지 확인합니다.

SQL은 `id`, `name`, `message`, `created_at` 컬럼과 정렬용 인덱스를 생성합니다. 생성 시각은 데이터베이스가 정합니다. RLS를 활성화하고 방문자에게 조회·작성 권한만 줍니다. 방문자는 기존 글을 수정하거나 삭제할 수 없습니다. 이 스크립트는 이 방명록용 테이블에만 사용하며, 같은 이름의 테이블을 다른 용도로 이미 쓰고 있다면 먼저 스키마를 확인하세요. 같은 SQL을 다시 실행해도 방명록 데이터는 삭제되지 않습니다.

Realtime publication 등록도 SQL에 포함됩니다. 별도의 Realtime 토글을 켤 필요는 없습니다. 확인하려면 SQL Editor에서 아래 **조회문**을 실행합니다.

```sql
select schemaname, tablename
from pg_publication_tables
where pubname = 'supabase_realtime'
  and schemaname = 'public'
  and tablename = 'guestbook_entries';
```

결과가 한 행이면 등록된 상태입니다. 프로젝트에서 Data API를 별도로 꺼두었거나 노출 스키마를 바꿨다면 **Integrations → Data API** 설정에서 API를 활성화하고 `public` 스키마를 포함하세요. 일반적인 새 프로젝트 기본 설정이면 추가 변경은 필요 없습니다.

## 2. Supabase URL과 공개 키 확인하기

프로젝트의 **Connect** 창 또는 **Settings → API Keys** / **Data API**에서 다음 두 값을 확인합니다. 대시보드 버전에 따라 메뉴 위치가 다를 수 있습니다.

| 필요한 값 | 형태 | 사용할 곳 |
| --- | --- | --- |
| Project URL | `https://실제프로젝트ID.supabase.co` | `VITE_SUPABASE_URL` |
| Publishable key | `sb_publishable_...` | `VITE_SUPABASE_PUBLISHABLE_KEY` |

구형 프로젝트의 `anon` 공개 키도 동일한 `VITE_SUPABASE_PUBLISHABLE_KEY` 변수에 넣을 수 있습니다. `secret` 키(`sb_secret_...`)나 `service_role` 키는 넣지 마세요. 이 앱은 공개 키를 빌드된 JavaScript에 포함합니다. 데이터 접근 권한은 1단계의 RLS와 테이블 권한으로 제한합니다. 공개 키를 GitHub Secret에 보관해도 브라우저에 배포된 값 자체가 숨겨지지는 않습니다.

## 3. GitHub Actions에 값 등록하기 — 실제 배포에 필수

1. GitHub에서 이 사이트의 저장소를 엽니다.
2. **Settings → Secrets and variables → Actions**로 이동합니다.
3. **Variables** 탭을 선택합니다. 이번 구현은 **Secrets가 아닌 Variables**를 읽습니다.
4. **New repository variable**을 눌러 다음 두 변수를 각각 추가합니다.

   - Name: `VITE_SUPABASE_URL` / Value: 2단계의 실제 Project URL
   - Name: `VITE_SUPABASE_PUBLISHABLE_KEY` / Value: 2단계의 실제 Publishable key

5. 값을 넣을 때 따옴표나 설명 문구는 포함하지 않습니다.

기존 [배포 워크플로](../.github/workflows/deploy-pages.yml)가 두 변수를 빌드 단계에 전달하도록 수정되어 있습니다. GitHub Pages의 Source는 기존처럼 **GitHub Actions**를 사용합니다. `.env.local` 파일만 만들어서는 GitHub의 배포 빌드에 값이 전달되지 않습니다.

설정이 없으면 기존 사이트는 계속 빌드되고, 방명록에는 연결 준비 중 안내가 표시되며 작성 버튼이 비활성화됩니다.

## 4. 로컬 빌드용 환경 설정 — 선택

배포만 필요하면 이 단계는 생략할 수 있습니다. 본인 컴퓨터에서 Supabase 설정을 포함한 빌드도 확인하려면 프로젝트 폴더에서 PowerShell로 실행합니다.

```powershell
Copy-Item .env.example .env.local
```

이미 `.env.local`을 만들었다면 복사해서 덮어쓰지 말고 기존 파일에 두 변수를 추가하세요. 편집기에서 `.env.local`의 예시 값을 실제 URL과 공개 키로 바꿉니다.

```dotenv
VITE_SUPABASE_URL=https://실제프로젝트ID.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_실제공개키
```

`.env.local`은 Git에서 제외됩니다. 검증 명령은 다음과 같으며 개발·미리보기 서버를 실행하지 않습니다.

```powershell
node --test tests/guestbook.test.mjs tests/experiment-switcher.test.mjs tests/optimization.test.mjs
npm.cmd run build:pages
```

## 5. 변경 사항 배포하기

1~3단계 설정을 끝낸 뒤 이번 변경 사항을 커밋하고 `main`으로 푸시합니다. 기존에 다른 예제를 작업 중이었다면 방명록 파일만 선택해서 커밋하세요.

```powershell
git add .env.example .gitignore .github/workflows/deploy-pages.yml package.json package-lock.json vite.config.mjs guestbook.html src/main.ts src/navigation.css src/guestbook.ts src/guestbook.css src/guestbook-client.ts src/guestbook-model.ts supabase/guestbook.sql tests/guestbook.test.mjs scripts/verify-pages.mjs docs/GUESTBOOK.md
git diff --cached --stat
git commit -m "Add Supabase realtime guestbook"
git push origin main
```

GitHub **Actions → Deploy to GitHub Pages**에서 빌드와 배포 성공을 확인합니다. 코드는 이미 푸시했는데 Variables만 나중에 넣었다면 **Run workflow → main → Run workflow**로 다시 배포합니다. Vite 환경 변수는 **빌드 시점**에 반영되므로 URL/키를 바꿀 때마다 재배포해야 합니다.

현재 저장소에 기록된 배포 주소 기준:

- 메인: <https://jpvoice0401.github.io/intart/>
- 방명록: <https://jpvoice0401.github.io/intart/guestbook.html>

`guestbook.html`은 실제 빌드 파일이므로 방명록 주소를 직접 열거나 새로고침할 수 있습니다. 저장소 경로가 달라져도 Actions가 전달하는 Pages 기본 경로를 사용합니다.

## 6. 실제 연결 확인하기

1. 배포된 메인 우상단 **방명록 ↗** 버튼을 누릅니다.
2. **실시간 연결 중** 표시와 방명록 작성란이 보이는지 확인합니다.
3. 이름과 글을 적고 **작성하기**를 누릅니다. 포스트잇이 붙고 내용 입력란이 비워져야 합니다.
4. 페이지를 새로고침합니다. 방금 작성한 포스트잇이 그대로 남아 있어야 합니다.
5. Supabase **Table Editor → guestbook_entries**에서도 같은 행을 확인합니다.
6. 방명록을 두 개의 탭 또는 서로 다른 기기에서 열어 둡니다. 한쪽에서 작성하면 다른 쪽에도 새로고침 없이 포스트잇이 나타나는지 확인합니다.
7. 모바일에서도 작성란·포스트잇·스크롤이 동작하는지 확인합니다.

실제 글을 남길 때는 3~6단계로 저장과 다른 방문자 화면에서의 표시를 함께 확인할 수 있습니다.

## 7. 문제가 생기면

| 증상 | 확인할 내용 |
| --- | --- |
| 연결 준비 중, 작성 버튼 비활성화 | GitHub Actions **Variables** 이름과 실제 값 확인 → 재배포. 예시 `REPLACE_ME` 값은 사용할 수 없습니다. |
| 목록 조회 또는 작성 실패 | SQL 전체 실행 여부, 올바른 프로젝트 URL/공개 키 조합, 프로젝트 일시 중지 여부, Data API 활성화 여부 확인. 브라우저 개발자 도구 Network에서 Supabase 요청 상태 확인. |
| `401` 또는 잘못된 API 키 | Project URL과 공개 키가 같은 프로젝트의 값인지 확인하고 재배포. |
| `403` / `42501` | 테이블 권한과 RLS 정책 확인. SQL 파일을 다시 실행. RLS를 끄지 않습니다. |
| 테이블을 찾을 수 없음 / `PGRST205` | `public.guestbook_entries` 생성 여부와 Data API의 `public` 스키마 노출 확인. |
| 저장은 되지만 다른 탭에 바로 안 뜸 | 1단계 publication 조회 결과와 실시간 연결 표시 확인. 네트워크가 WebSocket을 차단하는지도 확인. 연결 실패 중에는 30초마다 조회하고, 탭으로 돌아오거나 새로고침을 누르면 재조회합니다. |
| URL/키를 수정했는데 그대로임 | 워크플로 재실행 완료 후 브라우저 강력 새로고침. |
| 방명록 주소가 404 | 변경된 Vite 설정으로 재빌드·배포했는지 확인. `/guestbook` 대신 `/intart/guestbook.html` 주소 사용. |

공개 방명록이므로 누구나 읽고 작성할 수 있습니다. 현재 로그인·CAPTCHA·서버 측 요청 횟수 제한은 포함하지 않았습니다. 글 관리는 Supabase Table Editor에서 프로젝트 관리자가 처리합니다. 관리자가 삭제한 글은 방문자가 페이지를 새로고침하면 반영됩니다.

공식 문서: [Supabase API 키](https://supabase.com/docs/guides/getting-started/api-keys), [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security), [Realtime Postgres Changes](https://supabase.com/docs/guides/realtime/postgres-changes), [Vite 다중 페이지 빌드](https://vite.dev/guide/build#multi-page-app).
