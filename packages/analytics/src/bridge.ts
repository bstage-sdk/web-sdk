/**
 * 앱이 웹뷰에 주입한 식별자·동의 상태를 읽는다. 전역에 SDK 함수를 내놓지 않는다.
 *
 * 계약: 앱이 문서 시작 시점에 `window.__bstageBridge`를 정의하고, 값이 바뀌면 새 객체로 바꾼 뒤
 * `bstage-bridge` 이벤트(`CustomEvent` · `detail`은 같은 객체)를 보낸다.
 *
 * @module
 */

export const BRIDGE_KEY = '__bstageBridge'
export const BRIDGE_EVENT = 'bstage-bridge'
/** 문자열 값의 최대 길이. 넘으면 브릿지 전체를 버린다 */
export const BRIDGE_TEXT_MAX = 256

/** 앱이 주입하는 값(`v: 1`). 미동의면 `consent: false`만 있다 */
export interface BridgeState {
  consent: boolean
  bId?: string
  sId?: string
  /** 앱 세션 시작 시각(ms) */
  startedAt?: number
  userId?: string
  ampDeviceId?: string
  ampSessionId?: number
}

/** 형식이 맞으면 값을, 틀리면 `null`을 돌려준다. 동의 상태면 `bId`·`sId`·`startedAt`이 있어야 한다 */
export function readBridge(value: unknown): BridgeState | null {
  if (typeof value !== 'object' || value === null) return null
  const raw = value as Record<string, unknown>
  if (raw.v !== 1 || typeof raw.consent !== 'boolean') return null
  // TODO(v2 #12): 미동의면 식별자를 싣지 않는 계약이라 나머지 필드는 읽지 않는다
  if (!raw.consent) return { consent: false }

  const { bId, sId, startedAt, userId, ampDeviceId, ampSessionId } = raw
  if (!isText(bId) || !isText(sId) || !isTime(startedAt)) return null
  if (userId !== undefined && !isText(userId)) return null
  if (ampDeviceId !== undefined && !isText(ampDeviceId)) return null
  if (ampSessionId !== undefined && !isTime(ampSessionId)) return null

  return {
    consent: true,
    bId,
    sId,
    startedAt,
    ...(userId === undefined ? {} : { userId }),
    ...(ampDeviceId === undefined ? {} : { ampDeviceId }),
    ...(ampSessionId === undefined ? {} : { ampSessionId }),
  }
}

function isText(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= BRIDGE_TEXT_MAX
}

function isTime(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}
