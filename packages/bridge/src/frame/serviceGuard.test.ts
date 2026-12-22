import { describe, expect, it, vi } from 'vitest'
import type { BridgeInit } from '../protocol/messages.js'
import { installServiceGuard } from './serviceGuard.js'

const HOST = 'https://fan.example.com'
const MESSAGE = 'bstage fetch: /svc is not allowed, use /gw'

function setup(init: Record<string, unknown> = { gatewayPrefixes: ['/gw/'] }, baseURI?: string) {
  const fetchSpy = vi.fn(async (..._args: unknown[]) => new Response('ok'))
  const openSpy = vi.fn()
  const beaconSpy = vi.fn((..._args: unknown[]) => true)
  class FakeXhr {}
  Object.assign(FakeXhr.prototype, { open: openSpy })
  const g = {
    fetch: fetchSpy as unknown as typeof fetch,
    URL,
    Request,
    XMLHttpRequest: FakeXhr as unknown as { prototype: { open: (...args: never[]) => void } },
    navigator: { sendBeacon: beaconSpy as unknown as Navigator['sendBeacon'] },
    ...(baseURI ? { document: { baseURI } } : {}),
  }
  const ready = Promise.resolve(init as unknown as BridgeInit)
  installServiceGuard(g, { ready }, { hostOrigin: HOST })
  const open = (method: string, url: unknown, ...rest: unknown[]) =>
    (new FakeXhr() as unknown as { open: (...a: unknown[]) => void }).open(method, url, ...rest)
  return { g, open, fetchSpy, openSpy, beaconSpy, ready }
}

describe('installServiceGuard', () => {
  it.each([
    '/svc',
    '/svc/shop/api/v1/x?y=1',
    `${HOST}/svc/space/api/v1/space`,
    '/gw/../svc/x',
    '/gw/..%2fsvc/x',
    '/%73vc/x',
    '/%2573vc/x',
    '/%73vc/coupon/100%25',
    `${HOST}//svc/x`,
    '/SVC/x',
    '/svc;v=1/x',
    '/gw/..;/svc/x',
    '/svc%00/x',
    '/svc%00x/y',
    '/s%00vc/x',
    '/svc%0a/x',
    '/svc%7f/x',
    '/gw/..%00/svc/x',
    '/x%3f/..%2fsvc/x',
    '/x%23/..%2fsvc/x',
    '/svc/..%2fgw/x',
    '/svc/%2e%2e%2fgw/x',
    '/svc/..%252fgw/x',
    '/a/..%2fsvc%2f..%252fgw/x',
    '/svc/..;/gw/x',
    '/%73vc%2f.%252e%2fgw/x',
    '/%73vc%252f%2e%2e%00%2fgw',
    '/..%2f%73vc%5c%2e%2e%2fgw',
  ])('%s → fetch·XHR·sendBeacon 모두 막는다', async (url) => {
    const s = setup()
    await s.ready
    await expect(s.g.fetch(url)).rejects.toThrow(new TypeError(MESSAGE))
    expect(() => s.open('GET', url)).toThrow(new TypeError(MESSAGE))
    expect(s.g.navigator.sendBeacon(url)).toBe(false)
    expect(s.fetchSpy).not.toHaveBeenCalled()
    expect(s.openSpy).not.toHaveBeenCalled()
    expect(s.beaconSpy).not.toHaveBeenCalled()
  })

  it('URL·Request 입력도 막는다', async () => {
    const s = setup()
    await s.ready
    await expect(s.g.fetch(new URL('/svc/x', HOST))).rejects.toThrow(MESSAGE)
    await expect(s.g.fetch(new Request(`${HOST}/svc/x`))).rejects.toThrow(MESSAGE)
    expect(s.fetchSpy).not.toHaveBeenCalled()
  })

  it.each([
    '/gw/home/v1/x',
    '/svcx/a',
    '/gw/svc/a',
    '/gw/x?next=/svc/a',
    '/gw/search/a%3Fb%23c%0A',
    '/gw/100%25/%ED%95%9C',
    'https://api.example.org/svc/a',
    'data:text/plain,hi',
  ])('%s → 인자를 그대로 넘긴다', async (url) => {
    const s = setup()
    await s.ready
    const init = { method: 'POST', body: 'b' }
    await s.g.fetch(url, init)
    expect(s.fetchSpy).toHaveBeenCalledWith(url, init)
    s.open('POST', url, true)
    expect(s.openSpy).toHaveBeenCalledWith('POST', url, true)
    expect(s.g.navigator.sendBeacon(url, 'd')).toBe(true)
    expect(s.beaconSpy).toHaveBeenCalledWith(url, 'd')
  })

  it('호스트가 gatewayPrefixes에 /svc/를 실으면(예외 배치) 막지 않는다', async () => {
    const s = setup({ gatewayPrefixes: ['/gw/', '/svc/'] })
    await s.ready
    await s.g.fetch('/svc/x')
    s.open('GET', '/svc/x')
    expect(s.g.navigator.sendBeacon('/svc/x')).toBe(true)
    expect(s.fetchSpy).toHaveBeenCalledTimes(1)
    expect(s.openSpy).toHaveBeenCalledTimes(1)
  })

  it('gatewayPrefixes를 싣지 않는 옛 호스트에서는 종전대로 보낸다', async () => {
    const s = setup({})
    await s.ready
    await s.g.fetch('/svc/x')
    expect(s.fetchSpy).toHaveBeenCalledTimes(1)
  })

  it('init을 받기 전에는 막고, 템플릿이 나중에 목록을 바꿔도 열리지 않는다', async () => {
    const init = { gatewayPrefixes: ['/gw/'] }
    const s = setup(init)
    await expect(s.g.fetch('/svc/x')).rejects.toThrow(MESSAGE)
    await s.ready
    init.gatewayPrefixes.push('/svc/')
    await expect(s.g.fetch('/svc/x')).rejects.toThrow(MESSAGE)
  })

  it('상대 주소는 문서 baseURI로 푼다', async () => {
    const s = setup(undefined, `${HOST}/shop/home`)
    await s.ready
    await expect(s.g.fetch('../svc/x')).rejects.toThrow(MESSAGE)
    await s.g.fetch('svc/x') // → /shop/svc/x
    expect(s.fetchSpy).toHaveBeenCalledTimes(1)
  })

  it('baseURI를 쓸 수 없으면(about:srcdoc) hostOrigin으로 푼다', async () => {
    const s = setup(undefined, 'about:srcdoc')
    await s.ready
    await expect(s.g.fetch('/svc/x')).rejects.toThrow(MESSAGE)
  })

  it('판정한 문자열을 그대로 보낸다 — toString을 바꿔치기해도 한 번만 읽는다', async () => {
    const s = setup()
    await s.ready
    let reads = 0
    const tricky = { toString: () => (reads++ === 0 ? '/gw/x' : '/svc/x') }
    await s.g.fetch(tricky as unknown as string)
    expect(s.fetchSpy).toHaveBeenCalledWith('/gw/x')
  })

  it('호스트가 더 좁은 /svc 접두사만 허용하면 그 아래만 연다', async () => {
    const s = setup({ gatewayPrefixes: ['/gw/', '/svc/shop/'] })
    await s.ready
    await s.g.fetch('/svc/shop/x')
    expect(s.fetchSpy).toHaveBeenCalledTimes(1)
    await expect(s.g.fetch('/svc/shopx/x')).rejects.toThrow(MESSAGE)
    await expect(s.g.fetch('/svc/account/x')).rejects.toThrow(MESSAGE)
    await expect(s.g.fetch('/svc/shop/..%2faccount/x')).rejects.toThrow(MESSAGE)
    await expect(s.g.fetch('/svc/account/..%2fshop/x')).rejects.toThrow(MESSAGE)
  })

  it.each([['/'], ['//'], ['']])(
    '넓은 접두사 %j는 /svc를 여는 것으로 보지 않는다',
    async (prefix) => {
      const s = setup({ gatewayPrefixes: [prefix] })
      await s.ready
      await expect(s.g.fetch('/svc/x')).rejects.toThrow(MESSAGE)
      expect(s.fetchSpy).not.toHaveBeenCalled()
    },
  )

  it('Request의 url을 덮어도 실제로 보낼 주소로 판정한다', async () => {
    const s = setup()
    await s.ready
    class Sub extends Request {
      override get url(): string {
        return '/gw/x'
      }
    }
    await expect(s.g.fetch(new Sub(`${HOST}/svc/x`))).rejects.toThrow(MESSAGE)
    const own = new Request(`${HOST}/svc/x`)
    Object.defineProperty(own, 'url', { value: '/gw/x' })
    await expect(s.g.fetch(own)).rejects.toThrow(MESSAGE)
    expect(s.fetchSpy).not.toHaveBeenCalled()

    const plain = new Request(`${HOST}/gw/x`)
    await s.g.fetch(plain)
    expect(s.fetchSpy).toHaveBeenCalledWith(plain)
  })

  it('잠긴 전역이 있어도 던지지 않고 나머지 API는 감싼다', async () => {
    const beacon = vi.fn(() => true)
    const g = {
      URL,
      navigator: { sendBeacon: beacon },
      console: { warn: vi.fn() },
    } as unknown as Parameters<typeof installServiceGuard>[0]
    const locked = vi.fn()
    Object.defineProperty(g, 'fetch', { value: locked, writable: false })
    const ready = Promise.resolve({ gatewayPrefixes: ['/gw/'] } as unknown as BridgeInit)
    expect(() => installServiceGuard(g, { ready }, { hostOrigin: HOST })).not.toThrow()
    await ready
    expect(g.fetch).toBe(locked)
    expect(g.navigator?.sendBeacon?.('/svc/x')).toBe(false)
    expect(g.console?.warn).toHaveBeenCalledWith(MESSAGE)
    expect(beacon).not.toHaveBeenCalled()
  })

  it('인자 없이 부르면 원래 함수에 그대로 넘겨 브라우저 오류를 보존한다', async () => {
    const s = setup()
    await (s.g.fetch as unknown as () => Promise<Response>)()
    expect(s.fetchSpy).toHaveBeenCalledWith()
    ;(s.g.navigator.sendBeacon as unknown as () => boolean)()
    expect(s.beaconSpy).toHaveBeenCalledWith()
  })

  it('없는 API는 건너뛴다', () => {
    const g = { URL }
    expect(() =>
      installServiceGuard(g, { ready: new Promise(() => undefined) }, { hostOrigin: HOST }),
    ).not.toThrow()
    expect(g).toEqual({ URL })
  })
})
