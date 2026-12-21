/**
 * 주입받은 Amplitude 객체로 이벤트와 상태를 넘긴다. 패키지를 import하지 않고 구조 타입
 * (`AmplitudeClient`)만 쓴다. 경고 코드는 `config.ts`의 표에 있다.
 *
 * @module
 */
import type { Allow } from './config.js'
import type { IdSnapshot } from './identity.js'
import type { AmplitudeClient, AmplitudeOptions, Event } from './types.js'

/** 문자열 값의 최대 길이. 넘으면 자른다 */
export const TEXT_MAX = 1024

/** `init`이 만든 연동 상태. `failed`는 경고를 1회로 묶는다 */
export interface Link {
  client: AmplitudeClient
  allow: Allow
  failed?: boolean
}

export interface AmplitudeEvent {
  type: string
  props: Record<string, unknown>
  options: AmplitudeOptions
}

/**
 * 보낼 이벤트면 `track` 인자로 바꾸고, 아니면 `null`이다. 던지지 않는다.
 *
 * - 동의 상태이고 `bId`가 있는 스냅숏만 보낸다.
 * - 속성은 `params` 사본에 `page`·`bId`·`evtId`를 덮어 만든다(원본은 버퍼가 쥐고 있다).
 * - 문자열은 `TEXT_MAX`에서 자르고, `undefined` 값은 키째 뺀다.
 */
export function toEvent(event: Event, snapshot: IdSnapshot, allow: Allow): AmplitudeEvent | null {
  if (!snapshot.consent.analytics || !snapshot.bId) return null
  if (allow === 'none') return null
  if (allow !== 'all' && !allow.has(event.name)) return null

  const props = clean({
    ...event.params,
    page: event.page,
    bId: snapshot.bId,
    evtId: event.evtId,
  }) as Record<string, unknown>
  const options: AmplitudeOptions = { time: event.ts }
  const userId = snapshot.user?.id
  if (userId) options.user_id = userId
  return { type: event.name, props, options }
}

/** 주입 객체 호출 하나를 격리한다. 던지면 연결당 1회 경고하고 돌아간다 */
export function call(link: Link, fn: (client: AmplitudeClient) => unknown): void {
  try {
    fn(link.client)
  } catch (error) {
    if (link.failed) return
    link.failed = true
    console.warn(
      `[bstage-analytics] E_AMPLITUDE_CALL_FAILED: amplitude client call threw; analytics continues (${String(error)})`,
    )
  }
}

/** 이벤트 1건을 넘긴다. 변환도 같은 격리 안에서 한다 */
export function relay(link: Link | null, event: Event, snapshot: IdSnapshot | null): void {
  if (!link || !snapshot) return
  call(link, (client) => {
    const out = toEvent(event, snapshot, link.allow)
    if (out) client.track(out.type, out.props, out.options)
  })
}

function clean(value: unknown): unknown {
  if (typeof value === 'string') return value.slice(0, TEXT_MAX)
  if (Array.isArray(value)) return value.map(clean)
  if (value === null || typeof value !== 'object') return value
  // `Object.fromEntries`라 `__proto__` 키도 프로토타입이 아닌 값으로 남는다
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => [k, clean(v)]),
  )
}
