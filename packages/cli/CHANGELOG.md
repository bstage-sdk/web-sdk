# @bstage-sdk/cli

## 0.22.0

- `vite` 최소 버전을 7.3.8로 올린다. 개발 서버를 네트워크에 열어 둔 경우 원격 코드 실행이 가능한 취약점(GHSA-p4f5-76q4-ffq7)을 막는다.

## 0.21.0

- 내부 저장소 스냅샷 동기화

## 0.20.1

- 내부 저장소 스냅샷 동기화

## 0.20.0

- 내부 저장소 스냅샷 동기화

## 0.19.1

- cli·ai-toolkit: liquid 사용자 화면 데이터 안내를 여덟 개로 늘렸다. 새로 더해진 `starStories`(스테이지 스타 피드) · `boards`(게시판 목록 + 앞 5개 게시판의 첫 페이지 글 · `contentsStatus`) · `pop`(`{ liveRooms, circles }`)을 liquid 스킬 · `AGENTS.md` 관리 영역(v20) · 새 프로젝트의 `data.json` 샘플과 첫 `template.liquid` 주석에 반영했다. `boards` · `pop`은 보는 사람의 로그인 · 멤버십에 따라 값이 다르다.

## 0.19.0

- design: picker 색 토큰(`color.picker.button`·`['on-button']`·`['button-weak-a']`·`star`)이 스테이지 운영자가 고른 버튼·버튼 텍스트·스타 컬러를 따른다. 스테이지 컬러가 없으면 기존 기본값으로 떨어진다.
- bridge: 격리 프레임 `theme`에 스테이지 컬러(`colors`)를 실어 프레임 `:root`에 깐다. 값은 hex·`rgb()`·`hsl()` 숫자 표기만 통과한다.
- cli: 내장 저장소용 `bstage push`·`bstage pull`·`bstage deploy --push`. 업로드 비밀값 검사·받는 파일 검증 강화, 의존성 감사 게이트.
- cli: CLI 토큰 발급 위치 안내를 콘솔 아바타 › CLI 토큰으로 정정.
- ai-toolkit: 디자인 가이드에 스테이지 컬러 안내, template·liquid 스킬에 플랫폼 화면 링크(`/llms.txt`·`navigate`) 안내.

## 0.18.2

- 내부 저장소 스냅샷 동기화

## 0.18.1

- 내부 저장소 스냅샷 동기화

## 0.18.0

- 내부 저장소 스냅샷 동기화

## 0.17.1

- 내부 저장소 스냅샷 동기화

## 0.17.0

- 내부 저장소 스냅샷 동기화

## 0.16.0

- 내부 저장소 스냅샷 동기화

## 0.15.1

- 내부 저장소 스냅샷 동기화

## 0.15.0

- 내부 저장소 스냅샷 동기화

## 0.14.2

- 내부 저장소 스냅샷 동기화

## 0.14.1

- 내부 저장소 스냅샷 동기화

## 0.14.0

- 내부 저장소 스냅샷 동기화

## 0.13.0

- 내부 저장소 스냅샷 동기화

## 0.12.0

- 내부 저장소 스냅샷 동기화

## 0.11.0

- 내부 저장소 스냅샷 동기화

## 0.10.0

- 내부 저장소 스냅샷 동기화

## 0.9.1

- real phase 포털 기본 주소를 운영 중인 `bstage-portal.bstage.in`으로 바꾼다. 이전 값은 포털 개설 전 자리표시자라 `--phase real`의 `login`·`link`·`deploy`가 404로 실패했다.

## 0.9.0

- `bstage build`가 템플릿마다 `manifest.json`(`elementName`·`entry`·`sdkVersion`·`framework`·`bridgeProtocol`)을 다시 생성한다. `bridgeProtocol`은 번들에 실린 `@bstage-sdk/core`의 `package.json`에서 읽는다. 자세한 규칙은 docs/BUILD_SYSTEM.md "manifest.json".

## 0.8.8

- 내부 저장소 스냅샷 동기화

## 0.8.7

- 내부 저장소 스냅샷 동기화

## 0.8.6

- 에이전트 안내: `bstage-deploy`·`bstage-onboarding`·`bstage-migrate` 스킬에서 `bstage doctor` 설명을 실제 동작에 맞췄습니다.
  - `portal.status`가 `"error"`인 경우(진단 자체 실패)도 종료 코드 1이라는 점과 그때 할 일을 적었습니다. `reason`과 `placements[].error`를 읽고, 401·403이면 계정과 토큰 등급부터 확인합니다.
  - `--json` 없이 실행하면 스킬 자동 동기화가 돈다는 점을 적었습니다.
  - 종료 코드가 1이어도 JSON은 정상이라는 점을 적었습니다.
  - `npx @bstage-sdk/cli@latest ai update`로 갱신합니다.
- 문서: `GETTING_STARTED.md`와 `AI_TOOLKIT.md`를 고쳤습니다.
  - doctor 종료 코드. `--placement`에 맞는 배치가 없으면 2입니다.
  - 자동 동기화가 바꾸는 범위. `bstage ai doctor`의 0/2 종료 코드는 `bstage doctor`와 별개입니다.
  - 포털이 빌드 환경변수를 저장할 때 거부하는 조건.
  - 키를 재발급하면 APP ID도 바뀌므로 APP ID와 APP KEY를 둘 다 바꿔야 합니다.
- 문서: `MIGRATION.md` 머리말을 공개 버전 체계(모든 패키지가 같은 0.8.x 버전)에 맞게 정리했습니다. 옛 프로젝트에 남아 있던 `skills install` 안내는 `ai install`로 바꿨습니다.

## 0.8.5

- **`bstage doctor`가 포털 진단 자체에 실패하면 종료 코드 1로 끝납니다.** 배치 목록 조회 실패, 일부 배치 진단의 권한 부족(403)이나 서버 오류(5xx)로 `portal.status`가 `"error"`가 된 경우입니다. 전에는 `error` 항목이 없으면 0이라 CI나 에이전트가 진단을 못 끝낸 것을 "문제 없음"으로 읽을 수 있었습니다. 건너뜀(로그인·링크 없음)과 서버 미지원은 그대로 0입니다. 자세한 내용은 `docs/MIGRATION.md`의 `cli 0.8.5` 항목.
- 에이전트 안내: `AGENTS.md` 관리 영역(v17)과 `bstage-template` 스킬의 "BstageClient는 유저단 API만 지원" 안내를 고쳤습니다. 어드민 템플릿도 같은 클라이언트로 어드민 게이트웨이(`/gw`, 어드민 로그인 쿠키 + MANAGEMENT 키)를 부릅니다. `npx @bstage-sdk/cli@latest ai update`로 갱신합니다.
- 문서: `GETTING_STARTED.md`의 doctor 설명에 포털 진단 항목(화면과 맞지 않는 키 타입, 14일 안 만료 경고)을 더했습니다. 증상 표의 허용 Origin 행은 게이트웨이 코드가 내는 응답(`403 ORIGIN_NOT_ALLOWED`)으로 고쳤습니다. 사용자 레포에 관리용 키(`bsm_`)를 넣으면 포털이 저장을 거부한다는 안내도 추가했습니다.

## 0.8.4

- **`bstage doctor`가 포털 배치 진단을 함께 봅니다.** 로그인·링크된 디렉터리에서 이 레포의 배치마다 포털이 판정한 문제(게시·빌드·앱 키·환경변수)를 조치와 함께 "포털 진단" 절로 보여 주고, `--json`에 `portal` 필드를 더합니다. `--placement <id|경로|슬롯 id>`로 하나만 볼 수 있습니다. 포털 진단에 error 항목이 있으면 종료 코드 1로 끝납니다. 로그인·링크가 없거나 포털이 진단을 지원하지 않으면 그 절만 건너뜁니다. `bstage-deploy` 스킬도 배포 후 401·화면 이상이면 `bstage doctor --json`부터 보도록 안내합니다. 자세한 내용은 `docs/MIGRATION.md`의 `cli 0.8.4` 항목.
- 문서: 어드민 템플릿의 API 호출 안내를 현행으로 갱신했습니다. 어드민 게이트웨이가 열려 `BstageClient`가 그대로 어드민 API를 부릅니다(어드민 도메인의 `/gw`, 로그인 쿠키 + MANAGEMENT 키). `GETTING_STARTED.md` §8 "아직 안 되는 것" 절을 "API 호출" 절로 바꿨고, `API_REFERENCE.md` 지원 범위·`SDK_ARCHITECTURE.md`·`MIGRATION.md`의 "어드민 API 호출 경로는 없다" 서술을 정정했습니다.

## 0.8.3

- **sandbox 포털 기본 주소가 공개 주소 `bstage-portal.sandstage.in`으로 바뀌었다.** 예전 기본 주소는 사내망 전용이라 사외 환경에서 `bstage login`이 `ENOTFOUND`로 실패했다.
- 예전 주소로 저장된 `.bstage/project.json`·로그인 토큰·`BSTAGE_PORTAL_URL`·`--portal` 값은 새 주소로 바꿔 읽는다. 다시 `bstage link`·`bstage login` 하지 않아도 된다.
- 스킴 없이 준 포털 주소(예: `BSTAGE_PORTAL_URL=bstage-portal.sandstage.in`)는 https로 본다. 예전에는 `Invalid URL`로 실패했다.
- `AGENTS.md` 관리 영역(v16)과 `bstage-template` 스킬에서 "`createTemplate`의 `name`은 폴더명과 같아야 한다"는 문구를 고쳤다. `name`은 Custom Element 태그명이고 배포 경로는 폴더가 정한다. `npx @bstage-sdk/cli@latest ai update`로 갱신한다.

## 0.8.2

- **문서·예제·테스트에서 특정 스페이스 이름을 걷어냈다.** `configureBstageI18n` 의 `tier` 예시와 `--tier` 옵션 도움말이 실제 스페이스 이름을 열거하고 있었다. `tier` 는 자유 문자열이고 값은 스페이스마다 다르므로, 예시는 `'my-tier'` 플레이스홀더를 쓰고 그 스페이스의 값은 운영자에게 확인하라고 안내한다. 바뀐 자리는 `docs/I18N.md`, `@bstage-sdk/core` 의 `configureBstageI18n` JSDoc 과 테스트 픽스처, `@bstage-sdk/cli` 의 `--tier` 도움말이다. **타입·동작 변경은 없다** — 지금 쓰고 있는 `tier` 값은 그대로 동작한다.

## 0.8.1

- 모든 패키지의 버전을 0.8.1로 올렸다. 코드 변경은 없고 내용은 0.7.0·0.8.0과 같다.
- `@bstage-sdk/core`·`@bstage-sdk/design`의 0.7.0·0.8.0은 빌드 산출물(`dist`) 없이 npm에 올라가 쓸 수 없다. 나머지 패키지의 0.7.0·0.8.0은 배포되지 않았다. `bstage placement create`를 담은 첫 정상 공개 배포는 0.8.1이다(0.7.0 항목 참고).

## 0.8.0

- 모든 패키지의 버전을 0.8.0으로 올렸다. 코드 변경은 없고 내용은 0.7.0과 같다.
- 0.7.0은 npm에 배포되지 않았다. `bstage placement create`를 담은 첫 공개 배포는 0.8.0이다(0.7.0 항목 참고).

## 0.7.0

- **페이지 배치를 CLI로 만든다 — `bstage placement create`.** 이 레포의 빌드 산출물 하나를 페이지(PAGE) 배치로 만든다. 조직·스테이지·레포·surface는 `bstage link`로 만든 연결 정보를 따르고, `--template`은 sdk는 `src/pages/{이름}`, liquid는 `public/{user|admin}/{이름}`의 `{이름}`이다. `--path`를 생략하면 `/{이름}`이다.
- **빌드가 없어도 된다.** 포털은 레포를 연결해도 스스로 빌드하지 않는다. 이 레포의 최신 성공 빌드에 그 산출물이 없으면(첫 빌드 전 포함) push된 기본 브랜치 HEAD로 빌드부터 하고, 끝나면 배치를 만든다. `--build`는 성공 빌드가 있어도 새로 빌드한다.
- **다시 실행해도 안전하다.** 같은 경로에 이 레포·같은 산출물의 배치가 이미 있으면 만들지 않고 성공(`unchanged`)으로 끝난다. 같은 경로를 다른 배치가 쓰고 있으면 빌드하기 전에 종료 코드 4로 멈춘다.
- 만든 배치는 아직 라이브가 아니다. `bstage deploy`로 적용한다. `--json` 출력은 `deploy`와 같은 요약(`changed`·`unchanged`·`conflicts`·`failed`)에 `placement`·`build`·`next`(다음에 실행할 명령)를 더한 객체 하나다.
- **토큰 등급은 `deploy`**이고, 사용자는 스테이지 관리자 이상이어야 한다(포털 화면에서 배치를 만들 때와 같은 권한). 위젯(SLOT) 배치와 배치 삭제는 계속 포털 화면에서 한다.
- 배치가 0건일 때 `bstage list`·`bstage deploy`의 안내가 이 명령을 가리킨다. `bstage-deploy`·`bstage-onboarding`·`bstage-liquid` 스킬과 `AGENTS.md` 관리 영역(v15)도 "레포 연결만 포털 화면 → `placement create` → `deploy`" 흐름으로 바뀌었다. `npx @bstage-sdk/cli@latest ai update`로 갱신한다.

## 0.6.2

- **React 템플릿 작성 스킬(`bstage-template`)에 혼합 레포 예약 이름 규칙을 넣었다.** liquid 템플릿이 함께 있는 레포에서 `src/pages/user`·`src/pages/admin` 페이지를 만들 수 없다는 것과 그 이유를 함정·금지 항목으로 적는다. 지금까지 이 규칙은 liquid 쪽 스킬과 `AGENTS.md` 혼합 본문에만 있어서, 정작 React 페이지를 만드는 쪽이 읽는 문서에는 없었다. liquid가 아직 없는 레포에도 해당된다 — 나중에 liquid를 추가하면 그때 막히므로 처음부터 다른 이름을 쓴다. `npx @bstage-sdk/cli@latest ai update`로 갱신한다.

## 0.6.1

- **레포 종류가 바뀐 뒤에도 `AGENTS.md` 관리 영역이 옛 본문으로 남던 것을 고쳤다.** sdk 레포에 liquid 템플릿을 더해 혼합이 되면 관리 영역 마커 버전은 그대로라, 예전에는 옛 sdk 본문이 "최신"으로 남아 에이전트가 liquid 규칙을 읽지 못했다. 이제 `bstage ai install`·`update`는 본문을 현재 종류의 렌더 결과와 비교해 다르면 갱신하고(자유 영역은 보존, 사유를 한 줄로 알린다), `bstage doctor`는 같은 기준으로 "관리 영역이 오래됨"으로 보고한다. sdk ↔ liquid 전환에도 같이 적용된다.
- **관리 영역이 이 CLI보다 새 버전이면 하향임을 알린다.** 프로젝트에 고정된 옛 CLI로 `ai install`·`update`·`doctor`를 돌리면 새 CLI가 놓은 관리 영역을 옛 본문으로 되돌리게 되는데, 그 사실을 분명히 알리고 최신 CLI로 다시 실행하라고 안내한다(스킬의 하향 안내와 같은 규칙). 덮어쓰기 자체를 막지는 않는다 — 마커의 버전은 파일 안의 자기선언 값이라 그것으로 막으면 높은 버전을 적은 임의 본문이 그 자리에 영구히 남는다.

## 0.6.0

- **sdk 템플릿과 liquid 템플릿이 한 레포에 있는 혼합 레포를 지원한다.** 전에는 두 종류의 템플릿 파일이 함께 있으면 `bstage build`·`dev`·`deploy`·`ai install`이 종료 코드 2로 멈췄다. 이제 포털이 sdk 템플릿을 빌드한 뒤 liquid 템플릿을 함께 패키징하고, 산출물 항목마다 종류를 따로 보므로 한 레포에서 둘을 함께 배포할 수 있다.
- **`bstage build`(혼합 레포)** — sdk 엔트리만 번들하고 liquid는 검증만 한다. `dist/`에 liquid는 들어가지 않는다(포털이 push된 커밋의 `public/{user|admin}/`에서 그대로 패키징한다). 검증 오류가 있으면 번들하지 않고 종료 코드 2. `--json`은 `{ "kind": "mixed", "issues", "sdk": { "templates", "outputs" }, "liquid": { "templates" } }` 객체 하나를 stdout에 쓰고 진행 로그는 stderr로 보낸다.
- **예약 이름** — 혼합 레포에서 `src/pages/user/…`·`src/pages/admin/…` 페이지는 만들 수 없다(대소문자 무시 — `User`도 같다). 산출물이 `dist/{user|admin}/…`로 나가 liquid 산출물 자리와 겹치고, 같은 디렉터리에 `template.js`와 `template.liquid`가 함께 있으면 포털이 sdk로만 판정해 liquid가 조용히 사라지기 때문이다. `bstage build`와 포털 빌더가 모두 여기서 막는다. 위젯(`src/slots`)은 해당 없다.
- **`bstage deploy`(혼합 레포)** — 막지 않고 안내 한 줄을 낸다. 위젯(SLOT) 배치 사전점검은 liquid 전용 레포에서만 하고, 혼합 레포의 항목별 판정(liquid 항목에 SLOT을 걸면 400)은 포털이 한다.
- **`bstage dev --kind <sdk|liquid>`** — 혼합 레포에서 어느 프리뷰를 띄울지 고른다. 기본은 sdk(Vite)이고 시작할 때 liquid 프리뷰 방법을 안내한다. 두 서버를 함께 띄우지 않는다. 단일 종류 레포에서 판정과 어긋난 값은 종료 코드 2.
- **liquid 검증기**(`bstage build`·`bstage doctor`의 liquid 절)는 sdk와 섞인 것을 더 이상 error로 보고하지 않는다.
- **`bstage build`(sdk 레포)** — `public/User/…`처럼 규약 밖 자리의 `.liquid`가 있으면 경고를 낸다. 포털이 그 파일을 패키징하지 않는다는 사실이 배포 뒤가 아니라 빌드 시점에 드러난다.
- **`bstage ai install`·`update`·`doctor`(혼합 레포)** — 스킬은 sdk 세트와 liquid 세트의 합집합(`bstage-template`·`bstage-liquid`·`bstage-onboarding`·`bstage-deploy`·`bstage-migrate`)을 설치하고, `AGENTS.md` 관리 영역은 두 구조와 혼합 규칙(어느 방식으로 만들지 · 예약 이름 · `bstage build`·`dev --kind` 동작)을 담은 **혼합 본문**이 된다. `mixed`는 판정으로만 나오고 `--kind`로 지정하는 값이 아니다 — 혼합 레포에 `--kind sdk|liquid`를 주면 판정과 어긋나 멈춘다.
- **`AGENTS.md` 관리 영역 v14** — liquid 본문의 "sdk와 섞지 않는다"가 공존 규칙으로 바뀌었다. `bstage-onboarding`·`bstage-liquid` 스킬의 "한 레포에 한 방식만" 문구도 같은 규칙(예약 이름 · `dev --kind liquid`)으로 바뀌었다. `npx @bstage-sdk/cli@latest ai update`로 갱신한다.
- **`bstage doctor`(혼합 레포)** — 스킬 검사를 건너뛰지 않고 두 세트를 모두 보며, liquid 검증 결과도 함께 낸다. `--json`의 `skillsSkipped`는 항상 `false`다(필드는 비파괴적으로 남긴다). 레거시·구버전 `AGENTS.md`에 대해 돌려주는 관리 블록은 레포 종류(sdk·liquid·혼합)의 본문으로 렌더한다 — 전에는 liquid 레포에도 sdk 본문이 나갔다.
- **`bstage doctor`의 `AGENTS.md` 정체성 값 정제** — 기존 파일에서 읽은 스페이스·레포 이름을 `bstage ai install`과 같은 규칙으로 정제한다. 훼손된 파일이 관리 영역 마커를 품은 값으로 관리 블록을 오염시키는 경로를 닫았다.
- **포털 빌더도 함께 갱신된다.** 갱신 전 포털은 혼합 레포에서 liquid만 패키징하므로, 포털 반영 공지 뒤에 혼합 레포를 배포한다. 옛 CLI(이 버전 미만)로는 혼합 레포의 `bstage build`가 종료 코드 2로 끝나며 포털 빌드 로그가 그 사실을 안내한다.

## 0.5.0

- **`bstage ai install|update|doctor` 추가, `bstage skills install`은 deprecated 별칭.** 스킬만이 아니라 `AGENTS.md`·`CLAUDE.md`·pre-commit 시크릿 가드까지 다루게 되어 이름을 바꿨다. 별칭은 경고 후 `ai install`을 그대로 수행하며 다음 릴리즈에서 제거된다. 설치되는 콘텐츠는 새 패키지 `@bstage-sdk/ai-toolkit`이 들고 있다.
- **프로젝트 종류(`sdk`·`liquid`) 판정.** 레포의 파일 구조로 판정해(포털 빌더와 같은 규칙) 그 종류의 자산만 설치한다. 판정이 안 되는 빈 레포에서는 `--kind sdk`·`--kind liquid`로 지정한다. 두 종류가 섞여 있으면 포털이 빌드하지 못하므로 종료 코드 2로 멈춘다.
- **`bstage init --kind liquid`** — liquid 템플릿 레포를 스캐폴드한다. React·Vite 없이 cli 하나만 의존한다.
- **`bstage dev`가 liquid 레포를 지원한다** — Vite 대신 liquidjs 로컬 프리뷰(템플릿 목록·데이터 렌더·정적 파일·자동 리로드). 루프백에만 바인딩하고 템플릿 디렉터리 밖을 가리키는 경로는 차단한다. 규약 밖 `.liquid` 파일이 있으면 시작 전에 경고한다.
- **`bstage build`가 liquid 레포에서는 검증만 수행한다** — 파스 오류·규약 밖 파일·폴더명·데이터 파일을 확인하고, 오류가 있으면 종료 코드 2. 포털이 파일을 그대로 패키징하므로 빌드 산출물은 만들지 않는다. 빌드할 대상을 찾지 못할 때도 종료 코드 2다(이전에는 1).
- **`bstage doctor`에 liquid 진단 절과 스킬 설치 상태 점검이 추가됐다.** `--json` 출력에 `skillsSkipped` 필드가 붙었다(비파괴적 추가).
- **liquid 에셋 안내 정정.** 레포에 두고 상대 경로로 참조하라는 안내를 걷어냈다. 렌더된 HTML이 스페이스 도메인 페이지에 주입되므로 상대 경로는 배포 후 깨진다(로컬 프리뷰는 반대로 동작한다). 포털 미디어에 올려 받은 URL을 절대 주소로 쓴다.
- **liquid 파셜(`{% render %}`·`{% include %}`)은 배포에서 동작하지 않는다.** 배포 뷰어의 엔진이 레포의 파일을 찾지 못해 그 자리를 빈 문자열로 렌더한다(로컬 프리뷰는 반대로 동작한다). 문서·스킬·`AGENTS.md`가 그렇게 안내하고 `bstage build`가 파셜 태그를 경고로 짚는다.
- **liquid 데이터 계약 명시.** 플랫폼이 유저 화면에 넣는 최상위 값 다섯 개(`lounges`·`stories`·`contentSections`·`latestContents`·`shopCategories`)를 스킬·`AGENTS.md`·문서에 적고, 스캐폴드 `data.json`과 첫 템플릿도 그 이름을 쓴다. 어드민 스캐폴드는 계약이 확인되지 않아 빈 샘플로 둔다.
- **pre-commit 시크릿 가드 보강.** 포털 CLI 토큰 형태를 잡고, 크기 때문에 읽지 못한 파일을 검사 없이 통과시키던 것을 막으며(읽지 못하면 차단), NUL 바이트가 든 파일도 훑고, `.env.{phase}`의 SECRET·TOKEN·PASSWORD 계열 키에 실제 값이 있으면 차단한다. 알림에 값의 앞부분을 드러내지 않는다(길이만). `.env.example` 계열은 값 검사에서 제외하되 키·토큰 검사는 그대로 받는다.
- **가드 줄은 정본 자리·정본 형태만 인정한다.** shebang 다음 첫 줄의 `node .husky/check-secrets.mjs || exit 1` 이 아니면 `ai install`·`update`가 그 줄을 지우고 정본 자리에 다시 넣는다(훅의 나머지 내용은 보존). 셸 제어 흐름은 정규식으로 판정할 수 없어 "애매하면 다시 넣는" 쪽으로 정했다.
- **SDK 소유 파일 쓰기·권한 변경이 링크를 따라가지 않는다.** 대상과 경로 중간 디렉터리를 realpath로 검사하고, 여는 순간 `O_NOFOLLOW`로 심볼릭 링크를 거부하며, 하드 링크가 걸렸거나 일반 파일이 아니면(디렉터리·FIFO) 손대지 않는다. 기존 파일의 느슨한 권한도 함께 바로잡는다.
- **손으로 고친 `SKILL.md`는 `.bak`으로 남기고 되돌린다.** 프로젝트 고유 규칙은 `AGENTS.md` 자유 영역에 적는다.
- **프로젝트에 고정된 옛 CLI로 실행하면 하향임을 알린다.** 설치본이 더 새 버전이면 그 사실을 분명히 알리고 최신 CLI로 다시 실행하라고 안내한다. 파일 안의 버전 표기로 덮어쓰기를 막지는 않는다 — 그 값은 누구나 적을 수 있어 가드·스킬을 영구히 바꿔치기하는 데 쓰일 수 있다.
- `bstage docs`는 문서를 못 찾으면 종료 코드 2로 끝난다(이전에는 0).
- liquid 파일이 전부 규약 밖 경로에 있을 때 sdk 기준 오류가 나던 것을 실재 파일을 짚는 메시지로 바꿨다.
- `bstage ai doctor`의 레거시 `AGENTS.md` 안내가 빠져나갈 수 없는 문구였던 것을 reconcile 경로로 바꿨다.
- `bstage link`가 저장된 토큰의 스테이지 스코프로 후보를 좁힌다. 조직 전체 토큰이거나 스코프 정보가 없으면 예전처럼 전부 보여 준다.
- 스캐폴드 README의 배포 절을 포털 빌드·`bstage deploy` 흐름으로 고쳤다(옛 워크플로 트리거 안내 제거).
- 문서: `AI_TOOLKIT.md`·`LIQUID.md` 신설.

## 0.4.1

- `@bstage-sdk/core` 0.4.1 재핀. 0.4.0 배포물의 슬롯 카탈로그 누락 수정에 따른 의존 갱신이며 이 패키지의 코드 변경은 없다.

## 0.4.0

- `@bstage-sdk/core` 버전업 반영(어드민 목록 화면 v2 슬롯 자리 추가) — cli 자체 변경 없음

## 0.3.0

- **앱 키 이름 정리 — `appSecret` → `appKey`, `VITE_BSTAGE_APP_SECRET` → `VITE_BSTAGE_APP_KEY`.** 포털 화면(APP KEY)·게이트웨이 헤더(`X-BSTAGE-APP-KEY`)와 같은 값을 SDK만 secret이라 불렀다. 이 값은 `VITE_` 환경변수로 번들에 평문으로 실려 브라우저에서 보이는 값이고 비밀값이 아니다.
  - `BstageConfig.appKey`가 정본. `appSecret`은 deprecated 별칭으로 그대로 동작한다(둘 다 주면 `appKey` 우선). **별칭은 0.4.0에서 제거된다.**
  - `bstage init` 스캐폴드(`.env`·`.env.example`·`client.ts`·`vite-env.d.ts`)는 새 이름을 쓴다.
  - `bstage build`와 `bstageDevPlugin`이 `VITE_BSTAGE_APP_KEY`·`VITE_BSTAGE_APP_SECRET` 중 한쪽만 있으면 다른 이름으로도 같은 값이 읽히게 이어 붙인다 — 기존 `client.ts`를 고치지 않아도 `.env`만 새 이름으로 바꿀 수 있고, 반대도 된다.
  - 빌드 시 인증 값 점검도 두 이름을 한 값으로 본다(소스가 읽는 이름의 값 우선).
  - 앱 키가 없으면 `X-BSTAGE-APP-KEY` 헤더에 `"undefined"` 문자열을 실는 대신 헤더를 생략하고 콘솔 경고를 낸다.
  - 옮기는 방법은 `docs/MIGRATION.md`의 `core 0.3.0 · cli 0.3.0` 항목 참고.

## 0.2.0

- 포털 명령 추가: `bstage login`(브라우저 승인 코드 방식) · `logout` · `whoami` · `link` · `list` · `logs` · `deploy` · `rollback` · `publish`. 포털에서 발급한 개인 토큰으로 인증하며, 토큰은 포털 주소·조직별로 사용자 설정 디렉터리에 저장된다. 자세한 사용법은 `docs/GETTING_STARTED.md` 9절.
- CI 용도로 `BSTAGE_TOKEN` 환경변수와 `--json`/`--yes` 옵션을 지원한다.

