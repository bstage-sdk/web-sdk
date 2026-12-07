import { describe, expect, it } from 'vitest'
import { createNonce, createSession } from '../protocol/session.js'
import {
  buildFrameCsp,
  createSrcdoc,
  MAX_FONT_STYLESHEETS,
  type CreateSrcdocOptions,
} from './createSrcdoc.js'

/**
 * 템플릿 웹폰트. 플랫폼이 카탈로그 폰트를 assetOrigin에 미러링한 `fonts.css`만 `<link>`로 싣는다.
 * CSP는 넓히지 않는다(style-src·font-src가 이미 assetOrigin).
 */

const NONCE = createNonce()
const ASSET = 'https://cdn.example.com'
const OPTS: CreateSrcdocOptions = {
  nonce: NONCE,
  session: createSession(),
  hostOrigin: 'https://host.example.com',
  assetOrigin: ASSET,
  entryUrl: `${ASSET}/t/template.js`,
  elementName: 'x-tpl',
  title: 't',
}

const FONT_A = `${ASSET}/3pp-templates/_webfonts/v1/gowun-batang/3/fonts.css`
const FONT_B = `${ASSET}/3pp-templates/_webfonts/v1/jua/1/fonts.css`

function linksOf(html: string): string[] {
  return html.split('\n').filter((line) => line.startsWith('<link '))
}

describe('fontStylesheets — 기본 동작 보존', () => {
  it('옵션이 없으면 빈 배열과 바이트 단위로 같고 <link>가 없다', () => {
    const base = createSrcdoc(OPTS)
    expect(createSrcdoc({ ...OPTS, fontStylesheets: [] })).toBe(base)
    expect(base).not.toContain('<link')
  })

  it('링크 줄만 더해진다 — 링크 줄을 빼면 옵션 없는 문서와 같다', () => {
    const base = createSrcdoc(OPTS)
    const withFonts = createSrcdoc({ ...OPTS, fontStylesheets: [FONT_A, FONT_B] })
    const stripped = withFonts
      .split('\n')
      .filter((line) => !line.startsWith('<link '))
      .join('\n')
    expect(stripped).toBe(base)
  })

  it('CSP는 바뀌지 않는다', () => {
    const withFonts = createSrcdoc({ ...OPTS, fontStylesheets: [FONT_A] })
    const csp = /http-equiv="Content-Security-Policy" content="([^"]*)"/.exec(withFonts)?.[1]
    expect(csp?.replace(/&#39;/g, "'")).toBe(buildFrameCsp(NONCE, ASSET))
  })
})

describe('fontStylesheets — 렌더링', () => {
  it('주어진 순서대로 CSP meta 바로 뒤, 토큰 <style> 앞에 crossorigin 없이 싣는다', () => {
    const html = createSrcdoc({ ...OPTS, fontStylesheets: [FONT_B, FONT_A] })
    const lines = html.split('\n')
    const cspIndex = lines.findIndex((l) =>
      l.startsWith('<meta http-equiv="Content-Security-Policy"'),
    )
    expect(lines[cspIndex + 1]).toBe(`<link rel="stylesheet" href="${FONT_B}">`)
    expect(lines[cspIndex + 2]).toBe(`<link rel="stylesheet" href="${FONT_A}">`)
    const firstStyle = lines.findIndex((l) => l.startsWith('<style>'))
    expect(firstStyle).toBeGreaterThan(cspIndex + 2)
    expect(html).not.toMatch(/crossorigin/i)
  })

  it(`최대 ${MAX_FONT_STYLESHEETS}개까지 받는다`, () => {
    const hrefs = Array.from(
      { length: MAX_FONT_STYLESHEETS },
      (_, i) => `${ASSET}/3pp-templates/_webfonts/v1/f${i}/1/fonts.css`,
    )
    expect(linksOf(createSrcdoc({ ...OPTS, fontStylesheets: hrefs }))).toHaveLength(
      MAX_FONT_STYLESHEETS,
    )
  })

  it('같은 주소는 한 번만 싣는다(첫 위치 유지)', () => {
    const html = createSrcdoc({ ...OPTS, fontStylesheets: [FONT_B, FONT_A, FONT_B] })
    expect(linksOf(html)).toEqual([
      `<link rel="stylesheet" href="${FONT_B}">`,
      `<link rel="stylesheet" href="${FONT_A}">`,
    ])
  })

  it('탭·개행은 URL 정규화로 빠진 값이 실린다', () => {
    const html = createSrcdoc({
      ...OPTS,
      fontStylesheets: [`${ASSET}/_webfonts/v1/ju\ta/1/fonts.\ncss`],
    })
    expect(linksOf(html)).toEqual([
      `<link rel="stylesheet" href="${ASSET}/_webfonts/v1/jua/1/fonts.css">`,
    ])
  })

  it('assetOrigin의 포트·대소문자 정규화와 같은 origin이면 받는다', () => {
    const html = createSrcdoc({
      ...OPTS,
      assetOrigin: 'https://cdn.example.com:8443',
      entryUrl: 'https://cdn.example.com:8443/t/template.js',
      fontStylesheets: ['https://CDN.example.com:8443/_webfonts/v1/jua/1/fonts.css'],
    })
    expect(linksOf(html)).toEqual([
      '<link rel="stylesheet" href="https://cdn.example.com:8443/_webfonts/v1/jua/1/fonts.css">',
    ])
  })
})

describe('fontStylesheets — 입력 검증', () => {
  it.each([
    ['URL이 아님', 'not a url'],
    ['상대 경로', '/3pp-templates/_webfonts/v1/jua/1/fonts.css'],
    ['다른 호스트', 'https://fonts.googleapis.com/_webfonts/v1/jua/1/fonts.css'],
    ['같은 호스트 다른 스킴', 'http://cdn.example.com/_webfonts/v1/jua/1/fonts.css'],
    ['같은 호스트 다른 포트', 'https://cdn.example.com:444/_webfonts/v1/jua/1/fonts.css'],
    ['username', 'https://u@cdn.example.com/_webfonts/v1/jua/1/fonts.css'],
    ['username·password', 'https://u:p@cdn.example.com/_webfonts/v1/jua/1/fonts.css'],
    ['/_webfonts/ 경로 아님', `${ASSET}/3pp-templates/v1/jua/1/fonts.css`],
    ['_webfonts가 경로 구간이 아님', `${ASSET}/x_webfonts/v1/jua/1/fonts.css`],
    ['.css로 끝나지 않음', `${ASSET}/_webfonts/v1/jua/1/fonts.js`],
    ['쿼리에만 .css', `${ASSET}/_webfonts/v1/jua/1/fonts?x=.css`],
    ['쿼리', `${ASSET}/_webfonts/v1/jua/1/fonts.css?v=1`],
    ['프래그먼트', `${ASSET}/_webfonts/v1/jua/1/fonts.css#x`],
    ['fonts.css가 아님', `${ASSET}/_webfonts/v1/jua/1/evil.css`],
    ['v1 없음', `${ASSET}/_webfonts/jua/1/fonts.css`],
    ['_webfonts 아래 임의 깊이', `${ASSET}/_webfonts/v1/jua/1/x/fonts.css`],
    ['퍼센트 인코딩 슬래시', `${ASSET}/_webfonts/v1/..%2Fevil/1/fonts.css`],
    ['퍼센트 인코딩 앞 구간', `${ASSET}/t%2F/_webfonts/v1/jua/1/fonts.css`],
    ['따옴표 든 slug', `${ASSET}/_webfonts/v1/a'b/1/fonts.css`],
    ['대문자 slug', `${ASSET}/_webfonts/v1/Jua/1/fonts.css`],
    ['rev 0', `${ASSET}/_webfonts/v1/jua/0/fonts.css`],
    ['javascript:', 'javascript:alert(1)//_webfonts/a.css'],
    ['data:', 'data:text/css,/_webfonts/a.css'],
  ])('%s → TypeError', (_label, href) => {
    expect(() => createSrcdoc({ ...OPTS, fontStylesheets: [FONT_A, href] })).toThrow(
      /^\[bstage-bridge\] fontStylesheets/,
    )
    expect(() => createSrcdoc({ ...OPTS, fontStylesheets: [href] })).toThrow(TypeError)
  })

  it('문자열이 아닌 항목 → TypeError', () => {
    expect(() => createSrcdoc({ ...OPTS, fontStylesheets: [1 as never] })).toThrow(TypeError)
  })

  it('배열이 아니면 TypeError', () => {
    expect(() => createSrcdoc({ ...OPTS, fontStylesheets: FONT_A as never })).toThrow(TypeError)
  })

  it(`${MAX_FONT_STYLESHEETS}개를 넘으면 TypeError`, () => {
    const hrefs = Array.from(
      { length: MAX_FONT_STYLESHEETS + 1 },
      (_, i) => `${ASSET}/_webfonts/v1/f${i}/1/fonts.css`,
    )
    expect(() => createSrcdoc({ ...OPTS, fontStylesheets: hrefs })).toThrow(
      /^\[bstage-bridge\] fontStylesheets는 최대 4개입니다$/,
    )
  })
})
