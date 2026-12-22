# bstage Template SDK 아키텍처

## 1. 개요

bstage Template SDK는 서드파티 개발 파트너가 React 등 모던 프레임워크로 작성한 템플릿을 Web Component로 변환해 bstage 플랫폼에 통합하는 개발 도구입니다.

서드파티는 Web Component를 직접 다루지 않습니다. 평소 프레임워크 개발과 동일한 방식으로 컴포넌트를 작성하고 SDK가 나머지를 처리합니다.

**설계 목표:**

- 서드파티 개발자가 플랫폼 내부 구현을 몰라도 템플릿을 개발할 수 있을 것
- SDK가 프레임워크 선택을 제한하지 않을 것
- 서드파티 코드가 플랫폼의 스타일이나 동작을 오염시키지 않을 것
- 빌드 결과물이 단일 JS 파일로 완결되어 게시와 로드가 단순할 것

---

## 2. 설계 원칙

### 프레임워크 독립성

Core는 특정 프레임워크에 의존하지 않습니다. `FrameworkAdapter` 인터페이스를 정의하고 각 프레임워크 바인딩(React, Vue 등)이 이를 구현합니다. 새 프레임워크를 지원할 때 Core를 수정할 필요가 없습니다.

### 스타일 격리

Shadow DOM으로 서드파티 CSS가 플랫폼 UI에 영향을 주거나 플랫폼 CSS가 템플릿을 깨뜨리는 것을 방지합니다. CSS는 빌드 시 JS 번들에 인라인되어 Shadow DOM 내부에서만 적용됩니다.

### 단일 번들 출력

템플릿은 하나의 IIFE JS 파일로 빌드됩니다. 코드 스플릿, 외부 의존성 참조, 별도 CSS 파일이 없어 CDN에서 한 번의 로드로 완결됩니다. 이는 기존 Liquid 파이프라인(.liquid → 파싱 → HTML 삽입)을 .js → 로드 → DOM 추가로 자연스럽게 대체합니다.

### 명시적 통신 경계

서드파티 코드와 플랫폼 사이의 모든 통신은 PlatformBridge의 CustomEvent로 오갑니다. DOM 직접 접근이나 전역 상태 공유 없이 정의된 이벤트 인터페이스로만 상호작용합니다.

### 토큰 비노출

API 호출은 BstageClient가 `appId`/`appKey`로 처리하므로 템플릿 코드가 플랫폼 사용자의 인증 토큰을 직접 다룰 필요가 없습니다. 다만 이는 설계 원칙이지 격리 보장이 아닙니다 — 템플릿은 호스트 페이지와 같은 JS 실행 환경에서 돌아가므로, 쿠키를 읽거나 회원 토큰을 제3자에게 전달해서는 안 됩니다([7. 보안 모델](#7-보안-모델) 참조).

---

## 3. 기술 선택 근거

|                   | Web Components     | iframe + postMessage | Module Federation    |
| ----------------- | ------------------ | -------------------- | -------------------- |
| 프레임워크 자유도 | 완전 자유          | 완전 자유            | 동일 프레임워크 권장 |
| 스타일 격리       | Shadow DOM         | 완전 격리            | 없음 (충돌 가능)     |
| 보안 격리         | 중간               | 최고 (샌드박스)      | 낮음                 |
| 성능              | 좋음               | iframe 오버헤드      | 가장 좋음            |
| 양방향 통신       | CustomEvent (동기) | postMessage (비동기) | 직접 호출            |
| 제출물            | JS 번들 1개        | HTML + JS (독립 앱)  | 빌드 설정 맞춤 필요  |

1. **기존 Liquid 파이프라인과 가장 유사** — `.liquid` 로드 → 파싱 → HTML 삽입이 `.js` 로드 → 태그 생성 → DOM 추가로 대체됩니다.
2. **브라우저 네이티브 표준** — Custom Elements + Shadow DOM은 W3C 표준이며 모든 모던 브라우저에서 별도 라이브러리 없이 동작합니다.
3. **Shadow DOM 스타일 격리** — 서드파티 CSS가 플랫폼 UI에 영향을 주는 상황과 그 반대 상황을 방지합니다.

---

## 4. 시스템 구조

### 패키지 구성

```
bstage-sdk/
├── packages/
│   ├── core/        @bstage-sdk/core
│   ├── react/       @bstage-sdk/react
│   ├── host/        @bstage-sdk/host
│   ├── cli/         @bstage-sdk/cli
│   └── design/      @bstage-sdk/design
└── (pnpm workspaces 모노레포)
```

각 패키지는 독립 버전으로 배포됩니다. 현재 버전은 각 `package.json`을 참조하세요.

### 의존 관계

```mermaid
graph LR
  react[bstage-react] --> core[bstage-core]
  host[bstage-host] --> core
  cli[bstage-cli] -. "devDep · 번들에 인라인" .-> design[bstage-design]
```

`cli`는 `design`을 devDependency로 두고 **번들에 인라인**합니다. `bstage dev`가 로컬에 진짜 플랫폼이 없는 상태에서 `:root` 디자인 토큰 fallback을 깔아주기 때문에, 소비자가 `design`을 설치하지 않았어도 동작해야 합니다. dev 서버 전용이라 프로덕션 빌드에는 들어가지 않습니다.

### 레이어와 경계

| 레이어                | 패키지 | 사용자   | 역할                                                                              |
| --------------------- | ------ | -------- | --------------------------------------------------------------------------------- |
| **런타임 코어**       | core   | SDK 내부 | Web Component 팩토리, 이벤트 브릿지, 프레임워크 어댑터 인터페이스, API 클라이언트 |
| **프레임워크 바인딩** | react  | 서드파티 | 프레임워크별 어댑터 구현 + 개발자 API (createTemplate, hooks)                     |
| **플랫폼 통합**       | host   | 플랫폼   | 템플릿 로드 → 라이프사이클 관리 (mount/unmount)                                   |
| **빌드 도구**         | cli    | 서드파티 | Vite 기반 IIFE 번들 생성 + 빌드 결과물 경로 결정, 로컬 개발 서버                    |
| **디자인 토큰**       | design | 서드파티 | 색·타이포·그림자 토큰 (`./user`·`./admin` 서브패스 + css 파일)                     |

Core는 프레임워크 바인딩과 플랫폼 통합 양쪽에서 사용되지만 서드파티에게 직접 노출되지 않습니다. 서드파티는 React 바인딩의 API만 쓰고 플랫폼은 Host SDK의 API만 사용합니다.

**운영자 화면 템플릿도 같은 패키지·같은 명령을 씁니다.** 갈리는 것은 프로젝트가 `package.json`의 `bstage.target`으로 선언하는 대상뿐이며 런타임 등록 경로와 어댑터는 하나입니다. API 호출도 같은 `BstageClient`입니다 — `baseUrl` 기본값이 현재 도메인의 `/gw`라 운영자 화면 도메인에서는 **운영자 화면 게이트웨이**를 부르고, 게이트웨이가 운영자 로그인 세션과 MANAGEMENT 키를 함께 확인합니다. 자세한 내용은 [GETTING_STARTED.md](./GETTING_STARTED.md)의 "운영자 화면 템플릿 › API 호출" 절을 참조하세요.

---

## 5. 핵심 추상화

### 5.1 FrameworkAdapter

프레임워크별 렌더링 로직을 캡슐화하는 인터페이스입니다. Core는 이 인터페이스에만 의존하므로 새 프레임워크 지원 시 Core 수정 없이 어댑터만 추가하면 됩니다.

**책임:** Shadow DOM 내에 프레임워크 루트를 생성하고 props 갱신과 정리를 처리합니다.

**확장 포인트:** 현재 React 어댑터가 구현되어 있으며 동일 인터페이스로 Vue, Svelte, Vanilla JS 어댑터를 추가할 수 있습니다.

> API 시그니처는 [API_REFERENCE.md](./API_REFERENCE.md#11-frameworkadapter)를 참고하세요.

### 5.2 createWebComponent / BstageElement

FrameworkAdapter를 받아 Web Component(BstageElement)를 생성하는 팩토리입니다.

**BstageElement의 책임:**

- `constructor`에서 Shadow DOM 생성 (`attachShadow({ mode: 'open' })`)
- `connectedCallback`에서 어댑터와 브릿지 초기화, 렌더링 시작
- `disconnectedCallback`에서 어댑터/브릿지 정리 및 참조 해제

Custom Element 등록(`customElements.define`)은 BstageElement 자체가 하지 않고 프레임워크 바인딩의 `registerTemplate()`이 처리합니다. `createTemplate()`은 메타데이터 첨부와 레지스트리 등록만 수행하며 빌드 시 CLI의 `registerPlugin`이 `registerTemplate()` 호출 코드를 자동 주입합니다.

> API 시그니처는 [API_REFERENCE.md](./API_REFERENCE.md#12-createwebcomponent)를 참고하세요.

### 5.3 PlatformBridge

템플릿과 플랫폼 사이의 양방향 통신 채널입니다.

**통신 방향과 이벤트 전파 전략:**

| 방향                | 메서드        | bubbles | composed | 이유                                                               |
| ------------------- | ------------- | ------- | -------- | ------------------------------------------------------------------ |
| Template → Platform | `bridge.emit` | `true`  | `true`   | Shadow DOM 경계를 넘어 플랫폼의 이벤트 리스너에 도달해야 함        |
| Platform → Template | `bridge.on`   | `false` | `false`  | 해당 템플릿 요소에만 전달. 다른 템플릿이나 플랫폼 UI에 전파 불필요 |

`composed: true` 설계 근거: Shadow DOM 내부에서 발생한 이벤트는 기본적으로 Shadow 경계에서 멈춥니다. 템플릿이 플랫폼에 요청(네비게이션, 토스트 등)을 보내려면 이벤트가 Shadow 경계를 넘어야 하므로 `composed: true`가 필수입니다.

> 이벤트 목록과 페이로드 타입은 [API_REFERENCE.md](./API_REFERENCE.md#13-platformbridge)를 참고하세요.

### 5.4 BstageClient

파트너에게 공개된 API에 접근하는 HTTP 클라이언트입니다.

**설계 의도:** 서드파티가 플랫폼 API를 호출할 때, 플랫폼 사용자의 인증 토큰 대신 `appId`/`appKey`/`tenantId`를 사용합니다. 이로써 서드파티 코드가 사용자 토큰을 직접 다루지 않아도 되며 API 접근 범위를 앱 단위로 제어할 수 있습니다. 다만 템플릿은 호스트와 같은 JS 실행 환경에서 돌아가므로 이것이 토큰 접근을 기술적으로 막는 것은 아닙니다([7. 보안 모델](#7-보안-모델) 참조).

**base URL 결정:** `resolveBaseUrl()` 함수가 `location.origin/gw`를 반환하여 현재 호스트 기반으로 요청합니다. 로컬 개발 시에는 devVitePlugin이 이 함수를 치환해 localhost 프록시로 라우팅합니다.

**커스텀 fetch 주입:** 플랫폼은 `globalThis.__bstage_fetch__`를 통해 인증 fetch를 주입할 수 있습니다. 이 fetch는 허용된 목적지(같은 origin의 `/gw`, 플랫폼 허용 목록)에만 Authorization 헤더(real 외 phase에서는 CF Access 헤더도)를 붙이고, 그 밖의 요청은 해당 헤더 없이 그대로 통과시킵니다. 그러면 템플릿이 플랫폼과 동일한 인증 컨텍스트로 게이트웨이 API를 호출합니다.

> API 시그니처와 사용 예시는 [API_REFERENCE.md](./API_REFERENCE.md#14-bstageclient)를 참고하세요.

---

## 6. 데이터 흐름

### 빌드타임

```mermaid
flowchart LR
  A["createTemplate(Component, options)"] --> B["메타데이터 첨부
    __bstage_registry__에 등록"]
  B --> C["CLI registerPlugin이
    빌드 시 등록 코드 주입"]
  C --> D["registerTemplate()
    ReactAdapter"]
  D --> F["createWebComponent() →
    customElements.define(
    '{name}',
    BstageElement)"]
  A -. "빌드 시 별도 경로" .-> G["CLI metaPlugin이
    소스 코드의 createTemplate() 호출을 파싱"]
  G --> H["빌드 결과물 경로 결정<br/>(페이지=폴더 구조, 위젯=slot 옵션)"]
```

**등록 경로는 하나입니다.** 사용자 화면 템플릿과 운영자 화면 템플릿이 같은 `registerTemplate()`·같은 `ReactAdapter`를 씁니다. 프로젝트의 `bstage.target`은 런타임을 가르지 않고 도구(디자인 토큰 fallback·에이전트 가이드)만 읽습니다.

### 런타임 — 로드

```mermaid
flowchart LR
  A["loadTemplate(templateUrl)"] --> C["&lt;script src='template.js'&gt; 로드 (멱등)"]
  C --> D["Custom Element 등록 + 태그명 알림"]
  D --> E["태그명 조회 → TemplateHandle"]
```

### 런타임 — 마운트

```mermaid
flowchart TD
  A["tpl.on('navigate', handler)"] -->|버퍼에 저장| B["tpl.mount(container)"]
  B --> C["document.createElement(
    '{name}')"]
  C --> D["버퍼링된 리스너를 element에 연결"]
  D --> E["container.appendChild(element)"]
  E -->|"constructor (이미 실행됨)"| F["1. attachShadow({ mode: 'open' })"]
  E -->|connectedCallback| G["2. new FrameworkAdapter()"]
  G --> H["3. new PlatformBridge(this)"]
  H --> I["4. adapter.mount(component, shadowRoot, {}, bridge)"]
  I --> J["5. ReadySignal 발행 (bstage:__ready__)"]
  J --> K["6. 버퍼링된 dispatch 리플레이"]
```

**dispatch 버퍼링:** `tpl.dispatch()`를 mount 직후에 호출하면 React 렌더링이 아직 완료되지 않아 이벤트가 유실될 수 있습니다. TemplateHandle은 템플릿이 `bstage:__ready__` 이벤트를 발행할 때까지 dispatch를 버퍼링하고 ready 후 순서대로 리플레이합니다.

### 런타임 — 언마운트

```mermaid
flowchart TD
  A["tpl.unmount()"] --> B["이벤트 리스너 전체 제거"]
  B --> C["element.remove()"]
  C -->|disconnectedCallback| D["1. adapter.unmount()"]
  D --> E["2. bridge.destroy()"]
  E --> F["3. 참조 해제"]
```

### Shadow DOM 결과물

```html
<myspace-home>
  #shadow-root (open)
  <style>
    /* 빌드 시 인라인된 CSS */
  </style>
  <div>/* 프레임워크가 렌더링한 UI */</div>
</myspace-home>
```

---

## 7. 보안 모델

Shadow DOM은 **스타일 격리**이지 **보안 격리**가 아닙니다. 템플릿은 호스트 페이지와 같은 JavaScript 실행 환경(Web Components, open Shadow DOM)에서 돌아갑니다.

| 위협            | 대응                                                                                                                                                                     |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 악성 코드 포함  | 번들 제출 시 정적 분석 (금지 API 패턴 탐지) — **계획**, 아직 미구현                                                                                                      |
| 플랫폼 DOM 조작 | CSP 헤더로 제한                                                                                                                                                          |
| 토큰/쿠키 탈취  | 리프레시 토큰은 HttpOnly 쿠키. 액세스 토큰 쿠키는 현재 HttpOnly가 아님 — HttpOnly 전환 **계획**                                                                          |
| 인증 헤더 유출  | `__bstage_fetch__`는 허용된 목적지(같은 origin의 `/gw`, 플랫폼 허용 목록)에만 Authorization(real 외 phase는 CF Access 포함) 헤더를 붙이고, 그 밖의 요청은 헤더 없이 통과 |
| API 남용        | API Gateway에서 rate limiting                                                                                                                                            |

서드파티는 BstageClient를 통해 `appId`/`appKey`로 API에 접근합니다. 같은 실행 환경을 공유하므로 토큰 접근이 기술적으로 차단되지는 않습니다 — 템플릿은 쿠키를 읽거나 회원 토큰을 제3자에게 전달해서는 안 됩니다.

### iframe 격리 (placement 단위 선택)

위 한계를 닫기 위해 템플릿을 **sandbox iframe**(`sandbox="allow-scripts"`, opaque origin)에서 돌리는 경로가 있습니다(`@bstage-sdk/bridge`). **기본은 inline**이고, 격리는 placement마다 켜는 선택 기능입니다. 켜지 않은 placement는 지금과 같은 inline 경로로 동작합니다.

- 프레임 네트워크는 한 가지 규칙으로만 동작합니다(옵트인 없음). **토큰이 필요한 API**(같은 origin의 게이트웨이 경로 — 호스트 정책 `gatewayPrefixes` — 와 승인된 파트너 origin 정확 일치)는 브리지 메시지로 호스트에 가고, 호스트가 목적지·메서드·헤더·본문 크기·분당 요청 수를 검사한 뒤 토큰을 붙여 플랫폼 fetch로 대신 보냅니다. **그 밖의 https API**는 템플릿이 프레임 안에서 무인증으로 직접 부릅니다(CSP `connect-src https: wss:`, 평문 `http:`·`ws:`는 막힘). 부트스트랩이 설치하는 `__bstage_fetch__`가 갈래를 나누고, 같은 origin의 게이트웨이 밖 경로와 https가 아닌 스킴은 거절합니다.
- 호스트가 `gatewayPrefixes`에 `/svc/`를 넣지 않은 배치에서는 프레임의 일반 `fetch`·`XMLHttpRequest`·`sendBeacon`도 같은 origin의 `/svc`(플랫폼 내부 API)를 부르지 못합니다. 실수 방지용이며 보안 경계는 아닙니다.
- 직접 호출에는 브리지의 목적지·상한 검사가 적용되지 않고 `Origin: null`로 나갑니다. 프레임을 띄우는 호스트는 호스트 origin 쿠키를 `SameSite=Lax`/`Strict`로 두고, CORS에 `null` origin을 허용하지 않으며, 쿠키 인증 상태 변경 엔드포인트의 CSRF 방어를 유지해야 합니다 — 자세한 맞바꿈은 `@bstage-sdk/bridge` README "프레임 네트워크".
- 토큰(쿠키·Authorization)은 프레임에 들어가지 않습니다. 프레임은 응답의 상태·content-type·본문만 받습니다. 쿠키·`localStorage`·호스트 DOM에도 접근할 수 없습니다.
- 템플릿 코드는 바꿀 필요 없이 브리지를 지원하는 SDK로 다시 빌드하면 됩니다(옛 번들은 inline으로만 돕니다). core·react가 프레임 안인지 스스로 판별해 `BstageClient`·로케일·`useNavigation`을 브리지로 보냅니다. 단, 쿠키·`localStorage`·`location`을 직접 쓰는 템플릿은 격리 환경에서 동작이 달라집니다.
- 프레임 높이는 브리지 `resize` 보고(프레임 `body` 높이)로 호스트가 정합니다. 따라서 프레임 안의 `vh`·`%` 높이는 화면이 아니라 iframe 높이 기준이고, 콘텐츠가 스스로 높이를 만들지 않는 화면은 높이가 고정됩니다 — 템플릿 작성 안내는 [GETTING_STARTED.md](./GETTING_STARTED.md) "격리 페이지의 높이".

---

## 관련 문서

- [GETTING_STARTED.md](./GETTING_STARTED.md) — 빠른 시작 가이드
- [API_REFERENCE.md](./API_REFERENCE.md) — 각 패키지의 public API 시그니처 상세
- [BUILD_SYSTEM.md](./BUILD_SYSTEM.md) — CLI 빌드 과정, Vite 설정, 빌드 결과물 경로 규칙
- [DEV_SERVER.md](./DEV_SERVER.md) — 로컬 개발 서버의 인증 프록시와 요청 흐름
- [INIT.md](./INIT.md) — `bstage init` 명령어 상세
