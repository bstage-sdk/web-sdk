#!/usr/bin/env node
// 의존성 취약점 게이트 — 런타임 의존(직접·간접 모두)에 high/critical 권고가 있으면 PR 을 막는다.
// (AWS Security Agent 21·22차: 새 런타임 의존성이 CVE 를 달고 들어와도 알아챌 단계가 없었다.)
//
// BASELINE: 기한부로 받아들인 권고. 지금은 비어 있다. 넣을 때는 항목마다 권고 id·패키지·설치 버전·허용 경로(via)·만료일·
//   사유·조치 계획·승인 근거를 둔다. 한 finding 은 id·패키지·버전이 같고, 그 finding 의 **모든** 경로가 via 중 하나와
//   같거나 그 아래(" > " 로 이어짐, exact 면 같을 때만)일 때만 기준선으로 본다.
// 만료일이 지난 항목은 감사 결과와 상관없이 실패한다. 새 권고는 여기 넣지 말고 버전을 올린다.
import { spawnSync } from 'node:child_process'

const BASELINE = []
const BLOCKING = new Set(['high', 'critical'])

const today = new Date().toISOString().slice(0, 10)
const expired = BASELINE.filter((b) => b.expires < today)
if (expired.length > 0) {
  console.error(
    '기준선 만료 — 업그레이드하거나 검토 후 기한을 다시 정하세요:\n  ' +
      expired
        .map((b) => `${b.id} ${b.module}@${b.version} (만료 ${b.expires}; ${b.remediation})`)
        .join('\n  '),
  )
  process.exit(1)
}

const r = spawnSync('pnpm', ['audit', '--prod', '--json'], {
  encoding: 'utf-8',
  maxBuffer: 64 << 20,
})
let report
try {
  report = JSON.parse(r.stdout)
} catch {
  // 감사 서버에 닿지 못하면 통과시키지 않는다(fail-closed).
  console.error('pnpm audit 결과를 읽지 못했습니다:\n' + (r.stderr || r.stdout).slice(0, 2000))
  process.exit(1)
}
if (report.error) {
  console.error('pnpm audit 오류: ' + JSON.stringify(report.error).slice(0, 2000))
  process.exit(1)
}

const norm = (p) => p.split(/\s*>\s*/).join(' > ')
const within = (path, b) =>
  b.via.some((v) => path === v || (!b.exact && path.startsWith(`${v} > `)))
const baselineFor = (a, f, paths) =>
  BASELINE.find(
    (b) =>
      b.id === a.github_advisory_id &&
      b.module === a.module_name &&
      b.version === f.version &&
      paths.length > 0 &&
      paths.every((p) => within(p, b)),
  )

const blocked = []
const warned = []
for (const a of Object.values(report.advisories ?? {})) {
  if (!BLOCKING.has(a.severity)) continue
  for (const f of a.findings ?? []) {
    const line = `${a.severity.toUpperCase()} ${a.github_advisory_id} ${a.module_name}@${f.version} → ${a.patched_versions}`
    const paths = (f.paths ?? []).map(norm)
    const b = baselineFor(a, f, paths)
    if (b) warned.push(`${line} (기준선, ${b.expires} 까지 — ${b.remediation})`)
    else blocked.push(`${line}\n    ${paths.join('\n    ')}`)
  }
}

if (warned.length > 0) {
  console.log(`경고 — 기준선 권고 ${warned.length}건:\n  ${warned.join('\n  ')}`)
}
if (blocked.length > 0) {
  console.error(
    `런타임 의존에 high/critical 권고 ${blocked.length}건 — 패치 버전으로 올리세요:\n  ${blocked.join('\n  ')}`,
  )
  process.exit(1)
}
console.log('기준선 밖 high/critical 권고 없음')
