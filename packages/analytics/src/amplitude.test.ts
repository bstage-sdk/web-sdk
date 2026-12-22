import { describe, expect, it } from 'vitest'
import { toEvent } from './amplitude.js'
import { allowOf } from './config.js'
import golden from './golden/amplitude.json'
import type { IdSnapshot } from './identity.js'
import type { Event } from './types.js'

type Case = {
  name: string
  input: { event: Event; snapshot: IdSnapshot; events?: string[] }
  output: unknown
}

// ⛔ 앱 SDK가 이 fixture를 바이트 그대로 복사해 같은 사례를 검사한다 — 바꾸면 앱 쪽 사본도 함께 바꾼다
describe('toEvent', () => {
  it('골든 fixture의 모든 사례와 일치한다', () => {
    for (const { name, input, output } of golden as unknown as Case[]) {
      const { event, snapshot, events } = input
      expect(toEvent(event, snapshot, allowOf(events)), name).toEqual(output)
    }
  })
})
