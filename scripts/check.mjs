#!/usr/bin/env node
/**
 * Release self-check: manifest contract, artifact sanity, copy parity, budget.
 *
 * Runs with no dependencies and exits non-zero on the first failing check so CI
 * (or a human) can rely on it before packing.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const failures = []
const notes = []

function fail(message) {
  failures.push(message)
}

function ok(condition, message) {
  if (!condition) fail(message)
}

const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))

// ---- manifest -----------------------------------------------------------------
ok(pkg.name === 'dsh-multiview', 'package name must be dsh-multiview')
ok(typeof pkg.version === 'string' && /^\d+\.\d+\.\d+$/.test(pkg.version), 'version must be semver')
ok(pkg.license === 'MIT', 'license must be MIT')
ok(pkg.engines !== undefined && typeof pkg.engines.dsh === 'string', 'engines.dsh is required')
/* The range must accept every version this project is verified on, and must
   not accept a line we have never run. Measured with a local implementation of
   node-semver's prerelease rule, because a copied string cannot catch the trap
   where `>=0.2.1-rc.5 <0.3.0` silently drops 0.2.2-rc.1. */
const parseVersion = (text) => {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(text)
  if (match === null) return null
  return {
    parts: [Number(match[1]), Number(match[2]), Number(match[3])],
    pre: match[4] === undefined ? [] : match[4].split('.'),
  }
}
const compareVersion = (a, b) => {
  for (let index = 0; index < 3; index += 1) {
    if (a.parts[index] !== b.parts[index]) return a.parts[index] < b.parts[index] ? -1 : 1
  }
  /* A version without a prerelease outranks the same version with one. */
  if (a.pre.length === 0 && b.pre.length === 0) return 0
  if (a.pre.length === 0) return 1
  if (b.pre.length === 0) return -1
  const length = Math.max(a.pre.length, b.pre.length)
  for (let index = 0; index < length; index += 1) {
    const left = a.pre[index]
    const right = b.pre[index]
    if (left === undefined) return -1
    if (right === undefined) return 1
    const leftNumeric = /^\d+$/.test(left)
    const rightNumeric = /^\d+$/.test(right)
    if (leftNumeric && rightNumeric) {
      if (Number(left) !== Number(right)) return Number(left) < Number(right) ? -1 : 1
      continue
    }
    if (leftNumeric !== rightNumeric) return leftNumeric ? -1 : 1
    if (left !== right) return left < right ? -1 : 1
  }
  return 0
}
const satisfiesRange = (version, range) => {
  const target = parseVersion(version)
  if (target === null) return false
  return range.split('||').some((branch) => {
    const comparators = branch.trim().split(/\s+/).filter(Boolean)
    /* Semver only lets a prerelease match a set that mentions its tuple. */
    const sameTuple = comparators.some((comparator) => {
      const operand = parseVersion(comparator.replace(/^[<>=]+/, ''))
      return operand !== null && operand.pre.length > 0 && operand.parts.every((part, index) => part === target.parts[index])
    })
    if (target.pre.length > 0 && !sameTuple) return false
    return comparators.every((comparator) => {
      const operator = (/^[<>=]+/.exec(comparator) ?? [''])[0]
      const operand = parseVersion(comparator.slice(operator.length))
      if (operand === null) return false
      const order = compareVersion(target, operand)
      if (operator === '>=') return order >= 0
      if (operator === '>') return order > 0
      if (operator === '<=') return order <= 0
      if (operator === '<') return order < 0
      return order === 0
    })
  })
}
const engineRange = pkg.engines?.dsh ?? ''
ok(satisfiesRange('0.2.1-rc.5', engineRange), 'engines.dsh must accept 0.2.1-rc.5, a version this build is verified on')
ok(satisfiesRange('0.2.2-rc.1', engineRange), 'engines.dsh must accept 0.2.2-rc.1 (the prerelease trap: a plain >=0.2.1-rc.5 <0.3.0 rejects it)')
ok(satisfiesRange('0.2.2', engineRange), 'engines.dsh must accept the 0.2.2 final release')
ok(satisfiesRange('0.3.0-rc.1', engineRange), 'engines.dsh must accept 0.3.0-rc.1, the version this build is verified on (the same prerelease trap: >=0.2.1-rc.5 <0.4.0-0 rejects it)')
ok(satisfiesRange('0.3.0', engineRange), 'engines.dsh must accept the 0.3.0 line once 0.3.0-rc.1 is named')
ok(satisfiesRange('0.4.0-rc.1', engineRange), 'engines.dsh must accept 0.4.0-rc.1, the version this build is verified on (the prerelease trap: a range ending <0.4.0-0 rejects it)')
ok(satisfiesRange('0.4.0', engineRange), 'engines.dsh must accept the 0.4.0 line once 0.4.0-rc.1 is named')
ok(!satisfiesRange('0.3.0-alpha.1', engineRange), 'engines.dsh must not accept an unverified 0.3.0-alpha')
ok(!satisfiesRange('0.4.0-alpha.1', engineRange), 'engines.dsh must not accept an unverified 0.4.0-alpha')
ok(!satisfiesRange('0.5.0', engineRange), 'engines.dsh must not accept a 0.5 line')
ok(!satisfiesRange('0.1.9', engineRange), 'engines.dsh must not accept a pre-0.2 line')
ok(
  engineRange.includes('<0.2.2-0') && engineRange.includes('<0.2.3-0') && engineRange.includes('<0.3.0-0') && engineRange.includes('<0.4.0-0') && engineRange.includes('<0.5.0-0'),
  'engines.dsh must enumerate each prerelease line explicitly',
)
ok(pkg.dsh?.bundle?.patch === './cordis.patch.yml', 'bundle patch must be ./cordis.patch.yml')
ok(pkg.dsh?.client?.platform === 'web', 'client platform must be web')
ok(pkg.dsh?.client?.immediately === true, 'client must load immediately')
ok(pkg.type === 'module', 'package must be ESM')
for (const field of ['index.js', 'client.js', 'cordis.patch.yml']) {
  ok(pkg.files?.includes(field), `files must publish ${field}`)
}

// ---- artifacts ----------------------------------------------------------------
const client = readFileSync(join(ROOT, 'client.js'), 'utf8')
const host = readFileSync(join(ROOT, 'index.js'), 'utf8')
const clientBytes = statSync(join(ROOT, 'client.js')).size
ok(client.includes("window.__ModuleLoader__.load({"), 'client.js must register through __ModuleLoader__')
ok(client.includes("id: 'dsh-multiview'"), 'client.js loader id must equal the package name')
ok(/return \{ inject: MV_INJECT, apply \}/.test(client), 'client.js must export inject/apply')
ok(!/\beval\s*\(/.test(client), 'client.js must not call eval')
ok(!/new Function\s*\(/.test(client), 'client.js must not build functions from strings')
ok(!/XMLHttpRequest/.test(client), 'client.js must not perform network requests')
/* Exactly one external endpoint is sanctioned: the public registry, used only to
   learn the latest published version. Everything else must stay same-origin on
   the market API. The market's own package query was measured at 40-75 s and
   returned latestVersion: null, which made every update check fail. */
const ALLOWED_EXTERNAL = 'https://registry.npmjs.org/dsh-multiview/latest'
const withoutAllowed = client.split(ALLOWED_EXTERNAL).join('')
ok(!/https?:\/\//.test(withoutAllowed.replace(/https?:\/\/[^\s'"]*schema[^\s'"]*/g, '')), 'client.js must not embed endpoints other than the registry fallback')
ok(client.includes(ALLOWED_EXTERNAL), 'the registry fallback endpoint must be present')
ok((client.match(/registry\.npmjs\.org/g) ?? []).length === 1, 'client.js must reference the registry exactly once')
const fetchCalls = (client.match(/\bfetch\(/g) ?? []).length
ok(fetchCalls <= 3, `client.js may only talk to the market API and the registry (found ${fetchCalls} fetch calls)`)
ok(
  fetchCalls === 0 || client.includes('/dsh-market/api/v1/capabilities'),
  'network access must stay on the plugin market same-origin API',
)
ok(
  client.includes(`const MV_PLUGIN_VERSION = '${pkg.version}'`),
  'client.js version constant must equal package.json version',
)
ok(clientBytes < 160 * 1024, `client.js is ${clientBytes} bytes, over the 160 KiB budget`)
  /* Encoding damage: a mis-decoded write turns a middle dot into a CJK character, which ships as a
     visible wrong glyph. U+FFFD is the general signal that something was decoded badly. */
  ok(!client.includes('\uFFFD'), 'client.js must not contain the replacement character (U+FFFD): the source was decoded badly')
ok(/^export function apply\s*\(/m.test(host), 'index.js must export a Host apply')
ok(readFileSync(join(ROOT, 'cordis.patch.yml'), 'utf8').includes("name: 'dsh-multiview'"), 'patch row must name the package')

// ---- copy ---------------------------------------------------------------------
const css = /const MV_CSS = `([\s\S]*?)`;?/.exec(client)
ok(css !== null, 'client.js must ship its stylesheet inline')
if (css !== null) {
  const styles = css[1]
  ok(!/#[0-9a-fA-F]{3,8}\b/.test(styles), 'stylesheet must not hard-code hex colours')
  ok(!/rgb\(/.test(styles), 'stylesheet must not hard-code rgb colours')
  ok(styles.includes('var(--dsw-alias-'), 'stylesheet must use theme alias tokens')
}

const zh = JSON.parse(readFileSync(join(ROOT, 'locale', 'zh.json'), 'utf8'))
const en = JSON.parse(readFileSync(join(ROOT, 'locale', 'en.json'), 'utf8'))
ok(typeof zh.meta?.title === 'string' && zh.meta.title.length > 0, 'zh meta.title is required')
ok(typeof en.meta?.title === 'string' && en.meta.title.length > 0, 'en meta.title is required')

const dictOf = (name) => {
  const start = client.indexOf(`const ${name} = {`)
  if (start < 0) return null
  const lines = client.slice(start).split('\n')
  const keys = []
  for (const line of lines.slice(1)) {
    if (/^\}/.test(line)) break
    const match = /^\s+([A-Za-z][A-Za-z0-9_]*)\s*:/.exec(line)
    if (match !== null) keys.push(match[1])
  }
  return keys.length === 0 ? null : keys.sort()
}
const zhKeys = dictOf('MV_ZH')
const enKeys = dictOf('MV_EN')
ok(zhKeys !== null && enKeys !== null, 'both dictionaries must be present in client.js')
if (zhKeys !== null && enKeys !== null) {
  /* Every key the code asks for must exist in BOTH dictionaries. A missing key renders as the
     raw identifier in production, and no test would notice because the fake host returns the key
     itself — so this is checked statically. */
  const usedKeys = new Set()
  for (const match of client.matchAll(/\bT\('([A-Za-z][A-Za-z0-9]*)'\)/g)) usedKeys.add(match[1])
  for (const match of client.matchAll(/labelKey:\s*'([A-Za-z][A-Za-z0-9]*)'/g)) usedKeys.add(match[1])
  const zhList = zhKeys ?? []
  const enList = enKeys ?? []
  for (const key of usedKeys) {
    ok(zhList.includes(key), `T('${key}') is not in the zh dictionary, so it would render as the raw key`)
    ok(enList.includes(key), `T('${key}') is not in the en dictionary, so it would render as the raw key`)
  }
  /* The injected menu row must keep the host's own item geometry
     (`._item_1p5el_105` in dsh-web-frontend): any drift shows up as a misaligned row beside native
     items. Values are copied from that rule, so assert them rather than trusting memory. */
  const menuRow = /\.mv-menu-row\{([^}]*)\}/.exec(client)
  ok(menuRow !== null, 'the row menu item must have a style rule')
  if (menuRow !== null) {
    for (const [declaration, reason] of [
      ['gap:6px', 'the host menu item uses a 6px gap'],
      ['padding:6px 8px', 'the host menu item pads 6px by 8px'],
      ['min-height:34px', 'the host menu item is at least 34px tall'],
      ['line-height:20px', 'the host menu item uses a 20px line box'],
    ]) {
      ok(menuRow[1].includes(declaration), `.mv-menu-row must declare ${declaration} (${reason})`)
    }
  }

  /* Sidebar row actions sit in the host's own action strip, whose button is
     `._action_1mqf1_43`: 24x24 with `--dsw-radius-sm`. A smaller button reads as a different
     control beside its neighbours. */
  const rowAction = /\.mv-row-action\{([^}]*)\}/.exec(client)
  ok(rowAction !== null, 'the sidebar row action must have a style rule')
  if (rowAction !== null) {
    for (const declaration of ['width:24px', 'height:24px', 'border-radius:var(--dsw-radius-sm)']) {
      ok(rowAction[1].includes(declaration), `.mv-row-action must declare ${declaration} to match the host action button`)
    }
  }

  /* Corners come from the host's scale (xs 4 / sm 8 / md 12 / lg 16 / xl 20 / panel 28), so a
     theme change reaches the plugin too. Hairline bars (2px) and pills (999px) are shapes, not
     corners, and stay literal. */
  if (css !== null) {
    const radiusLiterals = [...css[1].matchAll(/border-radius:\s*(\d+)px/g)]
      .map((match) => Number(match[1]))
      .filter((value) => value > 2 && value < 999)
    ok(
      radiusLiterals.length === 0,
      `stylesheets must not hard-code a corner radius (found ${radiusLiterals.join(', ')}px); use var(--dsw-radius-*)`,
    )
  }

  /* Floating surfaces copy the host's own shapes: the menu surface is `--dsw-radius-lg`, the dialog
     is `--dsw-radius-panel`, and both carry the half-pixel elevation ring rather than a 1px border. */
  const surface = (selector) => {
    const match = new RegExp('\\.' + selector + '\\{([^}]*)\\}').exec(client)
    return match === null ? null : match[1]
  }
  const popover = surface('mv-views-pop')
  const dialog = surface('mv-dialog')
  ok(popover !== null && popover.includes('border-radius:var(--dsw-radius-lg)'), '.mv-views-pop must use --dsw-radius-lg like the host menu surface')
  ok(popover !== null && popover.includes('box-shadow:0 0 0 .5px'), '.mv-views-pop must carry the host\'s half-pixel elevation ring')
  ok(dialog !== null && dialog.includes('border-radius:var(--dsw-radius-panel)'), '.mv-dialog must use --dsw-radius-panel like the host dialog')
  ok(dialog !== null && dialog.includes('box-shadow:0 0 0 .5px'), '.mv-dialog must carry the elevation ring')

  /* The host's type scale runs 10 / 11 / 12 / 13 / 14 / 16; anything smaller is unreadable and
     foreign beside shipped UI. */
  if (css !== null) {
    const tiny = [...css[1].matchAll(/font-size:\s*([0-9.]+)px/g)]
      .map((match) => Number(match[1]))
      .filter((value) => value < 10)
    ok(tiny.length === 0, `no text may be smaller than the host's 10px minimum (found ${tiny.join(', ')}px)`)
  }

  /* A test file missing from the test script never runs, and nothing reports the omission. */
  {
    const packageJson = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
    const script = packageJson.scripts.test
    const testFiles = readdirSync(new URL('../test', import.meta.url))
      .filter((name) => /\.test\.(mjs|ts)$/.test(name))
      .map((name) => `test/${name}`)
    for (const file of testFiles) {
      ok(script.includes(file), `${file} must be listed in the npm test script, or it never runs`)
    }
  }

  /* The version is declared in package.json, i18n.ts, the checklist and the CHANGELOG. The first
     three are guarded; the CHANGELOG's newest entry is the release notes a reader sees first, so it
     must name the version being shipped. */
  {
    const changelog = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8')
    const heading = /^##\s+(\d+\.\d+\.\d+[^\s]*)/m.exec(changelog)
    ok(heading !== null, 'the CHANGELOG must start an entry with a version heading')
    if (heading !== null) {
      ok(
        heading[1] === pkg.version,
        `CHANGELOG newest entry (${heading[1]}) must match package.json (${pkg.version})`,
      )
    }
  }

  notes.push(`${zhKeys.length} copy keys, zh/en parity ok`)
  notes.push(`${usedKeys.size} requested copy keys all declared`)

  /* The dictionary names appear first as *references* (`{ zh: MV_ZH, en: MV_EN }`), so anchor on the
     definition text; and stop at the literal's own closing brace, because later code reuses key names
     (`maximize:` also names an icon path) and would otherwise overwrite the copy being checked. */
  const dictEntries = (anchor) => {
    const from = client.indexOf(anchor)
    if (from < 0) return null
    const end = client.indexOf('\n};', from)
    if (end < 0) return null
    const block = client.slice(from, end)
    const out = new Map()
    for (const match of block.matchAll(/^\s+([A-Za-z][A-Za-z0-9]*):\s*'((?:[^'\\]|\\.)*)'/gm)) out.set(match[1], match[2])
    return out
  }
  const zhDict = dictEntries('MV_ZH = {')
  const enDict = dictEntries('MV_EN = {')
  ok(zhDict !== null && zhDict.size > 10, 'the zh dictionary could not be extracted, so the copy checks are vacuous')
  ok(enDict !== null && enDict.size > 10, 'the en dictionary could not be extracted, so the copy checks are vacuous')
  ok(
    zhDict !== null && enDict !== null && zhDict.size === enDict.size,
    'the two dictionaries must extract to the same number of entries',
  )
  const cjk = /[\u3400-\u9fff]/
  for (const [key, value] of enDict ?? []) {
    ok(!cjk.test(value), `English copy for "${key}" contains Chinese characters: ${JSON.stringify(value)}`)
  }
  for (const [key, value] of enDict ?? []) {
    if (zhDict === null || !zhDict.has(key)) continue
    ok(
      zhDict.get(key) !== value,
      `"${key}" has the same text in both languages (${JSON.stringify(value)}); one of them was not translated`,
    )
  }

  ok(zhKeys.length >= 20, `zh dictionary looks incomplete (${zhKeys.length} keys)`)
  ok(
    JSON.stringify(zhKeys) === JSON.stringify(enKeys),
    `zh and en dictionaries must declare the same keys (zh=${zhKeys.length} [${zhKeys.join(',')}] en=${enKeys.length} [${enKeys.join(',')}])`,
  )
} else {
  ok(false, `dictionary extraction failed (zh=${zhKeys === null ? 'missing' : 'ok'}, en=${enKeys === null ? 'missing' : 'ok'})`)
}

// ---- documentation drift -------------------------------------------------------
// Two classes of mistake have shipped before: a doc quoting an engine range that the
// manifest no longer declares, and a one-liner that exists in three places (manifest,
// marketplace entry, README) drifting apart. Both are cheap to catch here.
{
  const engineRange = pkg.engines?.dsh
  ok(typeof engineRange === 'string' && engineRange.length > 0, 'package.json must declare engines.dsh')
  if (typeof engineRange === 'string') {
    for (const file of ['docs/DESIGN.md', 'docs/RELEASE_ACCEPTANCE.md']) {
      const text = readFileSync(join(ROOT, file), 'utf8')
      ok(
        text.includes(engineRange),
        `${file} must quote the exact engines.dsh range (${engineRange}); update it when the manifest changes`,
      )
    }
  }

  const description = pkg.description
  ok(typeof description === 'string' && description.length > 30, 'package.json needs a real description')
  const entryPath = join(ROOT, '.dev/market/Awenforever__dsh-multiview.yml')
  if (existsSync(entryPath)) {
    const entry = readFileSync(entryPath, 'utf8')
    ok(
      entry.includes(description),
      'the marketplace entry description drifted from package.json.description',
    )
  }
  for (const file of ['README.md', 'README.zh.md']) {
    const text = readFileSync(join(ROOT, file), 'utf8')
    if (file === 'README.md') {
      ok(text.includes(description), 'README.md does not carry the package.json.description sentence')
    }
  }
}

// ---- single source of truth, and two token names that have been written wrong ---------
{
  const stage = readFileSync(join(ROOT, 'src/client/stage.ts'), 'utf8')
  ok(
    !/===\s*'waiting'[^\n]*\|\|[^\n]*===\s*'unread'|===\s*'unread'[^\n]*\|\|[^\n]*===\s*'waiting'/.test(stage),
    'stage.ts must not re-implement the attention rule; call mvNeedsAttention (model.ts) instead',
  )

  /* Both of these were real mistakes: the warning token is `state-warn-primary` (not
     `state-warning-primary`) and there is no `bg-layer-4`. A wrong name silently falls back
     to another colour, which is worse than a build error. */
  const shipped = readFileSync(join(ROOT, 'client.js'), 'utf8')
  for (const bad of ['state-warning-', 'bg-layer-4']) {
    ok(!shipped.includes(bad), `client.js references "${bad}", which is not a theme token the host provides`)
  }
}

// ---- shipped-bundle hygiene -----------------------------------------------------
{
  /* Noise in a shipped client bundle lands in every user's console. Errors from catch paths
     are fine and prefixed; logs and debuggers are not. */
  ok(!/\bconsole\.log\s*\(/.test(client), 'client.js must not call console.log')
  ok(!/\bdebugger\b/.test(client), 'client.js must not contain a debugger statement')
  for (const marker of ['TODO', 'FIXME', 'XXX:']) {
    ok(!client.includes(marker), `client.js must not ship a ${marker} marker`)
  }

  /* The inspection hook may exist for smoke runs, but only behind a loopback check. */
  const hookIndex = client.indexOf('__mvDebug')
  if (hookIndex >= 0) {
    const window = client.slice(Math.max(0, hookIndex - 400), hookIndex)
    ok(
      window.includes('127.0.0.1') || window.includes('localhost'),
      'the debug hook must stay behind a loopback host check',
    )
  }

  /* Every file the runtime loads must be listed for publishing. */
  const files = pkg.files ?? []
  for (const required of ['client.js', 'index.js', 'cordis.patch.yml']) {
    ok(files.includes(required), `package.json files must include ${required}`)
  }
}

// ---- security surface ----------------------------------------------------------
{
  /* Everything below is a capability this plugin does not need. If one ever appears, it must be
     a deliberate decision with a review, not a side effect of a feature branch. */
  const forbidden = [
    ['eval(', 'dynamic code evaluation'],
    ['new Function', 'dynamic code construction'],
    ['innerHTML', 'HTML string injection'],
    ['outerHTML', 'HTML string injection'],
    ['insertAdjacentHTML', 'HTML string injection'],
    ['document.write', 'document-stream injection'],
    ['XMLHttpRequest', 'raw XHR'],
    ['WebSocket', 'a socket this plugin never opens'],
    ['atob', 'base64 decoding of payloads'],
    ['btoa', 'base64 encoding of payloads'],
    ['document.cookie', 'cookie access'],
    ['postMessage', 'cross-frame messaging'],
    ['Authorization', 'an auth header this plugin never sends'],
  ]
  for (const [needle, why] of forbidden) {
    ok(!client.includes(needle), `client.js must not contain ${needle} (${why})`)
  }

  /* Exactly one external origin may be contacted, and it is the read-only registry lookup. */
  const externalUrls = [...new Set((client.match(/https?:\/\/[^\s"'`)<]+/g) ?? []))]
  for (const url of externalUrls) {
    ok(
      url.startsWith('https://registry.npmjs.org/'),
      `client.js references an unexpected external URL (${url}); add it to the audit or remove it`,
    )
  }
  notes.push(`${externalUrls.length} external URL(s), all registry reads`)

  /* Writes only to our own storage keys. */
  const storageKeys = [...new Set((client.match(/dsh\.multiview[a-zA-Z0-9._]*/g) ?? []))]
  for (const key of storageKeys) {
    ok(key === 'dsh.multiview.v1' || key === 'dsh.multiview.update.v1', `unexpected storage key ${key}`)
  }
}

// ---- ARIA consistency ----------------------------------------------------------
{
  /* This plugin never owns a menu container: it contributes `menuitem`s into the host's own
     menus (where the host supplies the role="menu" wrapper and the arrow-key handling). Declaring
     our own `menu` would promise menu keyboard semantics that plain buttons do not implement —
     which is exactly what the Views popover used to do. */
  ok(
    !/role:\s*'menu'/.test(client),
    'client.js must not declare role="menu": the host owns menu containers, we only contribute items',
  )

  /* A modal dialog must say it is modal, otherwise assistive tech treats the rest of the page as
     reachable while the backdrop blocks it. */
  if (/role:\s*'dialog'/.test(client)) {
    ok(/aria-modal/.test(client), 'a dialog must carry aria-modal when the backdrop blocks the page')
  }
  /* The by-hand checklist names the version it applies to. Without this guard it silently ages:
     every release would leave it pointing at a build nobody can install any more. */
  const checklistPath = join(ROOT, 'docs/VERIFY-BY-HAND.md')
  if (existsSync(checklistPath)) {
    const checklist = readFileSync(checklistPath, 'utf8')
    ok(
      checklist.includes(pkg.version),
      `docs/VERIFY-BY-HAND.md must name the current version (${pkg.version}); update the checklist when releasing`,
    )
  }
}

// ---- report -------------------------------------------------------------------
if (failures.length > 0) {
  for (const message of failures) console.error('FAIL ' + message)
  process.exit(1)
}
for (const note of notes) console.log('ok   ' + note)
console.log(`ok   client.js ${clientBytes} bytes, manifest, patch and copy verified`)
