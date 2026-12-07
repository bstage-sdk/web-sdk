# 빠른 시작

b.stage 서드파티 템플릿을 개발하고 게시하는 전체 흐름을 안내합니다. 프로젝트 생성부터 로컬 개발, API 호출, 게시까지 이 문서 하나로 시작할 수 있습니다.

## 사전 준비

- **Node.js** v20 이상
- **npm** 또는 **pnpm**
- **BstageClient 인증 정보** (선택) — API 호출에 필요한 `appId`, `appKey`(b.stage kit 콘솔의 APP KEY)를 콘솔에서 발급받아 두면 프로젝트 생성 시 자동으로 설정됩니다.

---

## 개요

b.stage 서드파티 템플릿은 **Web Component** 기반으로 동작합니다. SDK가 개발자의 컴포넌트를 Custom Element로 변환하여 b.stage 플랫폼 내에서 독립적으로 실행합니다.

**핵심 특징:**

- **Shadow DOM 격리**: 템플릿의 스타일이 플랫폼과 충돌하지 않습니다
- **IIFE 번들**: 별도의 모듈 로더 없이 `<script>` 태그로 로드됩니다
- **이벤트 기반 통신**: 플랫폼과 CustomEvent를 통해 통신합니다
- **프레임워크 바인딩**: 현재 React 바인딩만 제공합니다(Core는 특정 프레임워크에 의존하지 않도록 설계되어 있습니다)

설계 원리와 내부 동작은 [SDK_ARCHITECTURE.md](./SDK_ARCHITECTURE.md)를 참고하세요.

### 두 가지 커스텀 방식

| 방식     | 무엇을 쓰나                                                                        |
| -------- | ---------------------------------------------------------------------------------- |
| `sdk`    | React 컴포넌트를 Web Component로 빌드해 페이지·위젯 자리에 올립니다 (이 문서 전체) |
| `liquid` | 플랫폼이 서버에서 데이터를 넣어 렌더하는 템플릿을 페이지 자리에만 올립니다         |

이 문서는 `sdk` 방식을 기준으로 설명합니다. liquid 방식은 [LIQUID.md](./LIQUID.md)에 따로 정리되어 있습니다.

---

## AI와 함께 시작하기

이 문서를 직접 따라가는 대신 코딩 에이전트에게 맡길 수 있습니다. SDK가 에이전트용 자산을 함께 제공하기 때문입니다 — 프로젝트 규칙과 SDK 사용 규약을 담은 `AGENTS.md`, 작업별 절차서인 `.claude/skills/*/SKILL.md`(온보딩·템플릿 작성·마이그레이션·게시와 업데이트), 그리고 커밋 전에 시크릿을 걸러 내는 pre-commit 가드입니다. `bstage init`이 새 프로젝트에 이미 깔아 두고, 기존 프로젝트는 `npx @bstage-sdk/cli@latest ai install`로 설치합니다. SDK를 올린 뒤에는 `bstage ai update`로 최신화하고, 상태만 보려면 `bstage ai doctor`를 씁니다.

프로젝트가 아직 없다면 에이전트에게 "이 프로젝트를 처음 만드는데, 콘솔에 올리는 것까지 도와줘"라고 하면 온보딩 스킬이 생성부터 첫 게시까지 단계별로 안내합니다. 이미 프로젝트가 있다면 "이 슬롯에 들어갈 위젯을 만들어 줘"처럼 목적만 말해도 됩니다 — 에이전트가 `AGENTS.md`와 설치된 문서를 읽고 규약에 맞춰 작성합니다. 무엇이 설치되고 어떻게 갱신되는지는 [AI_TOOLKIT.md](./AI_TOOLKIT.md)를 참고하세요.

---

## 1. 프로젝트 생성

```bash
npx @bstage-sdk/cli@latest init
```

인터랙티브 프롬프트가 시작됩니다.

| 질문          | 예시        | 설명                                                                                              |
| ------------- | ----------- | ------------------------------------------------------------------------------------------------- |
| 스테이지 ID   | `bmf`       | 레포명 `{space}-custom-templates-{phase}`, BstageClient의 tenantId로 사용                         |
| Phase         | `dev`       | `dev` / `qa` / `real` / `sandbox` — 레포가 환경별로 분리됨. `.env`의 `VITE_BSTAGE_PHASE`로도 주입 |
| 템플릿 이름   | `bmf-hello` | `src/pages/{name}/template.tsx` 생성. Custom Element 태그로 쓰이므로 **하이픈 필수**              |
| 패키지 매니저 | `npm`       | npm 또는 pnpm                                                                                     |

API 키는 나중에 설정해도 됩니다. "API 키가 있으신가요?" 질문에 `No`를 선택하면 자리표시자(`YOUR_APP_ID` 등)로 `src/shared/client.ts`가 생성됩니다.

완료되면 SDK 최신 버전 조회 → 파일 생성 → git 초기화 → 의존성 설치가 자동으로 실행됩니다. `vite.config.ts`, `tsconfig.json`, `eslint.config.js`, 에이전트용 `AGENTS.md` / `CLAUDE.md` 등 모든 보일러플레이트가 자동 생성됩니다. init은 `.github/workflows/` 파일을 만들지 않습니다 — 빌드는 콘솔이 맡습니다([9. 게시와 업데이트](#9-게시와-업데이트)). 상세 내용은 [INIT.md](./INIT.md)를 참고하세요.

> 프롬프트 없이 실행하려면 `--yes` 플래그를 사용하세요.
>
> ```bash
> npx @bstage-sdk/cli@latest init --yes --space bmf --phase dev
> ```

React 대신 liquid 템플릿으로 만들려면 `--kind liquid`를 붙입니다(대화형에서는 "어떤 방식으로 만들까요?" 질문). 생성되는 구조와 규약, 로컬 미리보기·검증·게시는 [LIQUID.md](./LIQUID.md)를 참고하세요.

---

## 2. 로컬 개발 서버 실행

```bash
cd bmf-custom-templates-dev
npm run dev
```

브라우저에서 `http://localhost:5173`을 열면 템플릿 목록이 나타납니다. `bmf-hello`를 클릭하면 첫 번째 템플릿이 렌더링됩니다.

파일시스템 기반 라우팅으로 템플릿을 자동 감지합니다:

- `http://localhost:5173` → 템플릿 목록 (picker UI)
- `http://localhost:5173/pages/bmf-hello` → `src/pages/bmf-hello/template.tsx`

새 템플릿 폴더를 추가하면 설정 변경 없이 자동으로 인식됩니다.

---

## 3. 프로젝트 구조

```
{space}-custom-templates-{phase}/
├── .env                                # VITE_BSTAGE_PHASE (환경 설정)
├── .gitignore
├── AGENTS.md                           # Codex 등 에이전트 가이드
├── CLAUDE.md                           # Claude Code 가이드
├── README.md
├── eslint.config.js
├── index.html
├── package.json
├── tsconfig.json
├── tsconfig.app.json
├── tsconfig.node.json
├── vite.config.ts
└── src/
    ├── main.tsx                        # App 마운트만 (자동 생성, 수정 불필요)
    ├── App.tsx                         # 개발용 목록·라우팅 (자동 생성, 수정 불필요)
    ├── index.css
    ├── vite-env.d.ts
    ├── shared/
    │   └── client.ts                   # BstageClient 인스턴스
    ├── pages/                          # 페이지 — 폴더 구조가 곧 페이지 경로
    │   ├── {space}-hello/
    │   │   └── template.tsx
    │   └── settings/custom/
    │       └── template.tsx
    └── slots/                          # 위젯 — 자리는 slot 옵션이 정함
        └── curation-banner/
            └── template.tsx
```

> `.github/workflows/`는 생성되지 않습니다. 빌드는 콘솔이 맡습니다([9. 게시와 업데이트](#9-게시와-업데이트)).

- 파일명은 반드시 `template.tsx`여야 합니다. 빌드 CLI와 로컬 라우팅이 이 패턴으로 템플릿을 자동 탐색합니다.
- **페이지**는 `src/pages/{경로}/template.tsx` — 폴더 구조가 곧 페이지 경로가 됩니다.
- **위젯**은 `src/slots/{아무 이름}/template.tsx`입니다. 어느 자리에 붙을지는 `createTemplate`의 `slot` 옵션이 정합니다.

---

## 4. 템플릿 작성

### createTemplate

각 템플릿은 React 컴포넌트를 작성한 후 `createTemplate()`을 호출하여 Web Component로 등록합니다.

```tsx
// src/pages/hello/template.tsx
import { createTemplate } from '@bstage-sdk/react'

export default function BmfHelloTemplate() {
  return (
    <div style={{ padding: 24, fontFamily: 'system-ui, sans-serif' }}>
      <h1>Hello, b.stage!</h1>
    </div>
  )
}

createTemplate(BmfHelloTemplate, {
  name: 'bmf-hello',
})
```

파일을 저장하면 HMR로 브라우저에 즉시 반영됩니다.

**`createTemplate` 옵션:**

| 옵션     | 타입       | 필수 | 설명                                                                                                           |
| -------- | ---------- | ---- | -------------------------------------------------------------------------------------------------------------- |
| `name`   | `string`   | O    | Custom Element 태그명. **소문자 시작 + 하이픈 1개 이상 + 소문자/숫자/하이픈**만 허용. 템플릿마다 달라야 합니다 |
| `slot`   | `SlotIdV2` |      | **위젯 전용.** 이 위젯이 들어갈 자리. `src/slots/` 아래는 필수, `src/pages/` 아래에는 쓸 수 없습니다           |
| `type`   | `string`   |      | 콘솔에서 사용하는 템플릿 타입 식별자                                                                           |
| `shadow` | `boolean`  |      | Shadow DOM 사용 여부 (기본값: `true`)                                                                          |

> 템플릿이 들어갈 자리는 소스 위치로 정해집니다(페이지는 `src/pages/` 폴더 구조, 위젯은 `slot` 옵션). 상단·하단 바(topBar/bottomBar) 같은 페이지 레이아웃은 콘솔에서 설정하므로, 템플릿 코드에서 선언하지 않습니다. 자세한 내용은 [BUILD_SYSTEM.md](./BUILD_SYSTEM.md)·[SLOT_CATALOG_V2.md](./SLOT_CATALOG_V2.md)를 참고하세요.

> - 컴포넌트는 반드시 `export default`로 내보내야 합니다
> - `createTemplate()`은 반드시 모듈 최상위 레벨에서 호출해야 합니다. 함수 내부에서 호출하면 빌드 시 메타데이터를 추출할 수 없습니다.
> - `name`에는 Custom Element 규격에 따라 하이픈이 반드시 들어가야 하며, 없으면 런타임 에러가 발생합니다. 관례적으로 `{space}-{suffix}` 형태를 권장합니다.

호출 시 `<name>` 그대로가 Custom Element 태그로 등록됩니다. 예를 들어 위 코드는 `<bmf-hello>` 요소를 등록합니다.

### 새 템플릿 추가

폴더를 만들고 `template.tsx`를 작성하면 자동으로 인식됩니다. **폴더 이름의 역할이 페이지와 위젯에서 다릅니다.**

페이지는 폴더 구조가 그대로 페이지 경로가 됩니다. 예를 들어 `/profile` 경로에 게시할 페이지는 다음과 같이 만듭니다.

```bash
mkdir -p src/pages/profile
```

```tsx
// src/pages/profile/template.tsx
import { createTemplate } from '@bstage-sdk/react'

export default function BmfProfileTemplate() {
  return <div>Profile</div>
}

createTemplate(BmfProfileTemplate, {
  name: 'bmf-profile',
})
```

위젯 폴더에는 위젯 이름을 붙이면 됩니다. 위젯이 들어갈 자리는 폴더 이름이 아니라 `slot` 옵션으로만 정해집니다.

```bash
mkdir -p src/slots/curation-banner
```

```tsx
// src/slots/curation-banner/template.tsx
import { createTemplate } from '@bstage-sdk/react'

export default function CurationBanner() {
  return <div>Banner</div>
}

createTemplate(CurationBanner, {
  name: 'bmf-curation-banner',
  slot: 'user.contents-home.curation:after',
})
```

`slot`에 넣을 수 있는 값은 편집기 자동완성으로 볼 수 있고 전체 목록은 [SLOT_CATALOG_V2.md](./SLOT_CATALOG_V2.md)에 있습니다. 값에 오타가 있으면 `bstage build`가 사용할 수 있는 후보를 보여 주고 빌드를 중단합니다.

> 동적 경로(`src/pages/artist/[id]/`)는 아직 지원하지 않습니다.

---

## 5. 스타일링

템플릿은 Shadow DOM 내부에서 렌더링되므로 **바깥 CSS가 적용되지 않습니다.** CSS를 Shadow DOM 안으로 넣는 방법은 두 가지입니다. 둘 다 CSS를 **문자열로** 가져와야 하므로 `?inline` 쿼리를 씁니다.

**방법 1 — `createTemplate`의 `styles` 옵션** (템플릿 전체 스타일에 권장)

```tsx
import css from '../../styles/home.css?inline'

function HomeTemplate() {
  return <div className="container">...</div>
}

createTemplate(HomeTemplate, { name: 'my-space-home', styles: css })
```

**방법 2 — 컴포넌트 안 `<style>`** (조건부·컴포넌트 단위로 넣을 때)

```tsx
import cssText from '../../styles/home.css?inline'

function HomeTemplate() {
  return (
    <>
      <style>{cssText}</style>
      <div className="container">...</div>
    </>
  )
}
```

> **`import './home.css'`(문자열이 아닌 부수효과 import)는 빌드 결과물에서 사라집니다.**
>
> 빌드가 CSS를 별도 `.css` 에셋으로 내는데 빌드 결과물에는 `template.js`만 실리기 때문입니다. **로컬 `npm run dev` 화면에서는 적용되므로** 눈치채기 어렵고 게시한 뒤에야 "스타일이 통째로 빠졌다"로 드러납니다. CSS 파일로 관리하고 싶다면 반드시 `?inline`을 붙여 위 두 방법 중 하나로 넘기세요.
>
> 반대로 **`styles` 옵션은 로컬 개발 화면에서 안 보입니다** — 개발 화면은 템플릿을 Shadow DOM 없이 그냥 렌더하기 때문입니다. 최종 모습은 `npx bstage build`의 빌드 결과물로 확인하세요.

**주의사항:**

- 글로벌 CSS (`body`, `*` 등)는 Shadow DOM 외부에 영향을 주지 않습니다
- 외부 CDN 폰트나 스타일시트는 Shadow DOM 내부에서 직접 로드해야 합니다

---

## 6. API 호출

### 6.1 BstageClient 설정

`src/shared/client.ts`에서 BstageClient 인스턴스를 설정합니다. `bstage init` 시 API 키를 입력했다면 자동으로 채워져 있습니다.

```ts
// src/shared/client.ts
import { BstageClient } from '@bstage-sdk/core'

export const client = new BstageClient({
  appId: 'bsa_xxxxx',
  appKey: 'bsp_xxxxx',
  tenantId: 'myspace',
})
```

- `appKey`는 콘솔 화면의 **APP KEY**, 게이트웨이 헤더 `X-BSTAGE-APP-KEY`와 같은 값입니다. `VITE_` 환경변수로 번들에 평문으로 실려 브라우저에서 보이는 값이라 **비밀값이 아닙니다** — 접근 범위는 게이트웨이가 앱 단위로 제어합니다. 옛 이름 `appSecret`(`.env`의 `VITE_BSTAGE_APP_SECRET`)은 별칭으로 당분간 동작합니다([마이그레이션 가이드](./MIGRATION.md) 참고).

- 게이트웨이 base URL은 클라이언트가 임베드된 **페이지의 origin**(`location.origin + /gw`)으로 자동 결정됩니다. `{space}.sandstage.in`에 게시되면 그 환경의 게이트웨이로 가므로 환경별로 다시 빌드·설정할 필요가 없습니다.
- 로컬 개발에서는 **dev 서버**가 `.env`의 `VITE_BSTAGE_PHASE`(→ `vite.config.ts`의 `bstageDevPlugin`)를 보고 해당 phase 게이트웨이로 프록시합니다. 이 phase는 **dev 서버 설정**이지 `BstageClient`의 옵션이 아닙니다.
- 특정 게이트웨이를 직접 지정하려면 `baseUrl` 옵션을 사용합니다(예: 플랫폼 임베드가 아닌 standalone 앱).

`BstageClient`는 위 인증 헤더와 함께 모든 요청에 `x-bmf-sdk-version` 헤더(템플릿을 빌드할 때 설치돼 있던 core 버전)를 자동으로 붙입니다. 별도 설정은 없고, 게이트웨이 쪽에서 어느 SDK 버전이 쓰이는지 볼 때 사용됩니다.

### 6.2 로그인

인증이 필요한 API를 호출하려면 먼저 로그인합니다.

1. `http://localhost:5173/__bstage__/login`에 접속
2. b.stage 계정으로 로그인

로그인 후 쿠키 기반 인증이 자동으로 처리됩니다.

### 6.3 요청 예시

**호출할 경로와 응답 모양은 게이트웨이 API Reference Doc을 보고 정합니다.** SDK는 경로 목록을 들고 있지 않으므로 자동완성이 뜨지 않고 응답 타입도 제네릭으로 직접 지정합니다. 생략하면 `unknown`이라 필드를 읽을 때 타입 오류가 납니다.

```ts
import { client } from '../shared/client'

// 응답에서 쓸 필드만 선언해두면 충분합니다
interface BoardList {
  boards: Array<{ id: string; name: string }>
}

// GET 요청
const res = await client.get<BoardList>('/content/v1/boards')
res.data.boards.forEach((b) => console.log(b.name))

// Path parameter — 경로의 {boardId} 자리에 값이 들어갑니다
const posts = await client.get<PostList>('/content/v1/boards/{boardId}/posts', {
  path: { boardId: 'board-1' },
  params: { pageSize: 20 },
})

// POST 요청
const created = await client.post<Post>('/content/v1/boards/{boardId}/posts', {
  path: { boardId: 'board-1' },
  body: { title: 'Hello', content: '...' },
})
```

**사용 가능한 HTTP 메서드:**

```ts
client.get<T>(url, { path, params, headers, timeout })
client.post<T>(url, { path, body, headers, timeout })
client.put<T>(url, { path, body, headers, timeout })
client.patch<T>(url, { path, body, headers, timeout })
client.delete<T>(url, { path, headers, timeout })
```

모든 메서드는 `Promise<HttpResponse<T>>`를 반환합니다.

```ts
interface HttpResponse<T = unknown> {
  status: number
  headers: Headers
  data: T
}
```

### 6.4 컴포넌트 안에서 호출

컴포넌트에서는 `shared/client.ts`의 인스턴스를 import해서 그대로 사용합니다. `BstageClient`는 인증 fetch(`__bstage_fetch__`)와 게이트웨이 base URL을 스스로 해석하므로 `createTemplate`에 배선하거나 hook으로 꺼낼 필요가 없습니다.

```tsx
import { createTemplate } from '@bstage-sdk/react'
import { client } from '../../shared/client'

export default function HelloTemplate() {
  const handleClick = async () => {
    const menu = await client.get('/home/v1/menu')
    console.log(menu)
  }

  return <button onClick={handleClick}>API 호출</button>
}

createTemplate(HelloTemplate, {
  name: 'bmf-hello',
})
```

### 6.5 에러 처리

```ts
import { HttpError, HttpTimeoutError } from '@bstage-sdk/core'

try {
  const res = await client.get('/content/v1/boards')
} catch (e) {
  if (e instanceof HttpTimeoutError) {
    // 타임아웃 — e.timeout, e.url
  } else if (e instanceof HttpError) {
    // HTTP 에러 — e.status, e.data
  }
}
```

`HttpError.message`는 `HTTP 404`처럼 상태 코드만 담습니다. 원인을 분기할 정보는 `e.status`·`e.data`에 있습니다. **`e.data`를 화면에 그대로 띄우지 마세요.** 서버 응답 원문이라 내부 정보가 섞일 수 있습니다. 사용자에게 보여줄 문구는 `e.status`로 갈라 직접 정하세요.

### 6.6 파일 업로드 — presigned URL

이미지·동영상 업로드는 **4단계**입니다. 중간 단계를 건너뛰면 업로드는 성공한 것처럼 보이는데 나중에 404가 나므로 순서를 지켜야 합니다.

| 단계         | 호출                                               | 받는 것                                           |
| ------------ | -------------------------------------------------- | ------------------------------------------------- |
| 1. 발급      | `GET /space/v1/presigned-url`                      | `uploadId` · 업로드용 S3 `url` · **`cdnUrl`**     |
| 2. 업로드    | 1번의 `url`로 **직접 `PUT`**                       | —                                                 |
| 3. 완료      | `POST /space/v1/presigned-url/{uploadId}/complete` | 업로드 상태를 완료로 전환                         |
| 4. 준비 확인 | `GET /space/v1/presigned-url/status`               | `exists`(서빙 준비 여부) · `cdnUrl` · 미준비 사유 |

```ts
interface IssuedUpload {
  uploadId: string
  url: string
  cdnUrl: string
}

// 1. 발급 — 파라미터는 평탄화해서 넘깁니다
const issued = await client.get<IssuedUpload>('/space/v1/presigned-url', {
  params: {
    imageType: 'VIDEO', // AVATAR · CONTENT_IMAGE · LOGO · VIDEO 등 리소스 종류
    contentType: file.type,
    contentLength: file.size,
    fileName: file.name,
  },
})
const { uploadId, url, cdnUrl } = issued.data

// 2. 업로드 — client가 아니라 fetch로 보냅니다 (아래 주의 참고)
await fetch(url, { method: 'PUT', body: file, headers: { 'Content-Type': file.type } })

// 3. 완료
await client.post('/space/v1/presigned-url/{uploadId}/complete', { path: { uploadId } })

// 4. 준비 확인 — exists가 true가 될 때까지 확인
const status = await client.get<{ exists: boolean; cdnUrl: string; exception?: string }>(
  '/space/v1/presigned-url/status',
  { params: { uploadId, url: cdnUrl } },
)
```

**주의 1 — 2번은 `client`로 보내지 마세요.** `BstageClient`는 게이트웨이용 앱 키 헤더와 인증 쿠키를 함께 붙입니다. presigned URL은 서명된 S3 주소라 그런 헤더가 붙으면 업로드가 거부됩니다. 이 한 단계만 평범한 `fetch`를 씁니다.

**주의 2 — CDN 경로를 손으로 만들지 마세요.** 최종 주소는 1번 응답의 `cdnUrl`입니다. 파일명이나 규칙을 보고 경로를 추측해 만들면 리소스 종류에 따라 어긋납니다.

**주의 3 — 업로드 직후에는 아직 못 씁니다.** 특히 동영상이나 리사이즈가 필요한 이미지는 CDN에서 준비되기까지 시간이 걸립니다. 3번까지 성공했는데 `cdnUrl`을 바로 화면에 넣으면 **404**가 납니다. 4번의 `exists`가 `true`가 된 뒤에 쓰세요. 아직이면 `exception`에 이유가 담깁니다(`NEED_IMAGE_RESIZE` 등).

### 6.7 환경(phase)별 도메인 — 링크 직접 만들기

API 호출은 base URL을 SDK가 알아서 해석하므로 환경을 신경 쓸 필요가 없습니다. 하지만 **화면에 다른 서비스로 가는 링크를 직접 만들 때**는 환경마다 도메인이 달라 구분이 필요합니다.

| phase   | 사용자 화면            | 운영자 화면              |
| ------- | ---------------------- | ------------------------ |
| real    | `{space}.bstage.in`    | `{space}.mybstage.in`    |
| sandbox | `{space}.sandstage.in` | `{space}.mysandstage.in` |

규칙은 하나입니다. **운영자 화면은 `my` 접두사**가 붙습니다.

> 사내 전용 phase(`dev`·`qa`)는 도메인이 다르고 이 문서에 적지 않습니다. 사내에서 개발한다면 사내 문서를 참고하세요. 아래 코드는 phase와 무관하게 동작합니다.

현재 환경은 두 곳에서 알 수 있습니다.

- **로컬 개발**: `.env`의 `VITE_BSTAGE_PHASE` → `import.meta.env.VITE_BSTAGE_PHASE`
- **게시 후**: 템플릿은 플랫폼 페이지 안에서 돌기 때문에 `location.hostname`이 곧 플랫폼 주소입니다

```ts
/** 사용자 화면 호스트에서 같은 환경의 운영자 화면 호스트를 만든다 */
function toAdminHost(hostname = location.hostname): string {
  // my-space.bstage.in     → my-space.mybstage.in
  // my-space.sandstage.in  → my-space.mysandstage.in
  return hostname.replace(/([a-z]+stage\.in)$/, 'my$1')
}
```

phase 자체가 필요하면 호스트 조각으로 판정합니다. 세 번째 조각이 `dev`·`qa`면 그 phase, `sandstage.in`으로 끝나면 sandbox, 그 밖은 real입니다.

> `BstageConfig.phase`는 예약 필드이고 **런타임에 쓰이지 않습니다.** 게이트웨이 주소는 이 값이 아니라 현재 origin으로 결정되므로 링크를 만들 때 이 필드를 읽지 마세요.

---

## 7. 네비게이션 & 플랫폼 이벤트

### 7.1 useSlotContext — 위젯이 자리 정보 받기

위젯(`src/slots/`)은 `useSlotContext`로 호스트가 넘겨 주는 자리 정보(context)를 받습니다. 타입 인자로 `slot` 옵션과 **같은 슬롯 id**를 주면 반환 타입이 그 자리의 context 타입이 됩니다.

```tsx
// src/slots/content-badge/template.tsx
import { createTemplate, useSlotContext } from '@bstage-sdk/react'

export default function ContentBadge() {
  const ctx = useSlotContext<'user.contents-detail.body:after'>()
  if (!ctx) return null // 아직 받기 전이거나 호스트가 context를 보내지 않은 경우
  return <p>{ctx.content.title}</p>
}

createTemplate(ContentBadge, {
  name: 'bmf-content-badge',
  slot: 'user.contents-detail.body:after',
})
```

context는 마운트할 때 한 번 받습니다. 그 뒤 호스트 쪽 데이터가 바뀌어도 다시 보내지 않으므로 위젯은 받은 값으로 동작합니다. 받기 전이나 BstageContext가 없는 환경(로컬 dev 등)에서는 `undefined`이므로 위 예시처럼 확인해야 합니다. 자리별 context 모양은 [SLOT_CATALOG_V2.md](./SLOT_CATALOG_V2.md), 슬롯 시스템 설계는 [SLOT_PROTOCOL.md](./SLOT_PROTOCOL.md)를 참고하세요.

`useSlotContext`는 `usePlatformEvent('slot.context', …)` 위에 만든 훅입니다. 다른 플랫폼 이벤트를 직접 구독하려면 `usePlatformEvent`를 씁니다. 마운트 시 자동으로 구독하고 언마운트 시 자동으로 해제합니다. 시그니처는 [API_REFERENCE.md](./API_REFERENCE.md)를 참고하세요.

### 7.2 useNavigation

`useNavigation` 훅을 사용하여 플랫폼에 네비게이션 이벤트를 전달합니다. 플랫폼 임베드 환경에서는 PlatformBridge로 전달되고 로컬 dev 환경에서는 브라우저 네이티브 API(`location.href`, `history.back`, `window.open`, `location.assign`)로 fallback됩니다. 격리 페이지에서는 플랫폼에 요청으로 전달됩니다.

```tsx
import { useNavigation } from '@bstage-sdk/react'

function MyComponent() {
  const { navigate, goBack, openExternal, navigateExternal } = useNavigation()

  return (
    <div>
      <button onClick={() => navigate('/profile', { userId: '123' })}>프로필로 이동</button>
      <button onClick={() => goBack()}>뒤로 가기</button>
      <button onClick={() => openExternal('https://example.com')}>외부 링크 열기</button>
      <button onClick={() => navigateExternal('https://shop.example.com')}>쇼핑몰로 이동</button>
    </div>
  )
}
```

| 메서드                    | 설명                               |
| ------------------------- | ---------------------------------- |
| `navigate(path, params?)` | 플랫폼 내 페이지 이동을 요청합니다 |
| `goBack()`                | 이전 페이지로 돌아갑니다           |
| `openExternal(url)`       | 외부 URL을 새 탭에서 엽니다        |
| `navigateExternal(url)`   | 같은 탭에서 외부 https 사이트로 바로 이동합니다(확인 창 없음). 팬이 누른 직후에만 이동하므로 클릭 처리기 안에서 부릅니다 |

React 밖(또는 결과를 기다려야 할 때)에서는 core의 `navigateExternal(url): Promise<void>`를 씁니다. 격리 페이지에서 플랫폼이 지원하지 않거나 거절하면 reject됩니다.

**격리 페이지에서는 외부 이동에 브라우저 API를 쓰지 마세요.** 격리 페이지는 sandbox iframe에서 돌기 때문에 `window.open`은 아무 일도 하지 않고, `location.assign`·`location.href`로 직접 나가면 프레임이 끊기고 콘솔의 격리 호환 검사에도 걸립니다. 새 탭은 `openExternal`, 같은 탭은 `navigateExternal`을 씁니다.

**플랫폼 화면으로 가는 링크는 경로를 추측하지 마세요.**

- 글쓰기·콘텐츠 상세·멤버십 같은 플랫폼 화면의 경로와 경로 변수(id)를 어느 값에서 채우는지는 스테이지가 `https://{스테이지 도메인}/llms.txt`로 냅니다. 링크를 넣기 전에 확인하세요.
- 이동은 `navigate(path)`로 합니다. 플랫폼 경로에 `<a href>`를 걸면 격리 페이지에서는 프레임 자체가 그 주소로 넘어가 템플릿이 해제됩니다.
- 경로표의 id 출처는 liquid 데이터 키 이름으로 적혀 있습니다. SDK에서는 같은 값을 API 응답의 같은 이름 필드(라운지 `handle`, 콘텐츠 `type`·`typeId`, 상품 `productId` 등)에서 읽습니다. 콘텐츠 상세는 `type`으로 경로를 고르고 `typeId`로 채웁니다.
- 응답에 없는 id(게시판 id 등)가 필요한 경로는 경로표가 안내하는 대체 경로로 거세요.

### 7.3 페이지 경로·쿼리 읽기

`usePageLocation()`(React) 또는 core의 `getPageLocation()`·`onPageLocationChange()`로 현재 페이지의 경로와 쿼리를 읽습니다. 격리 페이지는 플랫폼 주소창을 직접 읽을 수 없어 플랫폼이 넘겨 준 값을 쓰고, inline 페이지는 `window.location`을 씁니다 — 코드는 같습니다.

```tsx
import { usePageLocation, useNavigation } from '@bstage-sdk/react'

function ProductPage() {
  const { query } = usePageLocation()
  const { navigate } = useNavigation()
  const id = query.get('id')

  return (
    <div>
      <p>상품 {id}</p>
      <button onClick={() => navigate('/shop?id=2')}>다음 상품</button>
    </div>
  )
}
```

- 쿼리를 바꾸려면 위처럼 `navigate`에 쿼리를 붙인 경로를 넘깁니다.
- 플랫폼이 위치를 넘기지 않는 화면(계정 화면 등)에서는 `path`가 빈 문자열이고 `query`가 비어 있습니다. 해시(`#…`)는 들어 있지 않습니다.

### 7.4 상태 저장 — 격리 페이지의 storage

격리 페이지 안에서는 `localStorage`·`sessionStorage`·쿠키를 쓸 수 없습니다(sandbox iframe). 페이지·위젯 단위 저장소는 플랫폼이 제공하며 기본적으로 **페이지를 새로 열면 사라집니다.** 플랫폼이 영속 저장소를 붙인 경우에만 새로고침 뒤에도 남습니다. 어느 경우든 템플릿이 읽고 쓰는 값이므로 토큰·비밀번호·개인정보는 저장하지 마세요.

격리 페이지와 inline 페이지에서 같은 코드로 쓰려면 core의 `templateStorage`를 사용합니다. 값은 문자열만 받으므로 객체는 `JSON.stringify`로 넣습니다.

```ts
import { templateStorage } from '@bstage-sdk/core'

await templateStorage.set('cart', JSON.stringify(cart))
const saved = await templateStorage.get('cart') // 없으면 null
await templateStorage.remove('cart')
```

- 격리 페이지: 플랫폼 storage 요청으로 처리됩니다. 페이지·위젯 단위로 나뉘며 키 50개·값 4KB까지입니다. 저장할 수 없으면 `code: 'STORAGE_UNAVAILABLE'`인 Error로 reject됩니다.
- inline 페이지: 브라우저 `localStorage`의 `bstage:tpl:inline:` 아래에 저장합니다(쓸 수 없는 환경이면 페이지 수명 메모리). 같은 사이트의 다른 inline 템플릿과 이 영역을 함께 쓰므로 키에 템플릿 이름을 붙이는 것을 권장합니다.
- 키는 1~200자, 값은 4096자 이하 문자열이어야 합니다(어기면 TypeError).
- 플랫폼은 로그아웃할 때 저장값을 지울 수 있습니다. 재배포 뒤에도 값이 남으므로 형식을 바꿀 때는 키에 버전을 붙이세요(예: `cart:v2`).

#### 격리 페이지의 외부 이미지·임베드

격리 페이지가 불러올 수 있는 이미지·임베드는 플랫폼이 정합니다(프레임 CSP).

- **이미지**: b.stage 웹은 모든 https 이미지를 허용합니다 — 유튜브·언론사 썸네일 같은 외부 이미지를 `<img>`로 바로 쓸 수 있습니다. 영상·오디오(`<video>`·`<audio>`)는 템플릿 번들과 b.stage CDN에서만 불러옵니다.
- **임베드(`<iframe>`)**: 플랫폼이 허용한 origin만 열립니다. b.stage 웹은 Spotify 임베드(`https://open.spotify.com/embed/...`)를 허용합니다.
- **YouTube 플레이어는 격리 페이지에서 동작하지 않습니다.** 임베드 프레임은 격리 프레임의 sandbox를 물려받는데, YouTube 플레이어는 그 안에서 빈 화면이 됩니다. 썸네일을 보여 주고 누르면 `openExternal`(새 탭)이나 `navigateExternal`(같은 탭)로 YouTube로 보내세요.

#### 격리 페이지의 높이 — `vh`는 프레임 높이입니다

격리 페이지는 iframe 안에서 돌고, 플랫폼은 그 iframe의 높이를 템플릿이 그린 콘텐츠 높이(`body` 높이)에 맞춥니다. 그래서 프레임 안의 `vh`·`%` 높이는 브라우저 화면이 아니라 **iframe 자기 높이**를 기준으로 계산됩니다.

- 높이를 `vh`·`%`로만 잡고 안쪽을 전부 `position: absolute`·`fixed`로 채운 화면(전체 화면 커버·히어로·스플래시)은 콘텐츠가 스스로 높이를 만들지 않습니다. 이런 화면은 화면 회전·창 크기 변경을 따라가지 못하고, 플랫폼 버전에 따라 첫 로드 때 높이가 0으로 접힐 수 있습니다.
- 화면을 꽉 채우는 레이아웃이 필요하면 `min-height: 100vh` 같은 최소 높이만 두고, 그 안의 콘텐츠는 일반 흐름(블록·flex·grid)으로 쌓아 콘텐츠 자체가 높이를 갖게 하세요.
- 로컬 개발 서버는 iframe 없이 돌기 때문에 이 차이가 보이지 않습니다. 격리로 게시한 뒤 실제 스테이지에서, 새 창(쿠키 없음)으로 처음 열 때와 새로고침했을 때를 함께 확인하세요.

### 7.5 useBstageContext

PlatformBridge와 BstageClient에 직접 접근하려면 `useBstageContext`를 사용합니다.

```tsx
import { useBstageContext } from '@bstage-sdk/react'

function MyComponent() {
  const { bridge } = useBstageContext()

  return (
    <button onClick={() => bridge.emit('toast', { message: '완료!', variant: 'success' })}>
      토스트 표시
    </button>
  )
}
```

`useBstageContext`는 `createTemplate`으로 감싼 컴포넌트 내부에서만 호출할 수 있습니다.

---

## 8. 운영자 화면 템플릿

b.stage 운영자 화면(`{space}.mybstage.in`)에 올라가는 템플릿도 **같은 패키지·같은 명령·같은 스캐폴드**로 만듭니다. 별도 SDK가 없습니다.

프로젝트를 만들 때 `--target admin`을 주면 `package.json`에 아래가 기록되고 그 뒤로는 CLI가 이 값을 보고 운영자 화면용 디자인 토큰·가이드를 안내합니다.

```json
{
  "bstage": { "target": "admin" }
}
```

```bash
npx @bstage-sdk/cli@latest init --target admin
```

### 한 레포는 사용자 화면용 아니면 운영자 화면용 하나입니다

사용자 화면 템플릿과 운영자 화면 템플릿은 **레포를 나눠서** 개발합니다. `target`을 **프로젝트 단위**로 정하는 것도 이 때문입니다. 페이지 경로는 `src/pages/` 폴더 구조로 정해지므로, 사용자 화면 `/settings`와 운영자 화면 `/settings`를 한 레포에 두면 두 페이지가 같은 파일(`src/pages/settings/template.tsx`)을 써야 해서 충돌합니다.

### `target`이 정하는 것

등록 경로도 어댑터도 하나이므로 런타임 동작은 갈리지 않습니다. `target`은 도구가 읽는 값입니다.

- 디자인 토큰: 운영자 화면 프로젝트는 `@bstage-sdk/design/admin`(`--admin-*`), 사용자 화면 프로젝트는 `/user`(`--user-*`)를 씁니다. `bstage dev`가 해당 토큰의 fallback을 깝니다.
- 에이전트 가이드(AGENTS.md 관리 영역·`bstage-template` 스킬)가 어느 서브패스를 안내할지.

### 운영자 화면 슬롯

운영자 화면 위젯의 슬롯 id는 `admin.`으로 시작합니다(`admin.digital-ticket-detail.form:after`). 빌드 결과물 디렉토리도 그 id를 따라가므로 사용자 화면 위젯과 섞이지 않습니다. 목록은 [SLOT_CATALOG_V2.md](./SLOT_CATALOG_V2.md)를 참고하세요.

### 다국어

운영자 화면 템플릿은 `<BstageLocaleProvider target="admin">` 하위에서 로케일 훅을 씁니다. 번역 코드젠도 `bstage i18n pull --target admin`입니다. 상세는 [I18N.md](./I18N.md).

### API 호출

운영자 화면 템플릿도 **같은 `BstageClient`로 호출합니다.** `baseUrl`을 주지 않으면 `location.origin + '/gw'`가 되므로 운영자 화면 도메인에 임베드된 화면은 자동으로 **운영자 화면 게이트웨이**를 호출합니다. 코드는 [6.1 BstageClient 설정](#61-bstageclient-설정)과 같고, 다른 점은 게이트웨이가 **두 가지를 함께 확인**한다는 것뿐입니다.

| 확인하는 것 | 전달 방식 | 템플릿이 할 일 |
| --- | --- | --- |
| 운영자 로그인 여부 | 운영자 로그인 쿠키(같은 도메인이므로 브라우저가 자동으로 보냅니다) | 없음 |
| 허가된 앱 여부 | `X-BSTAGE-APP-ID`·`X-BSTAGE-APP-KEY` 헤더(**운영자 화면용(MANAGEMENT) 키**(`bsm_`)만 통과합니다) | `.env`와 콘솔 빌드 환경변수에 MANAGEMENT 키를 넣습니다 |

- **키 발급**: 콘솔 `조직 › API 키`에서 키 타입 **MANAGEMENT**, 스테이지는 이 화면이 들어갈 **하나**, 허용 Origin은 **운영자 화면 도메인**(예: sandbox는 `https://{스테이지ID}.mysandstage.in`)으로 발급합니다. 허용 Origin에 자동으로 채워지는 값은 사용자 화면 도메인이므로, 그대로 두면 운영자 화면에서 보낸 호출이 거부됩니다. 변수 이름은 사용자 화면 템플릿과 같고 값만 다릅니다(`VITE_BSTAGE_APP_KEY=bsm_…`).
- **대상 화면마다 사용할 키 타입이 정해져 있습니다.** 사용자 화면(USER)에는 PUBLIC(`bsp_`), 운영자 화면(ADMIN)에는 MANAGEMENT(`bsm_`) 키를 사용합니다. PUBLIC 키로 운영자 화면 게이트웨이를 호출하면 `401 KEY_TYPE_NOT_ALLOWED`, 운영자로 로그인하지 않았거나 운영자 화면 도메인 밖에서 호출하면 `401 MISSING_ADMIN_ACCESS_TOKEN`, 허용 Origin이 사용자 화면 도메인으로 남아 있으면 `403`입니다. 반대로 MANAGEMENT 키를 사용자 화면 템플릿에 넣으면 사용자 화면 게이트웨이가 거부하고 키만 노출됩니다. 그래서 콘솔은 사용자 화면(USER) 레포의 빌드 환경변수에 `bsm_` 값을 저장하지 않습니다(400). 게시한 뒤에는 `bstage doctor`가 키 타입 불일치(`appkey.type_surface`)를 알려 줍니다.
- **MANAGEMENT 키도 빌드에 평문으로 포함됩니다.** 운영자 화면을 열 수 있는 사람은 개발자 도구로 키를 볼 수 있으므로, 허용 Origin과 스테이지 범위를 좁히는 발급 조건이 키를 보호하는 유일한 수단입니다. 유출이 의심되면 콘솔에서 키를 회전(새 키 발급 + 옛 키 즉시 만료)한 뒤 빌드 환경변수를 바꾸고 다시 빌드합니다. 회전하면 APP KEY뿐 아니라 **APP ID도 새 값**이므로 둘 다 바꿉니다. 서버용(SIGNING) 키는 어떤 템플릿에도 넣지 않습니다.
- **호출할 수 있는 API**는 콘솔 개발자 문서의 **API 레퍼런스 › 운영자 탭**에 있는 것뿐입니다. 목록에 없는 경로를 임의로 만들어 호출하지 말고, 필요한 API가 목록에 없으면 b.stage에 요청하세요.
- **콘솔은 빌드 환경변수를 저장할 때 아래 경우를 거부합니다**(400).

   | 규칙                                                     | 적용 레포              | 예                                                              |
   | -------------------------------------------------------- | ---------------------- | --------------------------------------------------------------- |
   | 키 이름이 `^VITE_[A-Z0-9_]+$` 형식이 아님                | 모든 레포              | `MY_KEY`, `vite_app_id`                                         |
   | 변수가 32개를 넘음                                       | 모든 레포              | 33번째 변수 저장                                                |
   | 키 이름이 128자를 넘음                                   | 모든 레포              | —                                                               |
   | 값이 2048자를 넘음                                       | 모든 레포              | —                                                               |
   | 값(앞뒤 공백 제외)이 `bss_`로 시작                       | 모든 레포              | `bss_…`                                                         |
   | 값(앞뒤 공백 제외)이 `bsm_`로 시작                       | 사용자 화면(USER) 레포 | `VITE_BSTAGE_APP_KEY=bsm_…`                                     |
   | APP ID·APP KEY가 그 스테이지의 키와 맞지 않음            | 모든 레포              | 공백 포함, 없는 키, 만료·폐기된 키, 스테이지 범위 밖, 짝이 아닌 KEY |

   APP ID·APP KEY 검사는 파트너 조회가 실패하면 건너뜁니다.
- **로컬·미리보기에서는 응답이 오지 않습니다.** `bstage dev`는 운영자 화면 게이트웨이를 프록시하지 않고(운영자 화면 모드에서 운영자 화면 호스트로 가는 것은 로그인뿐입니다), 콘솔 미리보기는 템플릿의 직접 게이트웨이 호출을 막습니다. 운영자 화면 API 응답은 게시한 뒤 실제 운영자 화면에서 확인하세요.

---

## 9. 게시와 업데이트

콘솔이 이 레포의 기본 브랜치 HEAD를 clone해 빌드하고, 그 빌드를 페이지·위젯(슬롯)에 올립니다. 처음 공개하는 것을 **게시**, 이미 공개된 페이지를 새 빌드로 바꾸는 것을 **업데이트**라고 합니다. SDK는 워크플로우 파일을 생성·관리하지 않습니다. 콘솔 화면에서 하거나, 아래 `bstage deploy`로 터미널에서 합니다.

### 9.0 터미널에서 업데이트하기 — `bstage deploy`

콘솔 화면(`새 버전 빌드` → `버전 변경` → `게시하기`)과 같은 일을 CLI로 합니다. **콘솔은 GitHub 기본 브랜치의 HEAD를 clone해 빌드**하므로 로컬 빌드 결과물은 올라가지 않습니다 — 커밋·push가 먼저입니다.

1. `npx bstage login` — 터미널에 코드(`XXXX-XXXX`)가 뜨고 브라우저가 열립니다. 콘솔에 로그인한 뒤 **코드가 같은지 확인**하고 등급(`deploy`)과 스코프(스테이지 선택, 또는 조직 Admin이면 **이 조직의 모든 스테이지**)를 골라 승인하면 터미널이 자동으로 로그인됩니다(토큰은 `~/.config/bstage/credentials.json`에 0600 권한으로 저장되며, 콘솔이 정한 기간이 지나면 만료됩니다 — 만료일은 로그인 완료 시 터미널에 표시됩니다).
2. CI·브라우저 없는 환경은 콘솔 **아바타 › CLI 토큰**에서 발급한 토큰을 `BSTAGE_TOKEN`으로 넘깁니다. 콘솔 주소는 공개 phase(`real`·`sandbox`)는 CLI에 내장돼 있고, 사내 phase(`dev`·`qa`)는 `.env`의 `VITE_BSTAGE_PORTAL_HOST`로 지정합니다 — 어느 phase를 쓸지는 `.env`의 `VITE_BSTAGE_PHASE`(없으면 `sandbox`)로 정해지며 `bstage dev`와 같은 규칙입니다.
3. 프로젝트 디렉터리에서 `npx bstage link` — 조직·스테이지·연결 레포 선택 (`.bstage/project.json`, gitignore 대상)
4. 페이지가 아직 없으면(새 레포) `npx bstage placement create --template <템플릿 이름> --path /<경로>` — 이 레포의 빌드 결과물 하나로 페이지를 만듭니다. 콘솔은 레포를 연결해도 스스로 빌드하지 않으므로, 성공한 빌드에 그 템플릿이 없으면 이 명령이 push된 커밋으로 빌드부터 하고 끝나면 페이지를 만듭니다. 만든 페이지는 아직 라이브가 아닙니다.
5. `git push` 후 `npx bstage deploy` — 더티 트리·브랜치·push 여부 점검 → 빌드 → 로그 → 페이지 업데이트 확인. **`deploy`는 게시까지 하지 않습니다** — 게시 여부를 바꾸려면 `bstage publish on`/`off`를 따로 실행하세요.

#### 내장 저장소(GitHub 없이) — `bstage push`·`bstage pull`

콘솔에서 **내장 저장소**를 만들었다면 git 대신 아래 명령으로 코드를 주고받습니다. 내장 저장소는 git이 아니라 줄 하나짜리 **버전 기록**(v1, v2, …)이고, 브랜치·PR은 없습니다. `bstage link` 목록에는 `이름 (내장)`으로 보이며, 직접 골라야 연결됩니다(GitHub 레포가 하나뿐인 스테이지의 자동 선택은 그대로입니다).

| 명령 | 하는 일 |
| ---- | ------- |
| `npx bstage pull` | 최신 버전을 이 폴더로 받습니다. 서버가 바꾸지 않은 파일의 로컬 수정은 그대로 둡니다(다음 `push`에 올라갑니다). 서버와 로컬이 같은 파일을 바꿨을 때만 목록을 보여 주고 멈추며, `--yes`면 그 파일은 서버 버전으로 받습니다. 서버에서 지운 파일은 로컬에서 고치지 않았을 때만 지우고, 서버에 없는 로컬 파일은 지우지 않습니다. `--at v3`(또는 `3`·버전 ID)로 옛 버전도 받을 수 있습니다 — 그 버전을 최신으로 만들려면 이어서 `push --force`. **서버가 준 목록을 믿지 않습니다** — 경로의 어느 조각이든 점으로 시작하면(`.github/`·`.vscode/`·`.husky/`·`.devcontainer/`·`.bstageinclude`·`.bstageignore`·`.gitignore`·`.env*` 등) 받지도 지우지도 않고, CI·자동화 설정(`Jenkinsfile`·`Makefile`·`azure-pipelines.yml`·`bitbucket-pipelines.yml`)도 받지 않습니다. 이런 파일은 "받지 않았습니다" 목록으로 알려 주니 필요하면 콘솔에서 내용을 확인하고 직접 만드세요(`.bstageinclude`로도 받을 수 없습니다 — `.bstageinclude`는 로컬 파일만 읽습니다). 받은 파일은 모두 `0644`로 쓰고 실행 비트는 주지 않습니다(이미 있는 파일의 권한은 건드리지 않습니다). `package.json`은 받지만 `scripts`가 바뀌면 바뀐 항목을 보여 줍니다 — `npm install` 전에 확인하세요. |
| `npx bstage push -m "메시지"` | 이 폴더를 새 버전으로 올립니다. 바뀐 파일만 전송하고, `.gitignore`·`.bstageignore`를 따릅니다. **소스·자산 파일 종류만 올립니다** — 코드·텍스트(`.ts`·`.tsx`·`.js`·`.json`·`.css`·`.html`·`.liquid`·`.md`·`.yml` 등)·이미지·글꼴·미디어 확장자와 `package.json`·잠금 파일·`tsconfig*.json`·`vite.config.*`·`.gitignore`·`.husky/pre-commit` 같은 설정 파일입니다. 그 밖의 파일(`*.sh`·소스맵 `*.map` 등)은 "올리지 않은 파일 N개"로 알려 주고, 필요하면 프로젝트 루트의 `.bstageinclude`(`.gitignore`와 같은 문법)에 적으면 올라갑니다. `.git/`·`node_modules/`·`.bstage/`·`.env`·`.env.local`·`.env.*.local`과 자격 증명 파일(개인 키·인증서 `*.pem`·`*.key`·`*.crt`, `id_rsa*`, `.npmrc`, `kubeconfig` 등)은 항상 빼며 `.bstageinclude`로도 올릴 수 없습니다. `.env.{mode}`(예: `.env.production`)는 모든 줄이 한 줄짜리 `VITE_*=값`(클라이언트 번들에 실리는 공개 값)일 때만 올리고, 다른 키·여러 줄 값·자격 증명 모양의 값이 있으면 그 줄(파일:줄)을 알려 주고 멈춥니다. `.env.example` 같은 견본은 키는 자유지만 `VITE_`가 아닌 키의 값은 비었거나 `YOUR_…`·`<…>` 같은 견본이어야 합니다. 개인 키 본문이 든 파일(서비스 계정 JSON 등)도 올리지 않습니다. 이름에 `env` 조각이 든 구조화 설정 파일(`env.yaml`·`.env.json`·`config/env.toml`·`.env.production.json` 등)은 값을 검사하지 않고 항상 빼며 목록으로 알립니다(`.bstageinclude`로도 올릴 수 없음). 서버에 새 버전이 있으면(409) 거부하니 `pull`로 받은 뒤 다시 올리세요. 빈 저장소에 처음 올릴 때는 `pull`이 필요 없습니다. 폴더가 비어 있으면(서버에는 파일이 있을 때) 실수로 모두 지우지 않게 거부합니다 — 정말 모두 지우려면 `--force`. `--force`는 서버 내용을 덮어쓰지만 덮인 버전은 기록에 남고, 올리는 도중 다른 곳에서 저장하면 그래도 409가 날 수 있습니다. |
| `npx bstage deploy --push` | 먼저 `push`하고 이어서 빌드·업데이트합니다. `--push` 없이 `deploy`하면 올리지 않은 변경 개수를 경고합니다(빌드에는 서버의 head가 쓰입니다). 내장 저장소는 git 사전점검을 하지 않습니다. |

`push`·`pull`·`deploy`·`placement create`(내장 저장소)는 콘솔이 내장 저장소라고 답하고 **링크 파일(`.bstage/project.json`)에도 `"source": "builtin"`이 적혀 있을 때만** 내장 저장소로 다룹니다. `bstage link`로 내장 레포를 고르면 이 값이 저장됩니다(GitHub 레포의 링크 파일은 그대로입니다). 이 값이 없는 옛 링크 파일이면 "bstage link 를 다시 실행하세요"로 멈추니 `bstage link`를 한 번 더 실행하세요. CI 환경변수 링크는 `BSTAGE_SOURCE=builtin`을 함께 주세요.

`.bstage/builtin-manifest.json`은 마지막으로 올리거나 받은 버전의 파일 해시(로컬 수정 판정용)이고, 링크의 `builtinHead`는 마지막 버전 ID입니다. 둘 다 `bstage push`·`pull`이 갱신합니다. GitHub 레포에서 `push`·`pull`을 실행하면 "git push 를 쓰세요"로 끝납니다.

**조직마다 한 번 로그인합니다.** CLI 토큰은 조직 하나에 묶여 있으므로, 여러 조직의 스테이지를 오가려면 조직마다 `bstage login`을 한 번씩 합니다. 토큰은 자격증명 파일(`~/.config/bstage/credentials.json`)에 **콘솔 주소 아래 조직별로** 저장되므로 두 번째 로그인이 첫 토큰을 덮어쓰지 않습니다.

**명령은 정해진 조직의 토큰만 씁니다.** 조직은 `.bstage/project.json`의 조직으로 정해집니다(CI는 `BSTAGE_ORG`, `link`는 `--org`). 그 조직의 토큰이 없으면 다른 조직 토큰으로 대신하지 않고, 저장된 조직 목록과 그 조직으로 `bstage login`하라는 안내를 보여 준 뒤 종료 코드 3으로 끝납니다.

예외는 하나입니다. 예전 형식(조직을 담지 않던 파일)에서 옮겨 온 토큰이 그 콘솔의 유일한 토큰이면 그대로 쓰이고, 다음에 그 콘솔로 로그인하면 조직이 붙은 토큰으로 대체됩니다.

| 경우                                             | 동작                                                                                          |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| `bstage whoami`                                  | 저장된 토큰의 조직·등급·스코프(`이 조직의 모든 스테이지` 또는 스테이지 개수)·만료를 보여 줍니다 |
| `bstage logout`                                  | 기본적으로 그 콘솔의 모든 조직 토큰을 지웁니다. `--org <id>`를 주면 그 조직 토큰만 지웁니다     |
| 붙여 넣기 경로(`--token`·`BSTAGE_TOKEN`, CI 포함) | 토큰만으로는 어느 조직 것인지 알 수 없으므로 `--org <id>` 또는 `BSTAGE_ORG`를 함께 줘야 합니다 |

**콘솔 주소는 허용된 곳에서만 옵니다.** `.bstage/project.json`과 `.env`는 저장소 안 파일이라 PR 하나로 바뀝니다 — 토큰을 `Authorization` 헤더로 보내는 주소를 그런 파일이 마음대로 정하면 적대적 PR이 CI 토큰을 다른 서버로 끌어갈 수 있습니다. 그래서 링크 파일의 `portalUrl`은 **허용 목록**(CLI에 내장된 공개 콘솔 주소 + `--portal`로 준 주소 + `BSTAGE_PORTAL_URL` + `BSTAGE_TOKEN`이 없을 때의 `.env` `VITE_BSTAGE_PORTAL_HOST`) 안의 오리진일 때만 쓰이고, 밖이면 요청을 보내지 않고 종료 코드 2로 끝납니다. **`BSTAGE_TOKEN`이 설정된 환경(CI)에서는 한 단계 더 좁아집니다** — 콘솔 주소는 `--portal`·`BSTAGE_PORTAL_URL`·공개 phase 매핑으로만 정해지고, 링크 파일과 `.env`의 주소는 아예 쓰이지 않습니다. CI에서는 `BSTAGE_PORTAL_URL`을 명시하세요. `bstage login`도 링크 파일을 보지 않습니다.

CI에서는 `BSTAGE_TOKEN`·`BSTAGE_PORTAL_URL`(또는 `VITE_BSTAGE_PHASE`)·`BSTAGE_ORG`·`BSTAGE_SPACE`·`BSTAGE_REPO`·`BSTAGE_SURFACE`를 환경변수로 주고 `bstage deploy --yes --json`을 실행합니다 — `--yes`는 확인 프롬프트를 생략하고, `--json`은 사람이 읽는 안내 없이 구조화된 결과만 stdout에 남겨 스크립트에서 파싱하기 좋습니다.

| 종료 코드 | 의미                                       |
| --------- | ------------------------------------------ |
| 0         | 성공                                       |
| 1         | 실패                                       |
| 2         | 사전조건 미충족 (링크 안 됨, 더티 트리 등) |
| 3         | 인증 실패 (토큰 없음·만료)                 |
| 4         | 충돌 (다른 업데이트와 경합)                |
| 5         | 요청 제한 (재시도 필요)                    |

| 명령                                       | 하는 일                                   |
| ------------------------------------------ | ----------------------------------------- |
| `login` / `logout` / `whoami`              | 토큰 등록·삭제·확인                       |
| `link`                                     | 디렉터리 ↔ 조직/스테이지/레포             |
| `list`                                     | 페이지 상태·라이브 커밋·최근 빌드         |
| `doctor [--placement]`                     | 페이지별 콘솔 진단 (문제·조치, `--json`)  |
| `logs [buildId] [-f]`                      | 빌드 로그                                 |
| `deploy [--placement] [--yes] [--no-wait]` | 빌드 → 페이지 업데이트                    |
| `placement create --template [--path]`     | 페이지 만들기 (빌드 없으면 빌드부터)      |
| `rollback [buildId]`                       | 이전 성공 빌드로 되돌리기                 |
| `publish on\|off`                          | 게시 토글 (라이브 버전은 유지)            |

확인 프롬프트가 있는 명령(`deploy`·`rollback`·`publish`·`link`·`placement create`)에서 `--json`은 프롬프트와 섞일 수 없어 **`--yes`와 함께**만 쓸 수 있습니다(`list`·`logs`·`whoami`는 `--json`만으로 됩니다). 출력은 stdout에 객체 **하나**뿐입니다. `deploy`·`rollback`·`publish`는 같은 모양을 씁니다 — 명령마다 다르게 파싱하지 않아도 됩니다.

| 키            | 내용                                                  |
| ------------- | ----------------------------------------------------- |
| `build`       | 이번 빌드 (`deploy`에만 있음)                         |
| `changed[]`   | 실제로 바뀐 페이지                                    |
| `unchanged[]` | 이미 그 상태라 건드리지 않은 페이지                   |
| `conflicts[]` | 다른 변경이 먼저 처리돼 409로 남은 페이지 (종료 코드 4) |
| `failed[]`    | 그 외 실패 (종료 코드 1)                              |

네 배열은 비어 있어도 항상 나옵니다. 각 항목은 `{ id, label, from?, to?, message? }`이고 `from`·`to`는 라이브 빌드 id입니다(`publish`는 게시 여부만 바꾸므로 없습니다). `bstage logs --json`은 `{ build, log }`이며, `-f`와 함께 써도 진행 중 로그는 stderr로 흐르고 stdout에는 이 객체 하나만 나갑니다.

`placement create`의 `--template`은 sdk는 `src/pages/{이름}`, liquid는 `public/{user|admin}/{이름}`의 `{이름}`입니다. `--path`를 생략하면 `/{이름}`이 됩니다. 같은 경로에 이 레포·같은 템플릿의 페이지가 이미 있으면 새로 만들지 않고 성공(`unchanged`)으로 끝나므로 다시 실행해도 안전하고, 같은 경로를 다른 페이지가 쓰고 있으면 종료 코드 4입니다. `--json`(`--yes`와 함께)은 위 요약에 `placement`·`build`·`next`(다음에 실행할 명령)를 더해 냅니다. CLI 토큰은 `deploy` 등급이어야 하고, 사용자는 콘솔 화면에서 페이지를 만들 때와 같은 권한(스테이지 관리자 이상)이 필요합니다.

위젯(슬롯)을 만드는 일과 페이지·위젯을 지우는 일은 콘솔 화면에서만 합니다.

**게시·업데이트했는데 페이지가 기대와 다르면 `bstage doctor`부터 실행하세요.** 로그인·링크된 디렉터리에서는 로컬 진단 뒤에 "콘솔 진단" 절이 붙어, 이 레포의 페이지마다 콘솔이 판정한 문제(게시 꺼짐, 게시된 빌드 없음, 만료·불일치한 앱 키, 화면과 맞지 않는 키 타입, 다시 빌드하지 않은 환경변수, 업데이트되지 않은 새 빌드 등)를 조치와 함께 보여 줍니다. 14일 안에 만료되는 키는 경고(`appkey.expiring_soon`)로 미리 알려 줍니다. 페이지가 많으면 30개까지만 보고, `--placement <id|경로|슬롯 id>`로 하나만 볼 수 있습니다. `--json`은 `portal.placements[].findings[]`에 `{ id, severity, title, detail?, fix?, evidence? }`를 담고 `id`(예: `appkey.expired`)는 바뀌지 않는 식별자입니다. 진단에 `error` 항목이 있거나 **콘솔 진단 자체가 실패하면**(`portal.status`가 `error` — 이유는 `portal.reason`·`portal.placements[].error`) 종료 코드 1입니다(`warn`·`info`는 종료 코드를 바꾸지 않습니다). 로그인·링크가 없거나 콘솔이 아직 진단을 지원하지 않으면 그 절만 건너뜁니다(단 `--placement`를 줬으면 위 표대로 링크 없음은 2, 토큰 없음은 3이고, 이 레포에 맞는 페이지가 없어도 2로 끝납니다).

로컬에서 빌드 결과물을 확인하고 싶으면 `npx bstage build`를 실행합니다. 페이지는 `dist/{경로}/template.js`, 위젯은 `dist/{슬롯 id}/template.js`로 나옵니다.

게시·업데이트 절차를 에이전트에게 맡기려면 `bstage-deploy` 스킬을 쓰세요([AI_TOOLKIT.md](./AI_TOOLKIT.md)).

### 9.1 인증 값은 빌드 시점에 번들로 들어갑니다

`.env`의 `VITE_BSTAGE_*` 값은 **빌드할 때 번들 안에 문자열로 박힙니다.** 게시한 뒤에 `.env`를 고쳐도 바뀌지 않습니다. 값을 바꿨으면 반드시 다시 빌드해야 합니다.

`.env` 없이 빌드하면 번들에 `undefined`가 박혀 게시 후 모든 API 호출이 401로 실패합니다. `bstage build`는 BstageClient를 쓰면서 인증 값을 `.env`로 주입하는 템플릿에 한해 빌드 끝에 이걸 점검해 알려줍니다.

```
✗ 인증 값 점검 — 이대로 배포하면 API 호출이 실패합니다.
  ✗ VITE_BSTAGE_APP_ID  값이 없습니다 — 번들에 undefined가 박혀 배포 후 401이 납니다.
```

경고가 떠도 빌드는 성공합니다(빌드 결과물 자체는 정상입니다). 게시 전에 로그 끝을 확인하세요.

### 9.2 게시 전 점검 — 증상으로 원인 되짚기

아래 항목은 **빌드 시점에는 감지할 수 없습니다.** 키 형식(`bsa_`/`bsp_`)은 ID·시크릿 구분일 뿐 어느 환경에서 발급했는지를 담지 않고, 나머지는 BE·콘솔 설정이라 코드에 흔적이 없습니다. 게시한 뒤에는 `bstage doctor`의 콘솔 진단이 일부(키 문제, 커스텀 템플릿 토글)를 짚어 줍니다. real 환경에 게시한 뒤 아래 에러를 만나면 이 표로 되짚으세요.

| 증상                    | 원인                                     | 조치                                         | 소관         |
| ----------------------- | ---------------------------------------- | -------------------------------------------- | ------------ |
| `401 Unauthorized`      | 다른 환경(QA 등)의 키로 빌드 / 키 미발급 / 재발급 전 옛 APP ID | 게시할 환경에서 발급한 사용 중인 appId·appKey인지 확인(`bstage doctor`가 알려 줌) | 콘솔  |
| `403 Forbidden`         | 스테이지 ID가 프로젝트에 미등록          | BE에 스테이지 ID 등록 요청                   | BE           |
| `403 ORIGIN_NOT_ALLOWED` | 키의 허용 Origin에 게시 도메인 없음(끝의 `/`·대문자도 다른 값) | 키 상세에서 허용 Origin에 `https://{도메인}` 그대로 추가, 재빌드 불필요 | 콘솔 (키 설정) |
| 템플릿이 화면에 안 뜸   | 콘솔 "커스텀 템플릿 사용" 토글이 꺼짐    | 콘솔에서 토글 확인                           | 콘솔         |
| 게시 자체가 안 됨       | 콘솔 접근·real 게시 권한 없음            | 권한 요청                                    | DevOps       |
| 임베드(iframe)가 차단됨 | CSP `frame-ancestors`에 도메인 없음      | 도메인 추가 요청                             | BE·보안      |

**QA에서 됐다고 real에서 되는 것은 아닙니다.** 위 항목은 전부 환경마다 따로 설정됩니다. 하나씩 막힐 때마다 요청·대기가 반복되면 며칠이 걸립니다. 처음 real에 게시할 때는 위 표의 BE·콘솔 항목을 **한 번에 모아서** 요청하세요.

### 9.3 보안성 검토 — 어떤 통제가 어디에 있나

보안성 검토에서 "API 남용을 막고 있나", "에러에 내부 정보가 노출되지 않나" 같은 질문을 받습니다. 통제 지점이 SDK 안이 아닌 것이 많아 어디를 가리켜 답해야 하는지 정리했습니다.

| 요구                  | 통제 지점             | 답변 근거                                                                                                                                                                                   |
| --------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| API 호출량 제한       | **게이트웨이**        | 서버에서 rate limiting을 적용합니다. 클라이언트 상한은 우회 가능해 통제로 보지 않습니다                                                                                                     |
| 에러의 내부 정보 노출 | **템플릿(직접 구현)** | SDK가 던지는 `HttpError.message`는 `HTTP {status}`뿐입니다. 상세는 `e.data`(서버 응답 원문)에 있으니 **화면에 그대로 띄우지 말고** `e.status`로 갈라 문구를 정하세요 ([6.5](#65-에러-처리)) |
| 인증 키 노출          | **템플릿(설정)**      | `.env`(gitignore) + `import.meta.env` 참조. 스캐폴드가 이 구조로 만들고, pre-commit 가드가 키 리터럴 커밋을 막습니다                                                                        |
| 키 유효 범위 제한     | **BE (키 설정)**      | Allowed Origins로 호출 출처를 제한합니다 ([9.2](#92-게시-전-점검--증상으로-원인-되짚기))                                                                                                    |
| 사용자 인증·세션      | **플랫폼**            | 플랫폼이 주입하는 인증 fetch를 `BstageClient`가 그대로 씁니다. 템플릿은 토큰을 다루지 않습니다                                                                                              |

즉 SDK가 대신 해주지 않는 것은 **에러 문구를 무엇으로 보여줄지** 하나입니다. 나머지는 게이트웨이·BE·플랫폼이 담당하거나 스캐폴드가 이미 갖추고 있습니다.

---

## 요구 사항 체크리스트

- [ ] `createTemplate()` 호출이 모듈 최상위 레벨에 있는지
- [ ] 컴포넌트가 `export default`로 내보내지는지
- [ ] 템플릿 파일이 `src/pages/{경로}/` 또는 `src/slots/{이름}/` 아래 `template.tsx`로 있는지
- [ ] CSS가 `?inline`으로 import되어 `<style>` 태그로 주입되는지
- [ ] `.env`의 `VITE_BSTAGE_PHASE`가 API 키 환경과 일치하는지
- [ ] 게시 전 `bstage build` 로그 끝의 인증 값 점검을 확인했는지 ([9.1](#91-인증-값은-빌드-시점에-번들로-들어갑니다))

---

## 다음 단계

- [SDK_ARCHITECTURE.md](./SDK_ARCHITECTURE.md) — SDK의 설계 원칙과 핵심 개념
- [API_REFERENCE.md](./API_REFERENCE.md) — 사용 가능한 API 전체 목록
- [DEV_SERVER.md](./DEV_SERVER.md) — 로컬 개발 서버의 인증 프록시 동작 방식
- [BUILD_SYSTEM.md](./BUILD_SYSTEM.md) — 빌드 파이프라인과 빌드 결과물 구조
- [INIT.md](./INIT.md) — `bstage init` 커맨드 상세
- [LIQUID.md](./LIQUID.md) — liquid 템플릿 레포 가이드(생성·미리보기·검증·게시)
- [SLOT_PROTOCOL.md](./SLOT_PROTOCOL.md) — 슬롯 시스템(현행) 설계·키 구조·context 계약
- [SLOT_CATALOG_V2.md](./SLOT_CATALOG_V2.md) — 슬롯 카탈로그(현행): 슬롯 id·context·자리 도식
- [SLOT_SYSTEM.md](./SLOT_SYSTEM.md) — (옛, 참조용) Extension Slot 시스템
- [SLOT_CATALOG.md](./SLOT_CATALOG.md) — (옛, 참조용) 슬롯 목록, 이벤트 인터페이스, resourceId 의미
