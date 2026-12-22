import { isValidNonce, isValidSession } from '../protocol/session.js'
import { bridgeRuntime } from '../frame/runtime.js'
import { createBridgeFetch } from '../frame/createBridgeFetch.js'
import { installDirectFetch } from '../frame/directFetch.js'
import { installServiceGuard } from '../frame/serviceGuard.js'
import { installErrorReport } from '../frame/errorReport.js'
import {
  REPORT_COUNT_MAX,
  REPORT_FRAME_MAX_LENGTH,
  REPORT_MAX_FRAMES,
  REPORT_MESSAGE_MAX_LENGTH,
  REPORTS_PER_SESSION,
  STAGE_COLOR_MAX_LENGTH,
  STAGE_COLOR_PATTERN,
  STAGE_COLOR_VARS,
} from '../protocol/messages.js'
import { escapeHtml, toScriptLiteral } from './escape.js'
import { normalizeExactOrigin } from '../host/policy.js'
import { renderFrameCss } from '@bstage-sdk/design/user'

/**
 * 프레임 문서에 깔 디자인 토큰 CSS. 토큰(`var(--user-*)`)은 이름만 참조하고 inline 배치는 호스트 `:root`에서
 * 값을 상속하는데, srcdoc 프레임은 별도 문서라 상속되지 않는다. 값은 호스트와 같은 원본에서 생성된다.
 * 다크는 OS 설정이 아니라 호스트 테마(부트스트랩이 init·theme 이벤트로 `html.dark`를 토글)를 따른다.
 */
const FRAME_TOKEN_CSS = renderFrameCss()

export interface CreateSrcdocOptions {
  /** 부트스트랩 스크립트 CSP nonce(`createNonce()`). */
  readonly nonce: string
  /** 프레임 세션(`createSession()`). */
  readonly session: string
  /** 호스트 페이지 origin. 프레임 → 호스트 postMessage의 targetOrigin. */
  readonly hostOrigin: string
  /** 템플릿 번들 CDN origin. CSP script·style·img·font·media 허용 대상. */
  readonly assetOrigin: string
  /** 템플릿 엔트리 스크립트 URL. origin이 assetOrigin이어야 한다. */
  readonly entryUrl: string
  /** 템플릿이 등록하는 custom element 이름. */
  readonly elementName: string
  /** 문서 제목(placement 이름). */
  readonly title: string
  /**
   * 템플릿이 이미지·미디어를 불러올 추가 origin(정확한 https origin, 최대 `MAX_MEDIA_ORIGINS`개).
   * CSP img-src·media-src에만 더해진다. 잘못된 항목이 하나라도 있으면 TypeError.
   */
  readonly mediaOrigins?: readonly string[]
  /**
   * `true`면 CSP img-src에 `https:`를 더해 모든 https 이미지(외부 썸네일 등)를 연다. media-src·font-src는 그대로.
   * 프레임은 이미 `connect-src https:`로 임의 https에 요청할 수 있으므로 새 유출 경로는 생기지 않는다. 기본 `false`.
   */
  readonly imagesAnyHttps?: boolean
  /**
   * 템플릿이 `<iframe>`으로 임베드할 수 있는 origin(정확한 https origin, 최대 `MAX_FRAME_ORIGINS`개).
   * CSP frame-src에만 실린다. 기본은 `'none'`. 임베드 프레임은 격리 프레임의 sandbox(`allow-same-origin` 없음)를
   * 물려받으므로 출처·저장소가 필요한 플레이어(예: YouTube)는 열어도 동작하지 않는다.
   */
  readonly frameOrigins?: readonly string[]
  /**
   * 엔트리 script의 `crossOrigin`. `'anonymous'`만 받는다(그 밖의 값은 TypeError). 주면 교차 origin 번들의
   * 에러가 "Script error."로 가려지지 않고 메시지·스택이 보인다 — 대신 assetOrigin이 CORS
   * (`Access-Control-Allow-Origin`)로 응답해야 하며, 아니면 엔트리 로드 자체가 실패한다. 기본은 속성 없음.
   */
  readonly crossOrigin?: 'anonymous'
  /**
   * 템플릿 웹폰트 스타일시트 URL(최대 `MAX_FONT_STYLESHEETS`개). 플랫폼이 카탈로그 폰트를 assetOrigin에 미러링한
   * `fonts.css`만 받는다 — origin이 assetOrigin이고 userinfo·쿼리·프래그먼트가 없으며 경로가
   * `…/_webfonts/v1/<slug>/<rev>/fonts.css` 모양이어야 한다(퍼센트 인코딩 불가). 같은 주소는 한 번만 싣는다.
   * 주어진 순서대로 `<link rel="stylesheet">`로 CSP meta 바로 뒤에 실린다(crossorigin 속성 없음). CSP는 바뀌지 않는다
   * (style-src·font-src가 이미 assetOrigin을 연다). 잘못된 항목이 하나라도 있으면 TypeError.
   */
  readonly fontStylesheets?: readonly string[]
}

/** mediaOrigins 최대 개수. */
export const MAX_MEDIA_ORIGINS = 20

/** frameOrigins 최대 개수. */
export const MAX_FRAME_ORIGINS = 10

/** fontStylesheets 최대 개수(템플릿 `fonts.json` 상한과 같다). */
export const MAX_FONT_STYLESHEETS = 4

/**
 * 미러링한 웹폰트 스타일시트 경로 — `…/_webfonts/v1/<slug>/<rev>/fonts.css`. 앞 구간은 assetOrigin의 접두(예:
 * `/3pp-templates`)라 자유지만 각 구간은 퍼센트 인코딩·백슬래시 없는 평범한 이름이어야 한다.
 */
const WEBFONTS_PATH_RE =
  /^(?:\/[A-Za-z0-9_-][A-Za-z0-9._-]*)*\/_webfonts\/v1\/[a-z0-9]+(?:-[a-z0-9]+)*\/[1-9][0-9]{0,5}\/fonts\.css$/

/** `buildFrameCsp`의 선택 옵션(`createSrcdoc`의 같은 이름 옵션). */
export interface FrameCspOptions {
  readonly imagesAnyHttps?: boolean
  readonly frameOrigins?: readonly string[]
}

/**
 * 에러 보고 묶음 대기(ms) — 첫 발생 뒤 이만큼 기다리며 같은 fingerprint를 count로 묶어 한 번 보낸다.
 * 프로토콜에 정해지지 않은 값(구현 선택).
 */
export const REPORT_FLUSH_DELAY_MS = 1000

/** elementName 최대 길이. 정규식 앞에서 먼저 잘라 입력 크기를 고정한다. */
export const MAX_ELEMENT_NAME_LENGTH = 100

/**
 * custom element 이름 규칙(소문자 시작, 하이픈 포함, 안전 문자만).
 *
 * 첫 하이픈 앞 구간은 `-`를 빼서 첫 `-`의 위치가 하나로 정해지게 한다 — 같은 문자 클래스의 무한 반복 둘이
 * `-`를 사이에 두면(`[a-z0-9._-]*-[a-z0-9._-]*`) 실패 입력에서 분할점을 모두 시도해 이차 시간이 된다.
 * 받는 문자열 집합은 이전 식과 같다(`a-`·`a--b` 포함).
 */
const ELEMENT_NAME_RE = /^[a-z][a-z0-9._]*-[a-z0-9._-]*$/

function isValidElementName(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length <= MAX_ELEMENT_NAME_LENGTH &&
    ELEMENT_NAME_RE.test(value)
  )
}

/**
 * `scheme://host[:port]` 정확한 origin인지(경로·쿼리·userinfo 없음, 호스트에 `*`·`;` 등 없음).
 * CSP 소스로 들어가므로 와일드카드·지시어 구분자가 섞이면 정책이 넓어진다.
 */
function assertOrigin(label: string, value: string): string {
  const origin = normalizeExactOrigin(value, ['https:', 'http:'])
  if (!origin) throw new TypeError(`[bstage-bridge] ${label}는 정확한 origin이어야 합니다`)
  return origin
}

function assertEntryUrl(entryUrl: string, assetOrigin: string): string {
  let parsed: URL
  try {
    parsed = new URL(entryUrl)
  } catch {
    throw new TypeError('[bstage-bridge] entryUrl이 URL이 아닙니다')
  }
  if (parsed.origin !== assetOrigin || parsed.username || parsed.password) {
    throw new TypeError('[bstage-bridge] entryUrl은 assetOrigin에 있어야 합니다')
  }
  return parsed.href
}

/**
 * CSP 소스 origin 목록을 검증한다 — 정확한 https origin만(경로·쿼리·userinfo·와일드카드·대문자 호스트 거절),
 * 최대 `max`개, 중복 제거. 조용히 버리지 않고 하나라도 틀리면 던진다
 * (CSP 소스로 들어가므로 잘못된 값이 정책을 넓히거나 지시어를 끊으면 안 된다).
 */
function normalizeHttpsOrigins(label: string, value: unknown, max: number): readonly string[] {
  if (value === undefined) return Object.freeze([])
  if (!Array.isArray(value)) {
    throw new TypeError(`[bstage-bridge] ${label}는 배열이어야 합니다`)
  }
  if (value.length > max) {
    throw new TypeError(`[bstage-bridge] ${label}는 최대 ${max}개입니다`)
  }
  const origins = value.map((o: unknown) => {
    const origin = normalizeExactOrigin(o, ['https:'])
    if (!origin) {
      throw new TypeError(`[bstage-bridge] ${label} 항목은 정확한 https origin이어야 합니다`)
    }
    return origin
  })
  return Object.freeze([...new Set(origins)])
}

function normalizeMediaOrigins(value: unknown): readonly string[] {
  return normalizeHttpsOrigins('mediaOrigins', value, MAX_MEDIA_ORIGINS)
}

function normalizeFrameOrigins(value: unknown): readonly string[] {
  return normalizeHttpsOrigins('frameOrigins', value, MAX_FRAME_ORIGINS)
}

/**
 * 웹폰트 스타일시트 URL 목록을 검증한다 — assetOrigin의 `…/_webfonts/v1/<slug>/<rev>/fonts.css`만, userinfo 없음,
 * 최대 `MAX_FONT_STYLESHEETS`개. 조용히 버리지 않고 하나라도 틀리면 던진다. 순서는 그대로 둔다.
 */
function normalizeFontStylesheets(value: unknown, assetOrigin: string): readonly string[] {
  if (value === undefined) return Object.freeze([])
  if (!Array.isArray(value)) {
    throw new TypeError('[bstage-bridge] fontStylesheets는 배열이어야 합니다')
  }
  if (value.length > MAX_FONT_STYLESHEETS) {
    throw new TypeError(`[bstage-bridge] fontStylesheets는 최대 ${MAX_FONT_STYLESHEETS}개입니다`)
  }
  // 같은 주소가 두 번 오면 한 번만 싣는다(첫 위치 유지).
  const hrefs = value.map((item: unknown) => assertFontStylesheet(item, assetOrigin))
  return Object.freeze(hrefs.filter((href, i) => hrefs.indexOf(href) === i))
}

function assertFontStylesheet(value: unknown, assetOrigin: string): string {
  if (typeof value !== 'string') {
    throw new TypeError('[bstage-bridge] fontStylesheets 항목은 문자열이어야 합니다')
  }
  let parsed: URL
  try {
    parsed = new URL(value)
  } catch {
    throw new TypeError('[bstage-bridge] fontStylesheets 항목이 URL이 아닙니다')
  }
  if (parsed.origin !== assetOrigin || parsed.username || parsed.password) {
    throw new TypeError('[bstage-bridge] fontStylesheets 항목은 assetOrigin에 있어야 합니다')
  }
  if (parsed.search || parsed.hash || !WEBFONTS_PATH_RE.test(parsed.pathname)) {
    throw new TypeError(
      '[bstage-bridge] fontStylesheets 항목은 …/_webfonts/v1/<slug>/<rev>/fonts.css여야 합니다(쿼리·프래그먼트 없음)',
    )
  }
  return parsed.href
}

function normalizeImagesAnyHttps(value: unknown): boolean {
  if (value === undefined) return false
  if (typeof value !== 'boolean') {
    throw new TypeError('[bstage-bridge] imagesAnyHttps는 불리언이어야 합니다')
  }
  return value
}

/**
 * 브리지 프로토콜 CSP. 값은 이스케이프 전 원문(호출자가 속성에 넣을 때 이스케이프).
 *
 * connect-src는 항상 `https: wss:`다(프레임 네트워크 규칙, README "프레임 네트워크") — 토큰이 필요한 API는
 * 부트스트랩의 `__bstage_fetch__`가 브리지로 보내고, 그 밖의 https API는 템플릿이 직접 부른다. 평문(`http:`·`ws:`)은 열지 않는다.
 *
 * 기본은 img-src·media-src에 맨 `https:`를 두지 않고 `mediaOrigins`로 정확한 origin만 연다. 호스트가
 * `imagesAnyHttps`를 켜면 img-src에만 `https:`를 더한다(connect-src가 이미 `https:`라 유출 경로가 늘지 않는다).
 * frame-src는 기본 `'none'`이고 `frameOrigins`로 정확한 https origin만 연다.
 *
 * @throws TypeError mediaOrigins·options가 형식에 맞지 않을 때
 */
export function buildFrameCsp(
  nonce: string,
  assetOrigin: string,
  mediaOrigins: readonly string[] = [],
  options: FrameCspOptions = {},
): string {
  const media = [assetOrigin, ...normalizeMediaOrigins(mediaOrigins)].join(' ')
  const images = normalizeImagesAnyHttps(options.imagesAnyHttps) ? `${media} https:` : media
  const frames = normalizeFrameOrigins(options.frameOrigins)
  const frameSrc = frames.length > 0 ? frames.join(' ') : "'none'"
  return [
    "default-src 'none'",
    `script-src 'nonce-${nonce}' ${assetOrigin}`,
    `style-src 'unsafe-inline' ${assetOrigin}`,
    `img-src ${images} data: blob:`,
    `font-src ${assetOrigin} data:`,
    `media-src ${media} blob:`,
    'connect-src https: wss:',
    `frame-src ${frameSrc}`,
    "form-action 'none'",
    "base-uri 'none'",
  ].join('; ')
}

/**
 * 부트스트랩 본문 — 런타임·에러 수집기 설치 → init 대기 → 엔트리 로드 → custom element 마운트 → 높이 보고.
 *
 * 엔트리는 **init을 받은 뒤** 로드한다. 그래야 템플릿 모듈 최상단에서 만든 `BstageClient`가
 * init의 `gatewayBase`로 baseUrl을 정하고, 첫 렌더의 locale이 init 값이 된다.
 */
function bootstrapScript(o: {
  session: string
  hostOrigin: string
  entryUrl: string
  elementName: string
  crossOrigin?: 'anonymous'
}): string {
  return [
    '(function () {',
    '"use strict";',
    `var SESSION = ${toScriptLiteral(o.session)};`,
    `var HOST_ORIGIN = ${toScriptLiteral(o.hostOrigin)};`,
    `var ENTRY_URL = ${toScriptLiteral(o.entryUrl)};`,
    `var ELEMENT_NAME = ${toScriptLiteral(o.elementName)};`,
    `var bridgeRuntime = ${bridgeRuntime.toString()};`,
    `var createBridgeFetch = ${createBridgeFetch.toString()};`,
    'var client = bridgeRuntime(globalThis, createBridgeFetch, { session: SESSION, hostOrigin: HOST_ORIGIN });',
    // 라우터는 항상 심는다. ready.then이 엔트리 로드(아래 client.ready.then)보다 먼저 등록돼야 템플릿보다 먼저 스냅샷을 잡는다.
    `var installDirectFetch = ${installDirectFetch.toString()};`,
    'installDirectFetch(globalThis, client, { hostOrigin: HOST_ORIGIN });',
    // 일반 fetch·XHR·sendBeacon의 `/svc`를 막는다. 라우터가 원래 fetch를 잡은 뒤, 템플릿 로드 전에 설치한다.
    `var installServiceGuard = ${installServiceGuard.toString()};`,
    'installServiceGuard(globalThis, client, { hostOrigin: HOST_ORIGIN });',
    // 에러 수집기는 엔트리(템플릿)보다 먼저 리스너를 건다. 상한은 호스트 검증기와 같은 프로토콜 값이다.
    `var installErrorReport = ${installErrorReport.toString()};`,
    'var reportError = installErrorReport(globalThis, client, {',
    `  maxReports: ${REPORTS_PER_SESSION},`,
    `  maxMessageLength: ${REPORT_MESSAGE_MAX_LENGTH},`,
    `  maxFrames: ${REPORT_MAX_FRAMES},`,
    `  maxFrameLength: ${REPORT_FRAME_MAX_LENGTH},`,
    `  maxCount: ${REPORT_COUNT_MAX},`,
    `  flushDelayMs: ${REPORT_FLUSH_DELAY_MS}`,
    '});',
    // 호스트 테마를 프레임 문서에 반영한다(토큰 CSS의 `:root.dark`). 템플릿 코드보다 먼저 구독한다.
    // 스테이지 컬러는 플랫폼과 같은 이름의 변수로 `:root` 인라인 스타일에 깐다(토큰 `color.picker.*`가 이 변수를
    // 먼저 본다). theme는 전체 상태라 값이 없는 키는 지워 디자인 토큰 기본값으로 돌아가게 한다. 호스트가 검사해 보내지만
    // 프로토콜을 직접 말하는 호스트도 있을 수 있어 같은 규칙으로 한 번 더 본다.
    `var STAGE_COLOR_VARS = ${JSON.stringify(STAGE_COLOR_VARS)};`,
    `var STAGE_COLOR_RE = new RegExp(${JSON.stringify(STAGE_COLOR_PATTERN)});`,
    'function applyStageColors(colors) {',
    '  var style = document.documentElement && document.documentElement.style;',
    "  if (!style || typeof style.setProperty !== 'function') return;",
    "  var c = colors && typeof colors === 'object' ? colors : {};",
    '  Object.keys(STAGE_COLOR_VARS).forEach(function (key) {',
    "    var has = Object.prototype.hasOwnProperty.call(c, key) && typeof c[key] === 'string' &&",
    `      c[key].length <= ${STAGE_COLOR_MAX_LENGTH} && STAGE_COLOR_RE.test(c[key]);`,
    '    if (has) style.setProperty(STAGE_COLOR_VARS[key], c[key]);',
    '    else style.removeProperty(STAGE_COLOR_VARS[key]);',
    '  });',
    '}',
    'function applyTheme(theme) {',
    '  var root = document.documentElement;',
    "  if (!theme || typeof theme.dark !== 'boolean' || !root || !root.classList) return;",
    "  root.classList.toggle('dark', theme.dark);",
    '  applyStageColors(theme.colors);',
    '}',
    "client.on('theme', applyTheme);",
    'client.ready.then(function (init) { applyTheme(init && init.theme); }, function () {});',
    'var lastHeight = -1;',
    'var scheduled = false;',
    'function reportHeight() {',
    '  scheduled = false;',
    '  var h = Math.ceil(document.body.getBoundingClientRect().height);',
    '  if (h === lastHeight) return;',
    '  lastHeight = h;',
    "  client.request('resize', { height: h }).catch(function () {});",
    '}',
    'function scheduleHeight() {',
    '  if (scheduled) return;',
    '  scheduled = true;',
    '  requestAnimationFrame(reportHeight);',
    '}',
    'client.ready.then(function () {',
    "  var script = document.createElement('script');",
    // crossOrigin은 src보다 먼저 둔다(요청 모드가 src 대입 시점에 정해지는 브라우저가 있다). 주지 않으면 줄 자체가 없다.
    ...(o.crossOrigin === 'anonymous' ? ["  script.crossOrigin = 'anonymous';"] : []),
    '  script.src = ENTRY_URL;',
    '  script.onerror = function () {',
    "    client.request('log', { level: 'error', message: 'template entry failed to load' }).catch(function () {});",
    "    reportError('load', 'template entry failed to load', '');",
    '  };',
    '  document.head.appendChild(script);',
    '  customElements.whenDefined(ELEMENT_NAME).then(function () {',
    '    document.body.appendChild(document.createElement(ELEMENT_NAME));',
    "    if (typeof ResizeObserver === 'function') {",
    '      new ResizeObserver(scheduleHeight).observe(document.body);',
    '    }',
    '    scheduleHeight();',
    '  });',
    '}, function () {});',
    '})();',
  ].join('\n')
}

/**
 * 격리 프레임의 srcdoc 문서를 만든다. 모든 보간 값은 검증하고 문맥에 맞게 이스케이프한다
 * (HTML 속성·텍스트는 HTML 이스케이프, 스크립트 안은 JSON + `<`·`>`·`&` 유니코드 이스케이프).
 *
 * iframe 속성은 `IFRAME_ATTRIBUTES`(sandbox="allow-scripts" 등)를 쓴다.
 *
 * @throws TypeError 입력이 형식에 맞지 않을 때(잘못된 nonce·세션·origin·엔트리·요소 이름·mediaOrigins·imagesAnyHttps·frameOrigins·crossOrigin·fontStylesheets)
 */
export function createSrcdoc(options: CreateSrcdocOptions): string {
  const { nonce, session, title, elementName } = options
  if (!isValidNonce(nonce)) throw new TypeError('[bstage-bridge] nonce 형식이 잘못됐습니다')
  if (!isValidSession(session)) throw new TypeError('[bstage-bridge] session 형식이 잘못됐습니다')
  const hostOrigin = assertOrigin('hostOrigin', options.hostOrigin)
  const assetOrigin = assertOrigin('assetOrigin', options.assetOrigin)
  const entryUrl = assertEntryUrl(options.entryUrl, assetOrigin)
  if (!isValidElementName(elementName)) {
    throw new TypeError('[bstage-bridge] elementName이 custom element 이름이 아닙니다')
  }
  if (typeof title !== 'string') throw new TypeError('[bstage-bridge] title은 문자열이어야 합니다')
  const mediaOrigins = normalizeMediaOrigins(options.mediaOrigins)
  const imagesAnyHttps = normalizeImagesAnyHttps(options.imagesAnyHttps)
  const frameOrigins = normalizeFrameOrigins(options.frameOrigins)
  const { crossOrigin } = options
  if (crossOrigin !== undefined && crossOrigin !== 'anonymous') {
    throw new TypeError("[bstage-bridge] crossOrigin은 'anonymous'만 받습니다")
  }
  const fontStylesheets = normalizeFontStylesheets(options.fontStylesheets, assetOrigin)

  const csp = buildFrameCsp(nonce, assetOrigin, mediaOrigins, { imagesAnyHttps, frameOrigins })
  const script = bootstrapScript({ session, hostOrigin, entryUrl, elementName, crossOrigin })
  // 보간 값은 위에서 이스케이프했으므로, 걸린다면 런타임 소스(toString) 쪽 문제다 — 조용히 내보내지 않는다.
  if (/<\/script|<!--/i.test(script)) {
    throw new Error('[bstage-bridge] 부트스트랩 스크립트에 스크립트 종료 시퀀스가 있습니다')
  }
  // 토큰 CSS는 생성물이라 입력이 아니지만, `<style>`을 닫는 시퀀스가 섞이면 문서 구조가 바뀐다.
  // 모듈 로드 시점이 아니라 호출 시점에 던진다 — 로드 시점이면 host 엔트리 import 전체가 실패한다.
  if (/<\/style|<!--/i.test(FRAME_TOKEN_CSS)) {
    throw new Error('[bstage-bridge] 디자인 토큰 CSS에 스타일 종료 시퀀스가 있습니다')
  }

  return [
    '<!doctype html>',
    '<html>',
    '<head>',
    '<meta charset="utf-8">',
    `<meta http-equiv="Content-Security-Policy" content="${escapeHtml(csp)}">`,
    // 웹폰트 스타일시트는 CSP meta 뒤에 둬야 정책이 적용된다. 주지 않으면 줄 자체가 없다(이전 문서와 같다).
    ...fontStylesheets.map((href) => `<link rel="stylesheet" href="${escapeHtml(href)}">`),
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeHtml(title)}</title>`,
    // body 높이를 콘텐츠 높이로 잰다 — documentElement.scrollHeight는 뷰포트 이상이라 줄어들지 못한다.
    // flow-root는 자식 margin이 body 밖으로 접혀 나가 높이에서 빠지는 것을 막는다.
    `<style>${FRAME_TOKEN_CSS}</style>`,
    // 글자색·글꼴은 호스트와 같은 토큰(inline 배치가 상속받던 값). 배경은 투명 — 호스트 배경이 비친다.
    // color-scheme은 두지 않는다 — 호스트도 두지 않으며, 다르면 브라우저가 iframe 캔버스를 불투명하게 칠한다.
    '<style>html,body{margin:0;padding:0;background:transparent;height:auto}body{display:flow-root;color:var(--user-mode-text-primary);font-family:var(--user-font-family)}</style>',
    `<script nonce="${escapeHtml(nonce)}">\n${script}\n</script>`,
    '</head>',
    '<body></body>',
    '</html>',
  ].join('\n')
}
