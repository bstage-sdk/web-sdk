import { describe, expect, it } from 'vitest'
import { agentsMd, agentsManagedBody } from './agentsMd.js'
import { AGENTS_MANAGED_VERSION } from './agentsMdRegion.js'

const opts = { space: 'acme', projectName: 'acme-templates' } as const

describe('AGENTS.md 관리 영역 — kind 분기', () => {
  it('kind 기본값은 sdk다 (기존 호출부 무변경)', () => {
    expect(agentsManagedBody({ ...opts })).toBe(agentsManagedBody({ ...opts, kind: 'sdk' }))
  })

  it('sdk 본문은 기존 내용에 배포 절이 더해진 것이다', () => {
    const body = agentsManagedBody({ ...opts, kind: 'sdk' })
    expect(body).toContain('template.tsx')
    expect(body).toContain('createTemplate')
    expect(body).toContain('## 배포')
  })

  it('liquid 본문에는 React·Shadow DOM 서술이 없다', () => {
    const body = agentsManagedBody({ ...opts, kind: 'liquid' })
    expect(body).not.toContain('template.tsx')
    expect(body).not.toContain('createTemplate')
    expect(body).not.toContain('Shadow DOM')
  })

  it('liquid 본문에는 디자인 토큰·API 호출 절이 없다', () => {
    const body = agentsManagedBody({ ...opts, kind: 'liquid' })
    expect(body).not.toContain('디자인 토큰')
    expect(body).not.toContain('BstageClient')
    expect(body).not.toContain('client.get')
  })

  it('liquid 본문은 liquid 구조 규약을 담는다', () => {
    const body = agentsManagedBody({ ...opts, kind: 'liquid' })
    expect(body).toContain('template.liquid')
    expect(body).toContain('public/user')
    expect(body).toContain('data.json')
    expect(body).toContain('## 배포')
  })

  it('세 kind 모두 프로젝트 정체성(space·레포)을 적는다', () => {
    for (const kind of ['sdk', 'liquid', 'mixed'] as const) {
      const body = agentsManagedBody({ ...opts, kind })
      expect(body).toContain('**Space**: acme')
      expect(body).toContain('`acme-templates`')
    }
  })

  it('liquid 본문은 sdk와의 공존을 막지 않는다', () => {
    const body = agentsManagedBody({ ...opts, kind: 'liquid' })
    expect(body).not.toMatch(/섞지 않는다|콘솔이 빌드하지 못한다/)
  })

  it('mixed 본문은 두 구조와 공존 규칙(sdk 페이지 user·admin 금지 · dev --kind)을 담는다', () => {
    const body = agentsManagedBody({ ...opts, kind: 'mixed', target: 'user' })
    expect(body).toContain('src/pages')
    expect(body).toContain('template.tsx')
    expect(body).toContain('createTemplate')
    expect(body).toContain('public/user')
    expect(body).toContain('template.liquid')
    expect(body).toContain('src/pages/user')
    expect(body).toContain('bstage dev --kind liquid')
    expect(body).toContain('## 배포')
    expect(body).not.toMatch(/섞지 않는다|콘솔이 빌드하지 못한다/)
  })

  it('mixed 본문은 두 kind의 금지 사항을 함께 든다', () => {
    const body = agentsManagedBody({ ...opts, kind: 'mixed' })
    expect(body).toContain('Shadow DOM')
    expect(body).toContain('{% render %}')
    expect(body).toContain('lounges')
  })
})

describe('정체성 값 방어', () => {
  // 정제는 cli가 하지만, 개행이 섞이면 관리 영역 마커가 깨져 복구가 안 된다 — 여기서도 막는다.
  it('개행이 든 space·projectName은 거부한다', () => {
    expect(() => agentsManagedBody({ space: 'acme', projectName: 'a\nb' })).toThrow()
    expect(() => agentsManagedBody({ space: 'a\nb', projectName: 'acme' })).toThrow()
    expect(() => agentsMd({ space: 'acme', projectName: 'a\r\nb' })).toThrow()
  })
})

describe('관리 영역 버전', () => {
  it('본문이 바뀌었으므로 21이다', () => {
    expect(AGENTS_MANAGED_VERSION).toBe(21)
  })
})

describe('웹폰트 안내', () => {
  it.each([
    ['sdk', ['src/pages/<경로>/fonts.json']],
    ['liquid', ['public/{user|admin}/{name}/fonts.json']],
    ['mixed', ['src/pages/<경로>/fonts.json', 'public/{user|admin}/{name}/fonts.json']],
  ] as const)('%s 본문은 외부 폰트 링크 대신 fonts.json을 안내한다', (kind, paths) => {
    const body = agentsManagedBody({ ...opts, kind })
    for (const path of paths) expect(body).toContain(path)
    expect(body).toContain('@import')
    expect(body).toContain('GET /api/v1/webfonts')
  })

  it('sdk 본문은 위젯이 아직 지원되지 않는다고 적는다', () => {
    expect(agentsManagedBody({ ...opts, kind: 'sdk' })).toContain(
      '위젯(`src/slots`)은 아직 지원하지 않는다',
    )
  })
})

describe('AGENTS.md 템플릿 name 규칙', () => {
  // 빌드는 name 을 Custom Element 형식·레포 안 고유성으로만 검사하고, 배포 경로는 폴더가 정한다.
  // "폴더명과 동일" 이라는 강제되지 않는 규칙을 다시 적지 않게 막는다.
  it.each(['sdk', 'mixed'] as const)(
    '%s 본문은 name 이 폴더명과 같아야 한다고 하지 않는다',
    (kind) => {
      const body = agentsManagedBody({ space: 'acme', projectName: 'acme', kind })
      expect(body).not.toMatch(/폴더명과 (동일|일치)/)
      expect(body).toContain('폴더명과 같을 필요가 없다')
    },
  )
})

describe('AGENTS.md 배포 절 — 페이지 생성', () => {
  it.each(['sdk', 'liquid', 'mixed'] as const)(
    '%s 본문은 페이지 생성을 bstage placement create로 안내한다',
    (kind) => {
      const body = agentsManagedBody({ ...opts, kind })
      expect(body).toContain('bstage placement create')
      expect(body).not.toMatch(/배치\(페이지\) 생성과 레포 연결은/)
    },
  )
})

describe('AGENTS.md 어드민 API 안내', () => {
  // 어드민 게이트웨이가 열렸다 — 어드민 템플릿도 같은 BstageClient로 부른다(로그인 쿠키 + MANAGEMENT 키).
  // "유저단 API만 지원·어드민용 API는 미지원"이라는 옛 문장이 다시 들어오지 않게 막는다.
  it.each(['sdk', 'mixed'] as const)('%s 본문은 어드민 API를 미지원이라고 하지 않는다', (kind) => {
    const body = agentsManagedBody({ space: 'acme', projectName: 'acme', kind })
    expect(body).not.toMatch(/유저단 API만|어드민용 API는 미지원|어드민 API 호출 경로는 없/)
    expect(body).toContain('MANAGEMENT 키')
    expect(body).toContain('반드시 사용자에게 먼저 확인')
  })
})
