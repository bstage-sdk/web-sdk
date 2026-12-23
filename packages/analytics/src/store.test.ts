import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { canScope, cookies } from './store.js'

/** `document.cookie` 쓰기를 기록하고, `accept`가 받은 줄만 이름별로 보관하는 최소 쿠키 저장소 */
function stubJar(accept: (line: string) => boolean = () => true): string[] {
  const writes: string[] = []
  const jar = new Map<string, string>()
  vi.stubGlobal('document', {
    get cookie() {
      return [...jar].map(([name, value]) => `${name}=${value}`).join('; ')
    },
    set cookie(line: string) {
      writes.push(line)
      if (!accept(line)) return
      const [pair = ''] = line.split('; ')
      const at = pair.indexOf('=')
      const name = pair.slice(0, at)
      if (line.includes('max-age=0')) jar.delete(name)
      else jar.set(name, pair.slice(at + 1))
    },
  })
  return writes
}

describe('cookies', () => {
  let writes: string[]

  beforeEach(() => {
    writes = stubJar()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('domain이 없으면 호스트 전용 쿠키 문자열을 그대로 쓴다', () => {
    const store = cookies()
    store.set('_bsa_bid', 'v', 10)
    store.remove('_bsa_bid')

    expect(writes).toEqual([
      '_bsa_bid=v; path=/; max-age=10; SameSite=Lax; Secure',
      '_bsa_bid=; path=/; max-age=0; SameSite=Lax',
    ])
  })

  it('domain이 있으면 쓰기와 지우기 모두 domain을 붙인다', () => {
    const store = cookies('example.com')
    store.set('_bsa_bid', 'v', 10)
    store.remove('_bsa_bid')

    expect(writes).toEqual([
      '_bsa_bid=v; path=/; max-age=10; SameSite=Lax; Secure; domain=example.com',
      '_bsa_bid=; path=/; max-age=0; SameSite=Lax; domain=example.com',
    ])
  })
})

describe('canScope', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('domain 쿠키가 읽히면 true이고 확인용 쿠키를 남기지 않는다', () => {
    stubJar()

    expect(canScope('example.com')).toBe(true)
    expect(document.cookie).toBe('')
  })

  it('브라우저가 domain 쿠키를 버리면 false', () => {
    stubJar((line) => !line.includes('domain='))

    expect(canScope('co.kr')).toBe(false)
  })
})
