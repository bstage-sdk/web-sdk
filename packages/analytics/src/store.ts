export interface Store {
  get(name: string): string | null
  set(name: string, value: string, maxAge: number): void
  remove(name: string): void
}

const PROBE = '_bsa_probe'

export function cookies(domain?: string): Store {
  const scope = domain ? `; domain=${domain}` : ''
  return {
    get(name) {
      const prefix = `${name}=`
      for (const chunk of document.cookie.split('; ')) {
        if (!chunk.startsWith(prefix)) continue
        const raw = chunk.slice(prefix.length)
        try {
          return decodeURIComponent(raw)
        } catch {
          return null
        }
      }
      return null
    },

    set(name, value, maxAge) {
      const v = encodeURIComponent(value)
      document.cookie = `${name}=${v}; path=/; max-age=${maxAge}; SameSite=Lax; Secure${scope}`
    },

    remove(name) {
      document.cookie = `${name}=; path=/; max-age=0; SameSite=Lax${scope}`
    },
  }
}

export const cookieStore = cookies()

/** 브라우저는 public suffix 등 받을 수 없는 domain의 쿠키를 오류 없이 버린다 — 써 보고 읽혀야 쓸 수 있다 */
export function canScope(domain: string): boolean {
  const store = cookies(domain)
  store.set(PROBE, '1', 10)
  const ok = store.get(PROBE) === '1'
  store.remove(PROBE)
  return ok
}
