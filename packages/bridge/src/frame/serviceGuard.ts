import type { BridgeInit } from '../protocol/messages.js'
import type { BridgeClient } from './types.js'

/** `installServiceGuard` 설정 — srcdoc 부트스트랩이 상수로 넘긴다. */
export interface ServiceGuardConfig {
  /** 호스트 페이지 origin(srcdoc에 심긴 값). */
  readonly hostOrigin: string
}

/** 가드가 바꾸는 전역의 최소 모양 — 테스트에서 가짜 창을 넘길 수 있게 한다. */
export interface ServiceGuardGlobal {
  fetch?: typeof globalThis.fetch
  URL?: typeof URL
  Request?: typeof Request
  XMLHttpRequest?: { prototype: { open: (...args: never[]) => void } }
  navigator?: { sendBeacon?: (url: string | URL, data?: BodyInit | null) => boolean }
  document?: { readonly baseURI?: string }
  console?: Pick<Console, 'warn'>
}

/**
 * 격리 프레임의 **일반** 네트워크 API(`fetch`·`XMLHttpRequest`·`navigator.sendBeacon`)가 호스트 origin의
 * `/svc`(플랫폼 내부 API)를 부르지 못하게 감싼다. `__bstage_fetch__`는 `installDirectFetch`가 따로 판정한다.
 *
 * 허용 여부는 호스트가 정한다: init `gatewayPrefixes`에 든 접두사(`/svc/`나 `/svc/shop/`) 아래는 막지 않는다.
 * 목록에 없는 `/svc` 경로는 막는다. 목록 자체를 싣지 않는 옛 호스트에서는 알 수 없으므로 종전대로 둔다.
 *
 * - `fetch` → `TypeError`로 reject, `XMLHttpRequest.open` → `TypeError`를 던짐, `sendBeacon` → `false`.
 * - 다른 origin의 `/svc`, 호스트 origin의 다른 경로는 건드리지 않는다.
 * - `/%73vc`·`//svc`·`/SVC`·`/svc;x`·`/gw/..%2fsvc`처럼 서버가 풀면 `/svc`가 되는 주소도 막는다.
 *
 * **보안 경계가 아니다.** 실수로 쓰는 것을 막고 `/gw`로 안내하는 장치다.
 *
 * **자기완결 함수다** — srcdoc에 `toString()`으로 심긴다(runtime.ts 주석 참고). `installDirectFetch`가 원래 `fetch`를
 * 잡은 **뒤에** 부른다.
 */
export function installServiceGuard(
  g: ServiceGuardGlobal,
  client: Pick<BridgeClient, 'ready'>,
  config: ServiceGuardConfig,
): void {
  const MESSAGE = 'bstage fetch: /svc is not allowed, use /gw'
  const NativeURL = g.URL
  // `url`은 템플릿이 하위 클래스나 defineProperty로 덮을 수 있다. 실제로 보낼 주소를 돌려주는 원래 접근자를 잡아 둔다.
  const requestProto = g.Request && g.Request.prototype
  const urlDescriptor = requestProto && Object.getOwnPropertyDescriptor(requestProto, 'url')
  const requestUrlOf = urlDescriptor && urlDescriptor.get
  const apply = Reflect.apply
  // init을 받기 전에는 막아 둔다. 템플릿은 init 뒤에 로드되므로 정상 요청이 여기 걸리지 않는다.
  let allowed: readonly string[] | null = []

  client.ready.then(function (init: BridgeInit) {
    const prefixes = (init as unknown as { gatewayPrefixes?: unknown }).gatewayPrefixes
    if (!Array.isArray(prefixes)) {
      allowed = null
      return
    }
    const copied: string[] = []
    for (let i = 0; i < prefixes.length; i += 1) {
      if (typeof prefixes[i] !== 'string') continue
      const prefix = prefixes[i].replace(/\/+$/, '').toLowerCase()
      // `/svc`를 콕 집은 접두사만 연다. `/`처럼 넓은 값이 `/svc`까지 여는 일을 막는다.
      if (prefix === '/svc' || prefix.slice(0, 5) === '/svc/') copied.push(prefix)
    }
    allowed = copied
  })

  function parse(input: string): URL | null {
    if (typeof NativeURL !== 'function') return null
    const base = g.document && g.document.baseURI
    // srcdoc의 상대 주소는 부모 문서 주소를 기준으로 풀린다. 쓸 수 없는 기준(about:srcdoc)이면 hostOrigin.
    const bases = base ? [base, config.hostOrigin] : [config.hostOrigin]
    for (let i = 0; i < bases.length; i += 1) {
      try {
        return new NativeURL(input, bases[i])
      } catch {
        // 다음 기준으로 다시 푼다.
      }
    }
    return null
  }

  function isBlockedPath(input: string): boolean {
    const url = parse(input)
    if (!url || url.origin !== config.hostOrigin) return false
    // 서버마다 인코딩을 푸는 횟수가 다르다. 원문부터 더 풀 것이 없을 때까지(풀 때마다 짧아져 반드시 끝난다) 단계마다
    // 판정해 하나라도 `/svc`면 막는다. 마지막 모양만 보면 `/svc/..%2fgw`처럼 풀고 나서 `/gw`가 되는 주소를 놓친다.
    let path = url.pathname
    let previous = ''
    while (path !== previous) {
      if (isServiceStage(path)) return true
      previous = path
      path = path.replace(/%([0-7][0-9a-f])/gi, function (_match, hex: string) {
        return String.fromCharCode(parseInt(hex, 16))
      })
    }
    return false
  }

  function isServiceStage(path: string): boolean {
    // 풀려나온 제어 문자·`?`·`#`은 서버마다 끊거나 지우는 방식이 다르다. 끊는 쪽('/')과 지우는 쪽('') 모두 본다.
    // eslint-disable-next-line no-control-regex
    const odd = /[\u0000-\u001f\u007f?#]/g
    return isServicePath(path.replace(odd, '/')) || isServicePath(path.replace(odd, ''))
  }

  /** 경로를 한 칸씩 따라가며, `..`로 되돌아가기 직전과 끝에서 호스트가 열지 않은 `/svc` 아래인지 본다. */
  function isServicePath(decoded: string): boolean {
    const segments = decoded.replace(/;[^\\/]*/g, '').split(/[\\/]+/)
    let current = ''
    for (let i = 0; i < segments.length; i += 1) {
      const segment = segments[i]
      if (segment === '..') {
        if (isClosedService(current)) return true
        current = current.slice(0, Math.max(current.lastIndexOf('/'), 0))
      } else if (segment !== '' && segment !== '.') {
        current += '/' + segment
      }
    }
    return isClosedService(current)
  }

  function isClosedService(path: string): boolean {
    const pathname = path.toLowerCase()
    if (pathname !== '/svc' && pathname.slice(0, 5) !== '/svc/') return false
    for (let i = 0; allowed && i < allowed.length; i += 1) {
      const prefix = allowed[i]
      if (pathname === prefix || pathname.slice(0, prefix.length + 1) === prefix + '/') return false
    }
    return true
  }

  /** Request면 실제로 보낼 주소, 아니면 null. 원래 접근자는 Request가 아닌 값에 던지므로 판별도 겸한다. */
  function requestUrl(input: unknown): string | null {
    if (!requestUrlOf || !input || typeof input !== 'object') return null
    try {
      return apply(requestUrlOf, input, []) as string
    } catch {
      return null
    }
  }

  function isBlocked(url: string): boolean {
    return allowed !== null && isBlockedPath(url)
  }

  // 전역이 이미 잠겨 있으면(브라우저 확장 등) 대입이 던진다. 부트스트랩을 멈추면 `/svc`와 무관한 템플릿까지 빈 화면이
  // 되므로 그 API만 포기하고 넘어간다.
  function install(patch: () => void): void {
    try {
      patch()
    } catch {
      // 이 API는 감싸지 못했다.
    }
  }

  install(function () {
    const nativeFetch = g.fetch
    if (typeof nativeFetch !== 'function') return
    g.fetch = function fetch(
      ...args: [input?: RequestInfo | URL, init?: RequestInit]
    ): Promise<Response> {
      try {
        if (args.length === 0) return apply(nativeFetch, g, args)
        // 문자열로 바꾼 값을 그대로 보낸다 — 판정한 주소와 보내는 주소가 달라지지 않게.
        let url = requestUrl(args[0])
        if (url === null) args[0] = url = String(args[0])
        if (isBlocked(url)) return Promise.reject(new TypeError(MESSAGE))
        return apply(nativeFetch, g, args)
      } catch (err) {
        return Promise.reject(err)
      }
    }
  })

  install(function () {
    const xhr = g.XMLHttpRequest && g.XMLHttpRequest.prototype
    if (!xhr || typeof xhr.open !== 'function') return
    const nativeOpen = xhr.open as unknown as (...args: unknown[]) => void
    xhr.open = function open(this: unknown, ...args: unknown[]): void {
      if (args.length > 1) {
        const url = String(args[1])
        args[1] = url
        if (isBlocked(url)) throw new TypeError(MESSAGE)
      }
      apply(nativeOpen, this, args)
    } as unknown as typeof xhr.open
  })

  install(function () {
    const nav = g.navigator
    if (!nav || typeof nav.sendBeacon !== 'function') return
    const nativeBeacon = nav.sendBeacon
    nav.sendBeacon = function sendBeacon(
      ...args: [url?: string | URL, data?: BodyInit | null]
    ): boolean {
      if (args.length > 0) {
        const url = String(args[0])
        args[0] = url
        if (isBlocked(url)) {
          // 반환값만으로는 이유를 알 수 없어 콘솔에 남긴다.
          if (g.console) g.console.warn(MESSAGE)
          return false
        }
      }
      return apply(nativeBeacon, nav, args)
    }
  })
}
