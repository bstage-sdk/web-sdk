import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FLUSH_WAIT } from './batch.js'
import { Tracker } from './tracker.js'
import type { InitConfig, LogBatch } from './types.js'

/**
 * 지키려는 것은 **이벤트 1건이 전송도 1건**이라는 것이다.
 *
 * 보관(`Persist`)은 write-ahead라 이벤트가 배치 버퍼에 들어가는 시점에 이미 기록된다 — 즉
 * 보관소에는 「아직 전송 차례가 오지 않은 것」과 「전송에 실패해 다시 보내야 하는 것」이 섞여
 * 있다. `retry()`가 그 둘을 구분하지 않으면 버퍼가 아직 들고 있는 이벤트를 가로채 보내고,
 * 버퍼는 제 차례에 같은 이벤트를 한 번 더 보낸다.
 *
 * ⛔ **이 하네스는 그 순서를 실제로 표현해야 한다.** `setConsent(true)`가 저장소를 여는 것은
 * 비동기이고 `init()`은 동기라, 둘 사이의 경합이 재현되지 않는 하네스로는 가드가 회귀를
 * 잡는지 증명할 수 없다. 그래서 전역을 흉내 내 `Tracker`를 통째로 돌린다.
 */

/** 전송된 배치. `sendBeacon`이 받은 body를 그대로 파싱한다 */
let sent: LogBatch[]
/** false면 전송이 실패한다 — 보관분이 남는 경로를 만든다 */
let deliver: boolean
let bus: EventTarget

function setupGlobals(): void {
  sent = []
  deliver = true
  bus = new EventTarget()

  const doc = {
    visibilityState: 'visible',
    cookie: '',
    title: '테스트 문서',
    referrer: '',
    documentElement: { scrollHeight: 2000 },
    addEventListener: () => {},
    removeEventListener: () => {},
  }

  vi.stubGlobal('document', doc)
  vi.stubGlobal('location', { href: 'https://space.test/event-board', pathname: '/event-board' })
  vi.stubGlobal('history', { pushState: () => {}, replaceState: () => {} })
  vi.stubGlobal('screen', { width: 1440, height: 900 })
  vi.stubGlobal('innerWidth', 1440)
  vi.stubGlobal('innerHeight', 900)
  vi.stubGlobal('scrollY', 0)
  vi.stubGlobal('requestAnimationFrame', () => 0)
  vi.stubGlobal('navigator', {
    userAgent: 'test-agent',
    language: 'ko-KR',
    onLine: true,
    sendBeacon: (_url: string, blob: Blob) => {
      if (!deliver) return false
      void blob.text().then((body) => sent.push(JSON.parse(body) as LogBatch))
      return true
    },
  })
  // `sendBeacon`이 false면 `post()`가 여기로 넘어온다 — 실패를 결정적으로 만든다
  vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')))

  // `window`는 globalThis 자신이다 — `route.ts`의 `browserHost()`가 `bus`와 `flags`로 같은
  // 객체를 쓰므로, 둘을 다른 객체로 두면 후킹 플래그와 이벤트 버스가 갈린다.
  vi.stubGlobal('window', globalThis)
  vi.stubGlobal('addEventListener', bus.addEventListener.bind(bus))
  vi.stubGlobal('removeEventListener', bus.removeEventListener.bind(bus))
  vi.stubGlobal('dispatchEvent', bus.dispatchEvent.bind(bus))
}

/** 마이크로태스크를 흘린다 — 저장소 열기·전송이 전부 promise 체인이다 */
async function tick(times = 10): Promise<void> {
  for (let at = 0; at < times; at += 1) await Promise.resolve()
}

/** 전송된 모든 배치의 이벤트를 편다 */
function events(): { evtId: string; name: string }[] {
  return sent.flatMap((batch) => batch.evts.map(({ evtId, name }) => ({ evtId, name })))
}

describe('Tracker — 전송 1회 보장', () => {
  let tracker: Tracker

  beforeEach(() => {
    vi.useFakeTimers()
    setupGlobals()
    delete (globalThis as unknown as Record<string, unknown>).__bstageRouteHook
    tracker = new Tracker()
  })

  afterEach(() => {
    tracker.destroy()
    delete (globalThis as unknown as Record<string, unknown>).__bstageRouteHook
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  /**
   * 호스트 배선이 `identify → setConsent → init` 순서라 이 경합이 매 로드마다 일어난다.
   * `setConsent(true)`가 연 저장소의 복구가 `init()`의 첫 `page_view`보다 늦게 도착한다.
   */
  it('동의 직후 init한 첫 page_view를 한 번만 보낸다', async () => {
    tracker.setConsent(true)
    tracker.init({ key: 'test-space', endpoint: '/collect' })

    // 저장소가 열리며 retry()가 돈다 — 이 시점에 보관된 것은 방금 그 page_view뿐이다
    await tick()
    // 배치 버퍼가 제 차례에 flush한다
    await vi.advanceTimersByTimeAsync(FLUSH_WAIT)
    await tick()

    expect(events()).toHaveLength(1)
    expect(events()[0]?.name).toBe('page_view')
  })

  it('같은 evtId를 두 배치에 나눠 싣지 않는다', async () => {
    tracker.setConsent(true)
    tracker.init({ key: 'test-space', endpoint: '/collect' })

    await tick()
    await vi.advanceTimersByTimeAsync(FLUSH_WAIT)
    await tick()

    const ids = events().map((event) => event.evtId)
    expect(new Set(ids).size).toBe(ids.length)
  })

  /**
   * ⛔ **대조군이다.** 버퍼가 비어 있으면 `retry()`는 보관분을 그대로 다시 보내야 한다 —
   * 탭이 죽은 뒤의 복구가 영속 큐의 존재 이유이고, 버퍼 제외가 그것까지 막으면
   * **중복은 사라지지만 유실이 생긴다.**
   */
  /**
   * ⛔ **재전송이 보관분을 읽는 동안에도 이벤트는 계속 쌓인다.** `online` 이벤트로 `retry()`를
   * 시작시키면 보관분을 읽는 `await`에서 멈추므로, 그 자리에서 낸 이벤트가 정확히 그 창에
   * 들어간다 — 버퍼 목록을 `await` 전에 잡아두면 이 이벤트를 걸러내지 못한다.
   */
  it('재전송이 보관분을 읽는 동안 쌓인 이벤트도 가로채지 않는다', async () => {
    deliver = false
    tracker.setConsent(true)
    tracker.init({ key: 'test-space', endpoint: '/collect' })
    await tick()
    await vi.advanceTimersByTimeAsync(FLUSH_WAIT)
    await tick()
    expect(tracker.queue().held).toBe(1)

    deliver = true
    // 리스너는 동기로 불린다 — retry()가 보관분을 읽는 지점까지 진행한 뒤 제어가 돌아온다
    bus.dispatchEvent(new Event('online'))
    tracker.send('during_recover')

    await tick()
    await vi.advanceTimersByTimeAsync(FLUSH_WAIT)
    await tick()

    const ids = events().map((event) => event.evtId)
    expect(new Set(ids).size).toBe(ids.length)
  })

  /**
   * ⛔ 앞 테스트와 정확히 반대 방향의 창이다. 보관분을 읽는 동안 **flush가 일어나면** 그
   * 이벤트는 버퍼에서 빠지는데(`flush()`가 동기로 비운다) 전송이 끝나기 전이라 보관소에는
   * 남아 있다 — 버퍼 목록을 읽은 뒤에 잡으면 이 이벤트를 걸러내지 못한다.
   */
  it('재전송이 보관분을 읽는 동안 flush된 이벤트도 가로채지 않는다', async () => {
    deliver = false
    tracker.setConsent(true)
    tracker.init({ key: 'test-space', endpoint: '/collect' })
    await tick()
    await vi.advanceTimersByTimeAsync(FLUSH_WAIT)
    await tick()
    expect(tracker.queue().held).toBe(1)

    deliver = true
    tracker.send('pending_event')
    // retry()가 보관분을 읽는 사이에 버퍼가 비워진다 — 전송은 아직 끝나지 않았다
    bus.dispatchEvent(new Event('online'))
    tracker.flush()

    await tick()
    await vi.advanceTimersByTimeAsync(FLUSH_WAIT)
    await tick()

    const ids = events().map((event) => event.evtId)
    expect(new Set(ids).size).toBe(ids.length)
  })

  /**
   * ⛔ 재전송은 겹쳐 돌 수 있다 — `online` 복귀와 백오프 타이머가 동시에 걸리는 경우다.
   * 먼저 시작한 재전송이 아직 날아가는 중인 보관분을, 뒤이은 재전송이 다시 집어가면 안 된다.
   */
  it('겹쳐 도는 재전송이 같은 보관분을 두 번 보내지 않는다', async () => {
    deliver = false
    tracker.setConsent(true)
    tracker.init({ key: 'test-space', endpoint: '/collect' })
    await tick()
    await vi.advanceTimersByTimeAsync(FLUSH_WAIT)
    await tick()
    expect(tracker.queue().held).toBe(1)

    deliver = true
    // 둘 다 보관분을 읽는 지점까지 진행한 뒤 멈춘다 — 같은 것을 보고 있다
    bus.dispatchEvent(new Event('online'))
    bus.dispatchEvent(new Event('online'))

    await tick()
    await vi.advanceTimersByTimeAsync(FLUSH_WAIT)
    await tick()

    const ids = events().map((event) => event.evtId)
    expect(new Set(ids).size).toBe(ids.length)
  })

  /**
   * ⛔ 전송이 던지면 소유권을 놓고 **상태도 전진시켜야 한다** — `persist.fail()`·백오프가 없으면
   * 외부 `online`이 오기 전까지 영영 나가지 못하고, `retryCount`가 0에 묶여 보관 상한에도
   * 걸리지 않는다. 여기서는 **외부 이벤트를 쏘지 않고** 자체 회복만으로 확인한다.
   *
   * ⚠️ `send()`도 `params`를 참조로 저장하므로, 검사를 지난 뒤 호출자가 바꾸면 전송 시점에
   * 던진다. `identify()`와 달리 그룹핑 키에는 들어가지 않아 보관분 전체가 얼지는 않는다 —
   * **이 경로가 catch 가드가 실제로 받는 자리다.**
   */
  it('전송이 던져도 소유권을 놓고 스스로 재시도한다', async () => {
    let calls = 0
    const params = {
      // `send()`가 크기·제한 검사로 두 번 읽고, 세 번째가 전송 시점의 직렬화다
      get amount(): number {
        calls += 1
        if (calls === 3) throw new Error('serialize boom')
        return 1000
      },
    }

    tracker.setConsent(true)
    tracker.init({ key: 'test-space', endpoint: '/collect' })
    // init의 page_view를 먼저 흘려보내고 관측을 비운다 — 전송 기록이 비동기로 들어온다
    tracker.flush()
    await tick()
    sent = []

    tracker.send('purchase', params as unknown as Record<string, number>)

    await tick()
    await vi.advanceTimersByTimeAsync(FLUSH_WAIT)
    await tick()
    // 직렬화가 실패해 전송은 0건이지만 보관분은 남아 있어야 한다
    expect(events()).toHaveLength(0)
    expect(tracker.queue().held).toBe(1)

    // ⛔ 외부 이벤트 없이 백오프만으로 회복해야 한다
    await vi.advanceTimersByTimeAsync(FLUSH_WAIT)
    await tick()

    expect(events()).toHaveLength(1)
    expect(events()[0]?.name).toBe('purchase')
    expect(tracker.queue().held).toBe(0)
  })

  /**
   * ⛔ props는 봉투에 실리므로 `send()`의 관문을 지나지 않는다. 직렬화할 수 없는 값이 들어오면
   * `ship()`뿐 아니라 `retry()`의 그룹핑까지 던져 **그 세션의 보관분 전체가 막힌다.**
   */
  it('직렬화할 수 없는 identify props를 버리고 userId와 이벤트는 살린다', async () => {
    const circular: Record<string, unknown> = { a: 1 }
    circular.self = circular

    tracker.setConsent(true)
    tracker.identify('u1', circular as unknown as Record<string, string>)
    tracker.init({ key: 'test-space', endpoint: '/collect' })
    tracker.send('after_identify')

    await tick()
    await vi.advanceTimersByTimeAsync(FLUSH_WAIT)
    await tick()

    expect(events()).toHaveLength(2)
    expect(tracker.queue().held).toBe(0)
    expect(sent[0]?.user).toEqual({ id: 'u1' })
  })

  /**
   * ⛔ **검증한 값과 저장하는 값이 달라지면 관문이 무의미해진다.** 원본 참조를 그대로 두면
   * 호출자가 `identify()` 이후에 객체를 바꿔 직렬화 불가로 만들 수 있고, 그러면 `retry()`의
   * 그룹핑이 던져 보관분 전체가 얼어붙는다 — `ship()`의 catch는 그 자리를 덮지 못한다.
   */
  it('identify 이후 호출자가 props를 바꿔도 수집이 멈추지 않는다', async () => {
    const props: Record<string, unknown> = { plan: 'pro' }

    tracker.setConsent(true)
    tracker.identify('u1', props as unknown as Record<string, string>)
    // 검증을 통과한 뒤 호출자가 같은 객체를 오염시킨다
    props.self = props

    tracker.init({ key: 'test-space', endpoint: '/collect' })
    tracker.send('after_mutation')

    await tick()
    await vi.advanceTimersByTimeAsync(FLUSH_WAIT)
    await tick()

    expect(events()).toHaveLength(2)
    expect(tracker.queue().held).toBe(0)
    // 검증 시점의 값이 그대로 실린다 — 오염된 참조가 아니다
    expect(sent[0]?.user).toEqual({ id: 'u1', props: { plan: 'pro' } })
  })

  /**
   * ⛔ props가 `BODY_MAX`를 넘으면 **어떤 배치도** 상한을 넘겨, 재귀 분할이 1건까지 쪼갠 뒤
   * 전부 드롭한다 — 조용한 전량 유실이다. 게다가 경고가 원인을 이벤트로 잘못 지목한다.
   */
  it('상한을 넘는 identify props를 버리고 이벤트는 정상 전송한다', async () => {
    const warned: string[] = []
    const spy = vi.spyOn(console, 'warn').mockImplementation((message: unknown) => {
      warned.push(String(message))
    })

    tracker.setConsent(true)
    tracker.identify('u1', { blob: 'x'.repeat(60 * 1024) })
    tracker.init({ key: 'test-space', endpoint: '/collect' })
    tracker.send('after_identify')

    await tick()
    await vi.advanceTimersByTimeAsync(FLUSH_WAIT)
    await tick()
    spy.mockRestore()

    expect(events()).toHaveLength(2)
    expect(sent[0]?.user).toEqual({ id: 'u1' })
    // 원인을 props로 지목하는 경고 1건만 남는다 — 이벤트 드롭 경고가 아니다
    expect(warned.filter((w) => w.includes('E_PROPS_TOO_LARGE'))).toHaveLength(1)
    expect(warned.filter((w) => w.includes('E_EVENT_TOO_LARGE'))).toHaveLength(0)
  })

  it('reset 전 이벤트는 이전 user로, 이후 이벤트는 user 없이 나간다', async () => {
    tracker.setConsent(true)
    tracker.identify('u1')
    tracker.init({ key: 'test-space', endpoint: '/collect' })
    tracker.send('before_logout')

    tracker.reset()
    tracker.send('after_logout')

    await tick()
    await vi.advanceTimersByTimeAsync(FLUSH_WAIT)
    await tick()

    const before = sent.find((batch) => batch.evts.some((e) => e.name === 'before_logout'))
    const after = sent.find((batch) => batch.evts.some((e) => e.name === 'after_logout'))
    expect(before?.user).toEqual({ id: 'u1' })
    expect(after?.user).toBeUndefined()
    expect(after?.consent).toEqual({ analytics: true })
    expect(tracker.queue().held).toBe(0)
  })

  it('reset 뒤 배치는 bId·sId를 그대로 싣는다', async () => {
    const jar = new Map<string, string>()
    Object.defineProperty(document, 'cookie', {
      get: () => [...jar].map(([name, value]) => `${name}=${value}`).join('; '),
      set: (raw: string) => {
        const [pair] = raw.split(';')
        const at = pair.indexOf('=')
        jar.set(pair.slice(0, at), pair.slice(at + 1))
      },
    })
    tracker.setConsent(true)
    tracker.identify('u1')
    tracker.init({ key: 'test-space', endpoint: '/collect' })
    tracker.send('before_logout')

    tracker.reset()
    tracker.send('after_logout')

    await tick()
    await vi.advanceTimersByTimeAsync(FLUSH_WAIT)
    await tick()

    const before = sent.find((batch) => batch.evts.some((e) => e.name === 'before_logout'))
    const after = sent.find((batch) => batch.evts.some((e) => e.name === 'after_logout'))
    expect(after?.bId).toBeDefined()
    expect(after?.bId).toBe(before?.bId)
    expect(after?.sId).toBe(before?.sId)
  })

  it('전송에 실패한 보관분은 버퍼가 빈 뒤에 재전송된다', async () => {
    deliver = false
    tracker.setConsent(true)
    tracker.init({ key: 'test-space', endpoint: '/collect' })

    await tick()
    await vi.advanceTimersByTimeAsync(FLUSH_WAIT)
    await tick()
    // 전송이 실패했으므로 도달은 0건이고 보관분만 남는다
    expect(events()).toHaveLength(0)
    expect(tracker.queue().held).toBe(1)
    // 버퍼는 flush로 비었다 — 이제 그 이벤트의 소유자는 보관소뿐이다
    expect(tracker.events()).toHaveLength(0)

    deliver = true
    // 백오프가 만료되며 retry()가 돈다
    await vi.advanceTimersByTimeAsync(FLUSH_WAIT)
    await tick()

    expect(events()).toHaveLength(1)
    expect(events()[0]?.name).toBe('page_view')
    expect(tracker.queue().held).toBe(0)
  })
})

// TODO(v2 #16): init 결과 반환 · 실패하면 수집도 Amplitude 호출도 없다
describe('Tracker — init 결과', () => {
  let warn: ReturnType<typeof vi.spyOn>
  const trackers: Tracker[] = []

  function make(): Tracker {
    const tracker = new Tracker()
    trackers.push(tracker)
    return tracker
  }

  beforeEach(() => {
    vi.useFakeTimers()
    setupGlobals()
    delete (globalThis as unknown as Record<string, unknown>).__bstageRouteHook
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    for (const tracker of trackers.splice(0)) tracker.destroy()
    delete (globalThis as unknown as Record<string, unknown>).__bstageRouteHook
    warn.mockRestore()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('성공은 ok, 실패는 경고 코드와 경고 문구를 돌려주고 경고는 1회다', () => {
    const failed = make()
    const missing = failed.init({ endpoint: '/collect' })
    const invalid = failed.init({ key: 'test-space', endpoint: 'ftp://collect.test' })

    expect(missing).toMatchObject({ ok: false, code: 'E_KEY_MISSING' })
    expect(missing.ok || missing.message.startsWith('E_KEY_MISSING: ')).toBe(true)
    expect(invalid.ok || invalid.code.startsWith('E_ENDPOINT_')).toBe(true)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalledWith(`[bstage-analytics] ${missing.ok || missing.message}`)
    expect(make().init({ key: 'test-space', endpoint: '/collect' })).toEqual({ ok: true })
  })

  it('실패한 init에 넘긴 Amplitude client는 부르지 않고 수집도 하지 않는다', async () => {
    const c = {
      track: vi.fn(),
      flush: vi.fn(),
      setUserId: vi.fn(),
      setOptOut: vi.fn(),
      reset: vi.fn(),
    }
    const tracker = make()

    expect(tracker.init({ endpoint: '/collect', amplitude: { client: c, events: ['*'] } }).ok).toBe(
      false,
    )
    tracker.identify('u1')
    tracker.setConsent(true)
    tracker.send('custom_event', { a: 1 })
    tracker.reset()
    dispatchEvent(new Event('pagehide'))
    await vi.advanceTimersByTimeAsync(FLUSH_WAIT)
    await tick()

    expect(sent).toEqual([])
    for (const fn of Object.values(c)) expect(fn).not.toHaveBeenCalled()
  })
})

describe('Tracker — amplitude 설정 검사', () => {
  let tracker: Tracker
  let warn: ReturnType<typeof vi.spyOn>

  function client() {
    return {
      track: vi.fn(),
      flush: vi.fn(),
      setUserId: vi.fn(),
      setOptOut: vi.fn(),
      reset: vi.fn(),
    }
  }

  function held(): unknown {
    return (tracker as unknown as { amplitude: unknown }).amplitude
  }

  async function exercise(): Promise<void> {
    tracker.setConsent(true)
    tracker.identify('u1', { plan: 'pro' })
    tracker.send('custom_event', { a: 1 })
    await tick()
    tracker.flush()
    dispatchEvent(new Event('pagehide'))
    await vi.advanceTimersByTimeAsync(FLUSH_WAIT)
    await tick()
    tracker.reset()
    tracker.setConsent(false)
    tracker.destroy()
  }

  beforeEach(() => {
    vi.useFakeTimers()
    setupGlobals()
    delete (globalThis as unknown as Record<string, unknown>).__bstageRouteHook
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    tracker = new Tracker()
  })

  afterEach(() => {
    tracker.destroy()
    delete (globalThis as unknown as Record<string, unknown>).__bstageRouteHook
    warn.mockRestore()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('잘못된 client면 경고 1건을 남기고 수집은 시작한다', async () => {
    const c = { ...client(), setOptOut: undefined }
    tracker.init({
      key: 'test-space',
      endpoint: '/collect',
      amplitude: c as unknown as InitConfig['amplitude'],
    })

    expect(tracker.ready).toBe(true)
    expect(held()).toBeNull()
    expect(warn).toHaveBeenCalledTimes(1)
    expect(String(warn.mock.calls[0]?.[0])).toMatch(
      /^\[bstage-analytics\] E_AMPLITUDE_CLIENT_INVALID/,
    )

    await exercise()
    expect(events().map((e) => e.name)).toContain('custom_event')
    for (const fn of [c.track, c.flush, c.setUserId, c.reset]) expect(fn).not.toHaveBeenCalled()
  })

  it('잘못된 events면 경고 1건을 남기고 수집은 시작한다', () => {
    tracker.init({
      key: 'test-space',
      endpoint: '/collect',
      amplitude: { client: client(), events: 'click' as unknown as string[] },
    })

    expect(tracker.ready).toBe(true)
    expect(held()).toBeNull()
    expect(warn).toHaveBeenCalledTimes(1)
    expect(String(warn.mock.calls[0]?.[0])).toContain('E_AMPLITUDE_EVENTS_INVALID')
  })

  it('1회 제한 경고가 먼저 났어도 amplitude 경고는 남는다', () => {
    tracker.init({ endpoint: '/collect' })
    expect(warn).toHaveBeenCalledTimes(1)
    warn.mockClear()
    tracker.init({
      key: 'test-space',
      endpoint: '/collect',
      amplitude: { client: null as unknown as ReturnType<typeof client> },
    })

    expect(warn).toHaveBeenCalledTimes(1)
  })

  it('amplitude: undefined는 미설정과 같다', () => {
    tracker.init({ key: 'test-space', endpoint: '/collect', amplitude: undefined })

    expect(tracker.ready).toBe(true)
    expect(held()).toBeNull()
    expect(warn).not.toHaveBeenCalled()
  })
})

// TODO(v2 #11): 주입한 client에 넘기는 메서드·인자·순서·횟수만 본다
describe('Tracker — Amplitude 연동', () => {
  let tracker: Tracker
  let warn: ReturnType<typeof vi.spyOn>
  let order: string[]

  function client() {
    return {
      track: vi.fn(),
      flush: vi.fn(() => void order.push('flush')),
      setUserId: vi.fn(),
      setOptOut: vi.fn(),
      reset: vi.fn(() => void order.push('reset')),
    }
  }

  async function drain(): Promise<void> {
    await tick()
    await vi.advanceTimersByTimeAsync(FLUSH_WAIT)
    await tick()
  }

  beforeEach(() => {
    vi.useFakeTimers()
    setupGlobals()
    delete (globalThis as unknown as Record<string, unknown>).__bstageRouteHook
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    order = []
    const beacon = navigator.sendBeacon
    vi.stubGlobal('navigator', {
      ...navigator,
      sendBeacon: (url: string, blob: Blob) => {
        order.push('beacon')
        return beacon(url, blob)
      },
    })
    tracker = new Tracker()
  })

  afterEach(() => {
    tracker.destroy()
    delete (globalThis as unknown as Record<string, unknown>).__bstageRouteHook
    warn.mockRestore()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('허용 이벤트마다 emit에서 track을 1회 부르고, 재전송에서는 부르지 않는다', async () => {
    const c = client()
    deliver = false
    tracker.setConsent(true)
    tracker.init({
      key: 'test-space',
      endpoint: '/collect',
      amplitude: { client: c, events: ['*'] },
    })
    tracker.send('custom_event', { a: 1 })
    await drain()
    expect(tracker.queue().held).toBe(2)

    deliver = true
    bus.dispatchEvent(new Event('online'))
    await drain()

    expect(events().map((e) => e.name)).toEqual(['page_view', 'custom_event'])
    expect(c.track.mock.calls.map(([type]) => type)).toEqual(['page_view', 'custom_event'])
  })

  it('미동의 상태의 page_view·click에서는 track을 부르지 않는다', async () => {
    const c = client()
    tracker.init({
      key: 'test-space',
      endpoint: '/collect',
      amplitude: { client: c, events: ['*'] },
    })
    ;(tracker as unknown as { auto(event: { name: string; params: object }): void }).auto({
      name: 'click',
      params: { tag: 'a', section: 'home' },
    })
    await drain()

    expect(events().map((e) => e.name)).toEqual(['page_view', 'click'])
    expect(c.track).not.toHaveBeenCalled()
  })

  it('identify·setConsent·reset을 우리 상태 변경 뒤에 전달한다 — events 생략이어도', () => {
    const c = client()
    tracker.setConsent(true)
    tracker.init({ key: 'test-space', endpoint: '/collect', amplitude: { client: c } })

    c.setUserId.mockImplementation(() => void order.push(`user:${tracker.ids().user?.id}`))
    tracker.identify('u1', { plan: 'pro' })
    expect(c.setUserId.mock.calls).toEqual([['u1']])

    c.reset.mockImplementation(() => void order.push(`reset:${tracker.ids().user?.id}`))
    tracker.reset()
    expect(order).toEqual(['user:u1', 'beacon', 'reset:undefined'])
    expect(c.reset).toHaveBeenCalledTimes(1)

    c.setOptOut.mockImplementation(
      () => void order.push(`optOut:${tracker.ids().consent.analytics}`),
    )
    tracker.setConsent(false)
    expect(c.setOptOut.mock.calls).toEqual([[true]])
    expect(order[order.length - 1]).toBe('optOut:false')
    expect(c.track).not.toHaveBeenCalled()
  })

  it('init 전 identify는 init에서 setUserId 1회로, init 전 setConsent는 전달하지 않는다', () => {
    const c = client()
    tracker.setConsent(true)
    tracker.identify('u1')
    tracker.init({
      key: 'test-space',
      endpoint: '/collect',
      amplitude: { client: c, events: ['page_view'] },
    })

    expect(c.setUserId.mock.calls).toEqual([['u1']])
    expect(c.track).toHaveBeenCalledTimes(1)
    expect(c.setUserId.mock.invocationCallOrder[0]).toBeLessThan(
      c.track.mock.invocationCallOrder[0] ?? 0,
    )
    expect(c.setOptOut).not.toHaveBeenCalled()
  })

  it('숨김·pagehide에서 우리 sendBeacon 뒤에 flush하고, 공개 flush()에서는 부르지 않는다', () => {
    const doc = new EventTarget()
    Object.assign(document, {
      addEventListener: doc.addEventListener.bind(doc),
      removeEventListener: doc.removeEventListener.bind(doc),
    })
    const c = client()
    tracker.setConsent(true)
    tracker.init({ key: 'test-space', endpoint: '/collect', amplitude: { client: c } })

    Object.assign(document, { visibilityState: 'hidden' })
    doc.dispatchEvent(new Event('visibilitychange'))
    tracker.send('custom_event')
    dispatchEvent(new Event('pagehide'))
    tracker.send('custom_event')
    tracker.flush()

    expect(order).toEqual(['beacon', 'flush', 'beacon', 'flush', 'beacon'])
  })

  it('track·setUserId가 던져도 수집과 상태 변경을 마치고 경고는 1회다', async () => {
    const c = client()
    c.track.mockImplementation(() => {
      throw new Error('boom')
    })
    c.setUserId.mockImplementation(() => {
      throw new Error('boom')
    })
    tracker.setConsent(true)
    tracker.init({
      key: 'test-space',
      endpoint: '/collect',
      amplitude: { client: c, events: ['*'] },
    })
    tracker.identify('u1')
    tracker.send('custom_event')
    await drain()

    expect(events().map((e) => e.name)).toEqual(['page_view', 'custom_event'])
    expect(tracker.ids().user?.id).toBe('u1')
    expect(c.track).toHaveBeenCalledTimes(2)
    const failed = warn.mock.calls.filter((call: unknown[]) =>
      String(call[0]).includes('E_AMPLITUDE_CALL_FAILED'),
    )
    expect(failed).toHaveLength(1)
  })
})

/**
 * Next Pages Router의 `next/head`는 `pushState` 다음 태스크의 렌더 커밋 뒤에 `<title>`을 바꾼다.
 * 전환 `page_view`를 그보다 먼저 만들면 이전 화면의 제목이 실린다.
 */
describe('Tracker — 전환 page_view는 렌더 뒤에 만든다', () => {
  let tracker: Tracker
  let frames: FrameRequestCallback[]

  /** 쌓인 rAF 콜백을 한 프레임만큼 실행한다 */
  function frame(): void {
    const run = frames
    frames = []
    for (const cb of run) cb(0)
  }

  function views(): { url: string; title?: string }[] {
    const pending = tracker.events().filter((event) => event.name === 'page_view')
    return pending.map(({ page }) => ({ url: page.url, title: page.title }))
  }

  function go(path: string): void {
    location.href = `https://space.test${path}`
    history.pushState(null, '', path)
  }

  beforeEach(() => {
    vi.useFakeTimers()
    setupGlobals()
    frames = []
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb))
    delete (globalThis as unknown as Record<string, unknown>).__bstageRouteHook
    tracker = new Tracker()
    tracker.init({ key: 'test-space', endpoint: '/collect' })
  })

  afterEach(() => {
    tracker.destroy()
    delete (globalThis as unknown as Record<string, unknown>).__bstageRouteHook
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('렌더가 바꾼 제목을 싣는다', async () => {
    go('/next')
    await tick()
    document.title = '다음 화면'
    expect(views()).toHaveLength(1)

    frame()
    frame()

    expect(views()).toHaveLength(2)
    expect(views()[1]).toEqual({ url: 'https://space.test/next', title: '다음 화면' })
  })

  it('프레임이 오지 않아도(숨은 탭) 상한 뒤에 만든다', async () => {
    go('/next')
    await tick()
    expect(views()).toHaveLength(1)

    await vi.advanceTimersByTimeAsync(100)

    expect(views()).toHaveLength(2)
  })

  it('기다리는 중에 정지하면 만들지 않는다', async () => {
    go('/next')
    await tick()
    tracker.destroy()

    frame()
    frame()
    await vi.advanceTimersByTimeAsync(100)
    await tick()

    expect(events().filter((event) => event.name === 'page_view')).toHaveLength(1)
  })

  it('기다리는 중에 URL이 다시 바뀌면 최종 URL로 1건만 만든다', async () => {
    go('/a')
    go('/b')
    await tick()

    frame()
    frame()
    await vi.advanceTimersByTimeAsync(100)

    expect(views().map((view) => view.url)).toEqual([
      'https://space.test/event-board',
      'https://space.test/b',
    ])
  })
})

describe('Tracker — 웹뷰 브릿지', () => {
  let tracker: Tracker
  let warn: ReturnType<typeof vi.spyOn>
  const config = { key: 'test-space', endpoint: '/collect' }

  function bridge(value: unknown): void {
    ;(globalThis as unknown as Record<string, unknown>).__bstageBridge = value
  }

  function update(value: unknown): void {
    bridge(value)
    dispatchEvent(new CustomEvent('bstage-bridge', { detail: value }))
  }

  function agreed(extra: Record<string, unknown> = {}): Record<string, unknown> {
    return { v: 1, consent: true, bId: 'app-b', sId: 'app-s', startedAt: Date.now(), ...extra }
  }

  function warned(code: string): unknown[][] {
    return warn.mock.calls.filter((call: unknown[]) => String(call[0]).includes(code))
  }

  async function drain(): Promise<void> {
    await tick()
    await vi.advanceTimersByTimeAsync(FLUSH_WAIT)
    await tick()
  }

  beforeEach(() => {
    vi.useFakeTimers()
    setupGlobals()
    delete (globalThis as unknown as Record<string, unknown>).__bstageRouteHook
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    tracker = new Tracker()
  })

  afterEach(() => {
    tracker.destroy()
    delete (globalThis as unknown as Record<string, unknown>).__bstageRouteHook
    delete (globalThis as unknown as Record<string, unknown>).__bstageBridge
    warn.mockRestore()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('동의 브릿지의 bId·sId·userId를 저장소에 쓰지 않고 쓰며, 세션을 굴리지 않는다', async () => {
    bridge(agreed({ userId: 'u1' }))
    tracker.init(config)
    await vi.advanceTimersByTimeAsync(31 * 60 * 1000)
    tracker.send('custom_event')
    await drain()

    expect(events().map((e) => e.name)).toEqual(['page_view', 'custom_event'])
    for (const batch of sent) {
      expect(batch).toMatchObject({ bId: 'app-b', sId: 'app-s', user: { id: 'u1' } })
    }
    expect(document.cookie).toBe('')
  })

  it('미동의 브릿지는 웹의 동의보다 앞선다', async () => {
    tracker.setConsent(true)
    bridge({ v: 1, consent: false })
    tracker.init(config)
    tracker.send('custom_event')
    await drain()

    expect(sent).toHaveLength(1)
    expect(sent[0]).not.toHaveProperty('bId')
    expect(sent[0]).not.toHaveProperty('sId')
    expect(sent[0]?.consent).toEqual({ analytics: false })
    expect(sent[0]?.evts.map((e) => e.name)).toEqual(['page_view', 'custom_event'])
  })

  it('bstage-bridge 갱신을 이전 이벤트를 flush한 뒤 반영한다', async () => {
    bridge(agreed({ userId: 'u1' }))
    tracker.init(config)
    tracker.send('custom_event')
    update({ v: 1, consent: false })
    await tick()
    expect(sent.map((batch) => batch.consent.analytics)).toEqual([true])
    expect(sent[0]?.evts.map((e) => e.name)).toEqual(['page_view', 'custom_event'])

    tracker.send('rec_click', { section: 'rec', itemId: 'i1' })
    update(agreed({ bId: 'b2', sId: 's2' }))
    tracker.send('custom_event')
    await drain()

    expect(sent.map((batch) => batch.consent.analytics)).toEqual([true, false, true])
    expect(sent[1]).not.toHaveProperty('bId')
    expect(sent[2]).toMatchObject({ bId: 'b2', sId: 's2' })
    expect(sent[2]).not.toHaveProperty('user')
  })

  it('브릿지가 있는 동안 공개 setConsent·identify·reset은 상태를 바꾸지 않고 경고는 1회다', () => {
    bridge(agreed({ userId: 'u1' }))
    tracker.init(config)
    tracker.setConsent(false)
    tracker.identify('u2')
    tracker.reset()

    expect(tracker.ids()).toMatchObject({
      bId: 'app-b',
      sId: 'app-s',
      user: { id: 'u1' },
      consent: { analytics: true },
    })
    expect(warned('E_BRIDGE_OWNS_STATE')).toHaveLength(1)
  })

  it('Amplitude 연동에 브릿지 값을 1회씩 넘기고, 선택 메서드가 없는 client도 연동을 유지한다', () => {
    const base = () => ({
      track: vi.fn(),
      flush: vi.fn(),
      setUserId: vi.fn(),
      setOptOut: vi.fn(),
      reset: vi.fn(),
    })
    const full = { ...base(), setDeviceId: vi.fn(), setSessionId: vi.fn() }
    bridge(agreed({ userId: 'u1', ampDeviceId: 'd1', ampSessionId: 1700000000000 }))
    tracker.init({ ...config, amplitude: { client: full, events: ['*'] } })

    expect(full.setDeviceId.mock.calls).toEqual([['d1']])
    expect(full.setSessionId.mock.calls).toEqual([[1700000000000]])
    expect(full.setUserId.mock.calls).toEqual([['u1']])
    expect(full.setOptOut.mock.calls).toEqual([[false]])

    tracker.destroy()
    delete (globalThis as unknown as Record<string, unknown>).__bstageRouteHook
    const bare = base()
    tracker.init({ ...config, amplitude: { client: bare, events: ['*'] } })

    expect(bare.setUserId.mock.calls).toEqual([['u1']])
    expect(bare.track.mock.calls.map(([type]) => type)).toEqual(['page_view'])
    expect(warned('E_AMPLITUDE')).toHaveLength(0)
  })

  it('형식이 틀린 브릿지는 경고 1회 뒤 웹 자체 값으로 동작한다', async () => {
    tracker.setConsent(true)
    bridge({ v: 2, consent: true, bId: 'app-b', sId: 'app-s', startedAt: 1 })
    tracker.init(config)
    update({ v: 1, consent: true })
    await drain()

    const own = sent[0]?.bId
    expect(own).toBeDefined()
    expect(own).not.toBe('app-b')
    expect(warned('E_BRIDGE_INVALID')).toHaveLength(1)
  })
})
