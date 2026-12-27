/**
 * Boot smoke test: the client bundle must load, install its slots and render the
 * stage without throwing.
 *
 * This exists because two regressions shipped during development that no unit
 * test could catch: a stale identifier in the component body blanked the whole
 * panel, and a restructured pane body lost its wrapper element. Both were only
 * visible as a white screen. The test drives the real bundle with a fake host
 * (fake React, fake slots, fake sessions) so a render-body mistake fails in CI.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

/** Minimal element tree builder that records what the component asked for. */
function createElement(type, props, ...children) {
  return { type, props: props ?? {}, children: children.flat(Infinity).filter((child) => child != null) }
}

/** React surface used by the bundle, with hooks reduced to their initial values. */
const React = {
  createElement,
  Fragment: Symbol('Fragment'),
  memo: (component) => component,
  Component: class {
    constructor(props) {
      this.props = props
      this.state = {}
    }
    setState(next) {
      this.state = { ...this.state, ...next }
    }
    render() {
      return null
    }
  },
  useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
  useReducer: (reducer, initial) => [initial, () => {}],
  useEffect: () => {},
  useLayoutEffect: () => {},
  useMemo: (factory) => factory(),
  useCallback: (callback) => callback,
  useRef: (initial) => ({ current: initial }),
  useContext: () => ({}),
  useSyncExternalStore: (_subscribe, getSnapshot) => getSnapshot(),
  createContext: (value) => ({ Provider: null, _value: value }),
}

const SESSIONS = {
  phase: 'ready',
  ids: ['s1', 's2'],
  byId: {
    s1: { id: 's1', title: 'Alpha', blank: false },
    s2: { id: 's2', title: 'Beta', blank: false },
  },
}

function installDom(store) {
  const created = []
  const document = {
    head: {
      appendChild: (node) => {
        created.push(node)
        return node
      },
    },
    body: { appendChild: () => {}, removeChild: () => {}, style: {}, classList: { add: () => {}, remove: () => {} } },
    documentElement: { style: {}, dataset: {} },
    createElement: (tag) => ({ tag, dataset: {}, style: {}, remove: () => {}, appendChild: () => {}, setAttribute: () => {} }),
    createTextNode: (text) => ({ text }),
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {},
    removeEventListener: () => {},
    getElementById: () => null,
  }
  const localStorage = {
    getItem: (key) => (key in store ? store[key] : null),
    setItem: (key, value) => {
      store[key] = String(value)
    },
    removeItem: (key) => {
      delete store[key]
    },
  }
  const window = {
    document,
    localStorage,
    addEventListener: () => {},
    removeEventListener: () => {},
    matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
    requestAnimationFrame: (callback) => setTimeout(callback, 0),
    cancelAnimationFrame: (handle) => clearTimeout(handle),
    innerWidth: 1440,
    innerHeight: 900,
    devicePixelRatio: 1,
    location: { hostname: 'localhost', protocol: 'http:', search: '', href: 'http://localhost/' },
    navigator: { userAgent: 'node-test', platform: 'linux' },
  }
  Object.assign(globalThis, { window, document, localStorage, location: window.location })
  return { created }
}

/** Fake client context: records registrations, stubs every service the bundle touches. */
function createContext(overrides = {}) {
  const registered = []
  registered.shortcuts = []
  const injected = []
  const slots = {
    register: (declaration, component) => {
      registered.push({ name: declaration.name, key: declaration.key, component })
      return { dispose: () => {} }
    },
    inject: (name, body) => {
      injected.push({ name })
      const isGenerator = typeof body === 'function' && body.constructor && body.constructor.name === 'GeneratorFunction'
      return isGenerator ? [...body()] : body()
    },
  }
  const ctx = {
    effect: (body) => {
      if (typeof body === 'function') body()
      return () => {}
    },
    locale: { register: () => {}, bind: () => (key) => key },
    slots,
    sessions: {
      list: {
        getSnapshot: () => (overrides.sessionsList === undefined ? SESSIONS : overrides.sessionsList()),
      },
      retain: () => ({ ready: Promise.resolve(), release: () => {} }),
      useList: (selector) =>
        selector(overrides.sessionsList === undefined ? SESSIONS : overrides.sessionsList()),
    },
    workspaces: {
      list: {
        getSnapshot: () =>
          overrides.workspaces === undefined ? { groups: [], workspaceId: 'default' } : overrides.workspaces,
      },
      useList: (selector) =>
        selector(overrides.workspaces === undefined ? { groups: [], workspaceId: 'default' } : overrides.workspaces),
    },
    layout: {
      panelInfo: { getSnapshot: () => ({ activePanelId: 'multiview' }) },
      usePanelInfo: (selector) => selector({ activePanelId: 'multiview' }),
    },
    uiWorkspace: { openSession: () => {} },
    shortcuts: {
      register: (entry) => {
        registered.shortcuts.push(entry)
        return () => {}
      },
    },
  }
  return { ctx, registered, injected }
}

/** Count element nodes whose class name matches, walking the recorded tree. */
function countClass(node, className) {
  if (node == null || typeof node !== 'object') return 0
  let total = 0
  if (node.props && node.props.className === className) total += 1
  for (const child of node.children ?? []) total += countClass(child, className)
  return total
}

/**
 * Shallow renderer: expand function components so the tree reflects what the
 * user would actually see. Hooks are stateless here, so one pass is enough.
 */
function expand(node, depth = 0) {
  if (node == null || depth > 40) return node
  if (Array.isArray(node)) return node.map((child) => expand(child, depth))
  if (typeof node !== 'object') return node
  if (typeof node.type === 'function') {
    const children = node.children.length <= 1 ? node.children[0] : node.children
    /* Class components (the pane boundary) are constructed, not called. */
    const isClass = node.type.prototype && node.type.prototype.render !== undefined
    if (isClass) {
      const instance = new node.type({ ...node.props, children })
      return expand(instance.render(), depth + 1)
    }
    const rendered = node.type({ ...node.props, children })
    return expand(rendered, depth + 1)
  }
  return { ...node, children: node.children.map((child) => expand(child, depth + 1)) }
}

test('the client bundle boots, installs its slots and renders the stage', () => {
  /* Two bound panes, seeded before boot so the store hydrates them. */
  const seeded = {
    version: 3,
    layout: {
      kind: 'split',
      id: 's1',
      dir: 'row',
      ratio: 0.5,
      a: { kind: 'leaf', id: 'p1', sessionId: 's1' },
      b: { kind: 'leaf', id: 'p2', sessionId: 's2' },
    },
    focused: 'p1',
    preset: 2,
    seeded: true,
    views: [],
    currentViewId: null,
  }
  const dom = installDom({ 'dsh.multiview.v1': JSON.stringify(seeded) })
  const context = createContext()
  let loaded = null
  const host = globalThis

  host.__ModuleLoader__ = {
    load: (spec) => {
      loaded = spec
    },
  }

  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  new Function('window', 'document', 'localStorage', source)(host, dom.document ?? globalThis.document, globalThis.localStorage)

  assert.ok(loaded !== null, 'bundle did not call __ModuleLoader__.load')
  const module = loaded.factory((name) => {
    if (name === 'react') return React
    throw new Error('unexpected require: ' + name)
  })
  assert.ok(Array.isArray(module.inject), 'inject list missing')
  assert.ok(typeof module.apply === 'function', 'apply missing')

  module.apply(context.ctx)

  const main = context.registered.find((entry) => entry.name === 'main')
  assert.ok(main !== undefined, 'main panel was not registered')
  assert.equal(main.key, 'multiview')
  assert.ok(context.injected.some((entry) => entry.name === 'sidebar.panellist'), 'sidebar entry was not declared')
  assert.ok(context.registered.some((entry) => entry.name === 'multiview.pane'), 'pane slot was not registered')

  /* Every command the README documents must actually reach the host shortcut layer.
     Synthetic key events cannot exercise that layer in a real app, so registration is
     asserted here instead. */
  const commandIds = context.registered.shortcuts.map((entry) => entry.id).sort()
  assert.deepEqual(
    commandIds,
    [
      'multiview.pane.attention',
      'multiview.pane.focusNext',
      'multiview.pane.focusPrev',
      'multiview.pane.maximize',
      'multiview.pane.orient',
      'multiview.pane.remove',
      'multiview.pane.swapNext',
    ],
    'the registered command set does not match what the README promises',
  )
  for (const entry of context.registered.shortcuts) {
    assert.equal(typeof entry.resolve, 'function', entry.id + ' has no resolve, so it can never run')
    assert.equal(typeof entry.label, 'function', entry.id + ' has no label')
    assert.ok(Array.isArray(entry.regions) && entry.regions.length > 0, entry.id + ' declares no regions')
  }

  /* Default chords must not collide with the host's own defaults. The DSH shortcut registry
     validates the desktop:* defaults of every registered command on every platform and throws
     on the first conflict: 0.1.105 shipped `multiview.pane.orient` on Mod+Alt+O, which DSH
     0.3.0-rc.4's `workspace.openLocal` already owns on desktop; the whole default was
     rejected (registering the command without a binding on every platform), seen in the
     invictus live console. Host defaults that use primary+alt on desktop, read from the
     loaded modules of DSH 0.3.0-rc.4 on 2026-12-20: KeyO (open in app), KeyB (layout /
     sidebar right), Enter (sidebar right), KeyT (browser), KeyP (files), Comma (settings).
     `page.close`/`page.refresh` only take alt on the web platform, where this plugin binds
     nothing. Keep this list current when the host adds defaults. */
  const HOST_DESKTOP_PRIMARY_ALT = ['KeyO', 'KeyB', 'Enter', 'KeyT', 'KeyP', 'Comma']
  const chords = { 'desktop:macos': new Set(), 'desktop:windows': new Set(), 'desktop:linux': new Set() }
  for (const entry of context.registered.shortcuts) {
    assert.ok(entry.defaults !== undefined && entry.defaults !== null, entry.id + ' has a defaults table')
    for (const platform of ['desktop:macos', 'desktop:windows', 'desktop:linux']) {
      const binding = entry.defaults[platform]
      assert.ok(binding !== undefined, entry.id + ' must carry its desktop default for ' + platform)
      const chord = [...binding.modifiers].sort().join('+') + '+' + binding.code
      assert.equal(chords[platform].has(chord), false, 'two commands share the default ' + chord + ' on ' + platform)
      chords[platform].add(chord)
      if (binding.modifiers.length === 2 && binding.modifiers.includes('primary') && binding.modifiers.includes('alt')) {
        assert.equal(HOST_DESKTOP_PRIMARY_ALT.includes(binding.code), false, entry.id + ' would collide with a host default on Mod+Alt+' + binding.code + ' (' + platform + ')')
      }
      if (entry.id === 'multiview.pane.orient') assert.equal(binding.code, 'KeyL', 'the orientation command is bound to Mod+Alt+L')
    }
    assert.equal(entry.defaults.web, undefined, entry.id + ' leaves web unbound (host allows almost nothing there)')
  }
  /* The panel gate is what keeps these commands inert on the normal conversation. */
  const gated = context.registered.shortcuts[0].resolve()
  assert.equal(gated.status, 'handled', 'commands must resolve to handled on the split panel')

  const tree = main.component({
    renderSlot: () => null,
    SessionProvider: ({ children }) => children,
    useSessions: (selector) => selector(SESSIONS),
    useSessionStatus: (selector) => selector(new Map()),
  })

  assert.ok(tree !== null && tree !== undefined, 'stage rendered nothing (a render-body throw looks like this)')
  const rendered = expand(tree)
  if (countClass(rendered, 'mv-pane') !== 2) {
    const seen = new Set()
    const walk = (node) => {
      if (node == null || typeof node !== 'object') return
      if (node.props && typeof node.props.className === 'string') seen.add(node.props.className)
      if (node.props && typeof node.props['data-mv-body'] === 'string') seen.add('[mv-body]')
      for (const child of node.children ?? []) walk(child)
    }
    walk(rendered)
    console.error('rendered nodes: ' + JSON.stringify([...seen]))
    console.error('debug state: ' + JSON.stringify(globalThis.__mvDebug ? globalThis.__mvDebug.state() : 'no hook'))
  }
  assert.equal(countClass(rendered, 'mv-bar'), 1, 'toolbar missing')
  assert.equal(countClass(rendered, 'mv-pane'), 2, 'stage did not render one frame per bound pane')
  assert.equal(countClass(rendered, 'mv-pane-body'), 2, 'pane bodies are missing')
})

/** Every pane in the current split, in reading order. */
function leavesOf(hook) {
  const out = []
  const walk = (node) => {
    if (node === null || node === undefined) return
    if (node.kind === 'leaf') {
      out.push(node)
      return
    }
    walk(node.a)
    walk(node.b)
  }
  walk(hook.state().layout)
  return out
}

/** Depth-first search for element nodes carrying one class name. */
function findByClass(node, className, out = []) {
  if (node == null || typeof node !== 'object') return out
  if (Array.isArray(node)) {
    for (const child of node) findByClass(child, className, out)
    return out
  }
  const classes = node.props && typeof node.props.className === 'string' ? node.props.className.split(/\s+/) : []
  if (classes.includes(className)) out.push(node)
  for (const child of node.children ?? []) findByClass(child, className, out)
  return out
}

test('the sidebar icon badges attention, and stays quiet when nothing needs you', () => {
  const seeded = {
    version: 3,
    layout: {
      kind: 'split',
      id: 's1',
      dir: 'row',
      ratio: 0.5,
      a: { kind: 'leaf', id: 'p1', sessionId: 'session-a' },
      b: { kind: 'leaf', id: 'p2', sessionId: 'session-b' },
    },
    focused: 'p1',
    preset: 2,
    seeded: true,
    views: [],
    currentViewId: null,
  }
  const dom = installDom({ 'dsh.multiview.v1': JSON.stringify(seeded) })
  const context = createContext()
  let loaded = null
  const host = globalThis
  host.__ModuleLoader__ = { load: (spec) => { loaded = spec } }

  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  new Function('window', 'document', 'localStorage', source)(host, dom.document ?? globalThis.document, globalThis.localStorage)

  assert.ok(loaded !== null, 'bundle did not call __ModuleLoader__.load')
  const module = loaded.factory((name) => {
    if (name === 'react') return React
    throw new Error('unexpected require: ' + name)
  })
  module.apply(context.ctx)

  const icon = context.registered.find((entry) => entry.name === 'sidebar.panellist')
  assert.ok(icon !== undefined, 'the sidebar icon was not registered')
  assert.equal(typeof icon.component, 'function', 'the sidebar icon must be a component')

  /* One pane blocked on a question: the icon must carry a badge and announce it. */
  const waiting = new Map([['session-a', { pendingInteraction: {} }]])
  const busy = expand(icon.component({ size: 16, active: false, useSessionStatus: (selector) => selector(waiting) }))
  const badges = findByClass(busy, 'mv-icon-badge')
  assert.equal(badges.length, 1, 'a pane waiting for an answer should badge the sidebar icon')
  const labelled = findByClass(busy, 'mv-icon-badge-host')
  assert.equal(labelled.length, 1, 'the badge needs a host that carries the accessible label')
  /* The fake host binds no dictionaries, so T() yields the key itself here; accept either
     the key or the translated sentence, and assert the real copy separately below. */
  assert.match(
    String(labelled[0].props['aria-label']),
    /需要你|needs you|panelAttention/,
    'the badge must be announced, not only drawn',
  )
  const bundle = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  assert.ok(bundle.includes('格需要你处理') && bundle.includes('panes need you'), 'the badge copy is missing from the dictionaries')

  /* Nothing waiting: no badge. */
  const calm = expand(icon.component({ size: 16, active: false, useSessionStatus: (selector) => selector(new Map()) }))
  assert.equal(findByClass(calm, 'mv-icon-badge').length, 0, 'no attention means no badge')

  /* A pane merely running is not attention, so it must not badge either. */
  const running = new Map([['session-a', { running: true }]])
  const busyRunning = expand(icon.component({ size: 16, active: false, useSessionStatus: (selector) => selector(running) }))
  assert.equal(findByClass(busyRunning, 'mv-icon-badge').length, 0, 'running is not attention')

  /* A host that stops providing the hook must still render the icon. */
  const bare = expand(icon.component({ size: 16, active: false }))
  assert.equal(findByClass(bare, 'mv-icon-badge').length, 0, 'missing hook must degrade to no badge')
  assert.ok(bare !== null && bare !== undefined, 'the icon must still render without the hook')
})

/**
 * Boot the bundle in the fake host and hand back the loopback debug hook, which exposes the
 * same pure edits the shipped UI uses.
 * @param seed - optional persisted multiview payload.
 * @returns the debug hook plus the host objects.
 */
function bootWithHook(seed, rawSeed, overrides) {
  const dom = installDom(rawSeed !== undefined ? { 'dsh.multiview.v1': rawSeed } : seed === undefined ? {} : { 'dsh.multiview.v1': JSON.stringify(seed) })
  const context = createContext(overrides)
  let loaded = null
  const host = globalThis
  host.__ModuleLoader__ = { load: (spec) => { loaded = spec } }
  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  new Function('window', 'document', 'localStorage', source)(host, dom.document ?? globalThis.document, globalThis.localStorage)
  assert.ok(loaded !== null, 'bundle did not call __ModuleLoader__.load')
  const module = loaded.factory((name) => {
    if (name === 'react') return React
    throw new Error('unexpected require: ' + name)
  })
  module.apply(context.ctx)
  /* The bundle is invoked with globalThis as its `window`, so the hook lands there even
     though the DOM stub also defines a window object. Check both to stay honest. */
  const hook = host.__mvDebug ?? host.window?.__mvDebug
  assert.ok(hook !== undefined && hook !== null, 'the debug hook is missing on a loopback origin')
  return { hook, context, dom }
}

test('saved split library: capture, in-place edit, rename, silence, delete', () => {
  const { hook } = bootWithHook()

  /* One bound Session is not a split, so nothing is captured yet. */
  hook.bind('p1', 's1')
  assert.equal(hook.state().views.length, 0, 'a single bound pane must not be saved as a split')

  /* A second Session makes it a split, and it is captured automatically. */
  hook.bind('p2', 's2')
  let state = hook.state()
  assert.equal(state.views.length, 1, 'binding a second Session should capture the split')
  const saved = state.views[0]
  assert.equal(state.currentViewId, saved.id, 'the captured split becomes the current one')
  assert.ok(typeof saved.name === 'string' && saved.name.length > 0, 'a captured split needs a name')

  /* Swapping the two panes is the same working set: it must edit that entry, not add one. */
  hook.swap('p1', 'p2')
  state = hook.state()
  assert.equal(state.views.length, 1, 'swapping panes must not create a second entry')

  /* A typed name survives later edits. */
  hook.renameView(state.views[0].id, '盯盘 A 组')
  hook.swap('p1', 'p2')
  state = hook.state()
  assert.equal(state.views[0].name, '盯盘 A 组', 'a typed name must survive further edits')

  /* Clearing the name hands the title back to the generated one. */
  hook.renameView(state.views[0].id, '   ')
  state = hook.state()
  assert.notEqual(state.views[0].name, '盯盘 A 组', 'an empty rename should restore the generated name')
  assert.equal(state.views[0].customName, undefined, 'an empty rename clears the custom name')

  /* Unbinding back to a single Session removes the split from the library. */
  hook.remove('p2')
  state = hook.state()
  assert.equal(state.views.length, 0, 'a split that no longer holds two Sessions must not stay saved')
  assert.equal(state.currentViewId, null, 'no current view once the split is no longer worthy')
})

test('saved split library: deleting and restoring', () => {
  const { hook } = bootWithHook()
  hook.bind('p1', 's1')
  hook.bind('p2', 's2')
  const viewId = hook.state().views[0].id

  hook.deleteView(viewId)
  let state = hook.state()
  assert.equal(state.views.length, 0, 'deleting removes the entry')
  assert.equal(state.currentViewId, null, 'deleting the current entry clears the pointer')

  /* Deleting is not a permanent off switch: the next layout change captures again. Ids are
     derived from the ordered Session list, so re-capturing the same working set legitimately
     reuses the same id — only the entry's presence matters here. */
  hook.shape(3)
  state = hook.state()
  assert.equal(state.views.length, 1, 'changing the layout after a deletion should capture the new arrangement')

  /* Applying an id that is no longer in the library must be a no-op, not a resurrection. */
  const beforeApply = state.views.length
  hook.deleteView(state.views[0].id)
  hook.applyView('no-such-view')
  state = hook.state()
  assert.equal(state.views.length, 0, 'applying an unknown view must not create entries')
  assert.ok(beforeApply >= 1)
})

test('a profile saved by an older build is de-duplicated on load', () => {
  const base = {
    version: 3,
    layout: {
      kind: 'split',
      id: 's1',
      dir: 'row',
      ratio: 0.5,
      a: { kind: 'leaf', id: 'p1', sessionId: 's1' },
      b: { kind: 'leaf', id: 'p2', sessionId: 's2' },
    },
    focused: 'p1',
    preset: 2,
    seeded: true,
    currentViewId: null,
    views: [
      {
        id: 'ordered',
        name: 'Alpha | Beta',
        layout: {
          kind: 'split',
          id: 's1',
          dir: 'row',
          ratio: 0.5,
          a: { kind: 'leaf', id: 'p1', sessionId: 's1' },
          b: { kind: 'leaf', id: 'p2', sessionId: 's2' },
        },
        savedAt: 10,
      },
      {
        id: 'swapped',
        name: 'Beta | Alpha',
        layout: {
          kind: 'split',
          id: 's1',
          dir: 'row',
          ratio: 0.5,
          a: { kind: 'leaf', id: 'p1', sessionId: 's2' },
          b: { kind: 'leaf', id: 'p2', sessionId: 's1' },
        },
        savedAt: 20,
      },
    ],
  }

  const { hook } = bootWithHook(base)
  const state = hook.state()
  assert.equal(state.views.length, 1, 'two arrangements of the same Sessions must collapse to one entry on load')
  assert.equal(state.views[0].id, 'swapped', 'the newer entry wins when neither carries a typed name')
})

test('edge cases of the shipped store', () => {
  const { hook } = bootWithHook()

  /* a Session appears at most once, and binding moves it into the target pane */
  hook.shape(2)
  hook.bind('p1', 's1')
  hook.bind('p2', 's1')
  const afterMove = leavesOf(hook)
  assert.equal(afterMove.filter((leaf) => leaf.sessionId === 's1').length, 1, 'a Session may not sit in two panes')
  assert.equal(afterMove.find((leaf) => leaf.id === 'p2').sessionId, 's1', 'binding moves the Session to the target pane')
  assert.equal(afterMove.find((leaf) => leaf.id === 'p1').sessionId, null, 'the source pane is cleared by the move')
  hook.bind('p2', null)
  assert.deepEqual(leavesOf(hook).map((leaf) => leaf.sessionId), [null, null], 'binding null clears the pane')

  /* resize stays inside the documented band */
  hook.resize('s1', 0.05)
  assert.equal(hook.state().layout.ratio, 0.22, 'resize clamps low')
  hook.resize('s1', 0.95)
  assert.equal(hook.state().layout.ratio, 0.78, 'resize clamps high')

  /* pane count stays inside 2..4 */
  hook.shape(1)
  assert.equal(leavesOf(hook).length, 2, 'shape(1) clamps to two panes')
  hook.shape(9)
  assert.equal(leavesOf(hook).length, 4, 'shape(9) clamps to four panes')

  /* removing a bound pane keeps the shape and leaves a hole */
  hook.shape(3)
  hook.bind('p1', 's1')
  hook.bind('p2', 's2')
  hook.bind('p3', 's3')
  hook.remove('p2')
  assert.equal(leavesOf(hook).length, 3, 'removing a bound pane keeps the pane count')
  assert.deepEqual(leavesOf(hook).map((leaf) => leaf.sessionId), ['s1', null, 's3'], 'the removed pane is the only empty one')

  /* swapping with an empty pane moves the Session, not a null */
  hook.swap('p1', 'p2')
  assert.deepEqual(leavesOf(hook).map((leaf) => leaf.sessionId), [null, 's1', 's3'], 'swap with an empty pane moves the Session')

  /* maximize is cleared by anything that changes what is visible */
  hook.maximize('p2')
  assert.equal(hook.state().maximized, 'p2', 'maximize records the pane')
  hook.swap('p2', 'p3')
  assert.equal(hook.state().maximized, null, 'swap clears maximize')
  hook.maximize('p1')
  hook.remove('p1')
  assert.equal(hook.state().maximized, null, 'removing the maximized pane clears maximize')

  /* neighbour wraps in reading order */
  hook.shape(3)
  assert.equal(hook.neighbour('p3', 1), 'p1', 'neighbour wraps forward')
  assert.equal(hook.neighbour('p1', -1), 'p3', 'neighbour wraps backward')

  /* rename is bounded */
  hook.shape(2)
  hook.bind('p1', 's1')
  hook.bind('p2', 's2')
  const viewId = hook.state().views[0].id
  hook.renameView(viewId, 'x'.repeat(200))
  assert.equal(hook.state().views[0].name.length, 60, 'a very long name is truncated')
})

test('a corrupted or impossible saved state is repaired on load', () => {
  /* Garbage JSON must not throw, and must still leave a usable split. */
  const garbage = bootWithHook(undefined, '{not json at all').hook
  assert.ok(leavesOf(garbage).length >= 2, 'corrupt saved state still boots into a split')

  const split = (ratio, panes) => {
    let node = { kind: 'leaf', id: panes[panes.length - 1].id, sessionId: panes[panes.length - 1].sessionId }
    for (let index = panes.length - 2; index >= 0; index -= 1) {
      node = { kind: 'split', id: 's' + (index + 1), dir: 'col', ratio, a: { kind: 'leaf', id: panes[index].id, sessionId: panes[index].sessionId }, b: node }
    }
    return node
  }
  const seedOf = (layout) => JSON.stringify({ version: 3, layout, focused: 'p1', preset: 4, seeded: true, views: [], currentViewId: null })

  /* Five panes exceed the cap. */
  const five = bootWithHook(undefined, seedOf(split(0.5, [
    { id: 'p1', sessionId: 's1' },
    { id: 'p2', sessionId: 's2' },
    { id: 'p3', sessionId: 's3' },
    { id: 'p4', sessionId: null },
    { id: 'p5', sessionId: null },
  ]))).hook
  assert.equal(leavesOf(five).length, 4, 'a saved split with five panes is truncated to four')

  /* The mirror shape: a right-deep chain must not collapse to its single leaf either. */
  const rightDeep = bootWithHook(undefined, seedOf({
    kind: 'split', id: 's1', dir: 'col', ratio: 0.5,
    a: { kind: 'split', id: 's2', dir: 'col', ratio: 0.5,
      a: { kind: 'split', id: 's3', dir: 'col', ratio: 0.5,
        a: { kind: 'split', id: 's4', dir: 'col', ratio: 0.5,
          a: { kind: 'leaf', id: 'p1', sessionId: 's1' },
          b: { kind: 'leaf', id: 'p2', sessionId: 's2' } },
        b: { kind: 'leaf', id: 'p3', sessionId: 's3' } },
      b: { kind: 'leaf', id: 'p4', sessionId: null } },
    b: { kind: 'leaf', id: 'p5', sessionId: null },
  })).hook
  assert.equal(leavesOf(rightDeep).length, 4, 'a right-deep five-pane split keeps four panes, not one')

  /* Duplicate pane ids would collide as React keys. */
  const dup = bootWithHook(undefined, seedOf({
    kind: 'split', id: 's1', dir: 'row', ratio: 0.5,
    a: { kind: 'leaf', id: 'p1', sessionId: 's1' },
    b: { kind: 'leaf', id: 'p1', sessionId: 's2' },
  })).hook
  const ids = leavesOf(dup).map((leaf) => leaf.id)
  assert.equal(new Set(ids).size, ids.length, 'duplicate pane ids are re-issued')

  /* A hand-edited ratio outside the band. */
  const wild = bootWithHook(undefined, seedOf({
    kind: 'split', id: 's1', dir: 'row', ratio: 9,
    a: { kind: 'leaf', id: 'p1', sessionId: 's1' },
    b: { kind: 'leaf', id: 'p2', sessionId: 's2' },
  })).hook
  assert.equal(wild.state().layout.ratio, 0.78, 'a nonsense ratio is clamped on load')

  /* A saved single pane is below the two-pane minimum and must be widened, not kept. */
  const lonely = bootWithHook(undefined, seedOf({ kind: 'leaf', id: 'p1', sessionId: 's1' })).hook
  assert.equal(leavesOf(lonely).length, 2, 'a saved single pane is widened to two')
  assert.equal(leavesOf(lonely)[0].sessionId, 's1', 'the saved Session keeps its place when widening')
})

test('reconciliation clears Sessions that vanished or were archived, keeping pane positions', () => {
  const layoutOf = (first, second) => ({
    version: 3,
    layout: {
      kind: 'split', id: 's1', dir: 'row', ratio: 0.5,
      a: { kind: 'leaf', id: 'p1', sessionId: first },
      b: { kind: 'leaf', id: 'p2', sessionId: second },
    },
    focused: 'p1',
    preset: 2,
    seeded: true,
    views: [],
    currentViewId: null,
  })

  /* The right pane points at a Session the host no longer has. */
  const gone = bootWithHook(layoutOf('s1', 'session-that-vanished')).hook
  gone.reconcile()
  assert.deepEqual(
    leavesOf(gone).map((leaf) => leaf.sessionId),
    ['s1', null],
    'a vanished Session is cleared while the surviving pane keeps its place',
  )

  /* An archived Session is treated the same way. */
  const archived = bootWithHook(layoutOf('s1', 's2'), undefined, {
    workspaces: { groups: [], workspaceId: 'default', archivedSessionIds: ['s2'] },
  }).hook
  archived.reconcile()
  assert.deepEqual(
    leavesOf(archived).map((leaf) => leaf.sessionId),
    ['s1', null],
    'an archived Session is cleared',
  )

  /* A blank Session (a row the host has but never used) is cleared too. */
  const blank = bootWithHook(layoutOf('s1', 's2'), undefined, {
    sessionsList: () => ({
      phase: 'ready',
      ids: ['s1', 's2'],
      byId: { s1: { id: 's1', title: 'Alpha', blank: false }, s2: { id: 's2', title: '', blank: true } },
    }),
  }).hook
  blank.reconcile()
  assert.deepEqual(
    leavesOf(blank).map((leaf) => leaf.sessionId),
    ['s1', null],
    'a blank Session is cleared',
  )
})

test('reconciliation waits for the session list, and does not run twice', () => {
  let snapshot = { phase: 'loading', ids: [], byId: {} }
  const { hook } = bootWithHook(
    {
      version: 3,
      layout: {
        kind: 'split', id: 's1', dir: 'row', ratio: 0.5,
        a: { kind: 'leaf', id: 'p1', sessionId: 's1' },
        b: { kind: 'leaf', id: 'p2', sessionId: 's2' },
      },
      focused: 'p1',
      preset: 2,
      seeded: true,
      views: [],
      currentViewId: null,
    },
    undefined,
    { sessionsList: () => snapshot },
  )

  hook.reconcile()
  assert.deepEqual(
    leavesOf(hook).map((leaf) => leaf.sessionId),
    ['s1', 's2'],
    'nothing is cleared while the list is still loading',
  )

  /* The list arrives without s2: the retry clears it, which is why the effect depends on it. */
  snapshot = {
    phase: 'ready',
    ids: ['s1'],
    byId: { s1: { id: 's1', title: 'Alpha', blank: false } },
  }
  hook.reconcile()
  assert.deepEqual(
    leavesOf(hook).map((leaf) => leaf.sessionId),
    ['s1', null],
    'the retry after the list loads clears the missing Session',
  )

  /* Reconciled is a one-shot: a later call must not undo a binding the user just made. */
  hook.bind('p2', 's1')
  hook.reconcile()
  assert.equal(
    leavesOf(hook).filter((leaf) => leaf.sessionId === 's1').length,
    1,
    'a second reconcile does not run again',
  )
})

test('archiving while the split is open drops the Session, and nothing else moves', () => {
  let archived = []
  const { hook } = bootWithHook(
    {
      version: 3,
      layout: {
        kind: 'split', id: 's1', dir: 'row', ratio: 0.5,
        a: { kind: 'leaf', id: 'p1', sessionId: 's1' },
        b: { kind: 'leaf', id: 'p2', sessionId: 's2' },
      },
      focused: 'p2',
      preset: 2,
      seeded: true,
      views: [],
      currentViewId: null,
    },
    undefined,
    { workspaces: { groups: [], workspaceId: 'default', get archivedSessionIds() { return archived } } },
  )

  /* The one-shot reconcile has run (or not); archiving must still be honoured afterwards. */
  hook.reconcile()
  assert.deepEqual(leavesOf(hook).map((leaf) => leaf.sessionId), ['s1', 's2'], 'nothing archived yet')

  archived = ['s1']
  hook.clearArchived()
  assert.deepEqual(
    leavesOf(hook).map((leaf) => leaf.sessionId),
    [null, 's2'],
    'the archived Session leaves its pane and the survivor keeps its position',
  )
  assert.equal(hook.state().focused, 'p2', 'focus stays on the pane the user was on')

  /* Archiving the focused pane's Session empties that pane but keeps it, so focus is still
     valid — panes are only emptied, never removed. */
  archived = ['s2']
  hook.clearArchived()
  const remaining = leavesOf(hook)
  assert.equal(remaining.length, 2, 'the pane is kept, not removed')
  assert.deepEqual(
    remaining.map((leaf) => leaf.sessionId),
    [null, null],
    'both panes are empty once both Sessions are archived',
  )
  assert.equal(hook.state().focused, 'p2', 'focus is unchanged because the pane still exists')

  /* A host that does not publish an archived set must not break anything. */
  const bare = bootWithHook({
    version: 3,
    layout: {
      kind: 'split', id: 's1', dir: 'row', ratio: 0.5,
      a: { kind: 'leaf', id: 'p1', sessionId: 's1' },
      b: { kind: 'leaf', id: 'p2', sessionId: 's2' },
    },
    focused: 'p1',
    preset: 2,
    seeded: true,
    views: [],
    currentViewId: null,
  }).hook
  bare.clearArchived()
  assert.deepEqual(leavesOf(bare).map((leaf) => leaf.sessionId), ['s1', 's2'], 'no archived set means no clearing')
})

test('applying a saved split prunes Sessions the host no longer has', () => {
  const layout = (first, second) => ({
    kind: 'split', id: 's1', dir: 'row', ratio: 0.5,
    a: { kind: 'leaf', id: 'p1', sessionId: first },
    b: { kind: 'leaf', id: 'p2', sessionId: second },
  })
  const seed = {
    version: 3,
    layout: layout('s1', null),
    focused: 'p1',
    preset: 2,
    seeded: true,
    currentViewId: null,
    views: [
      { id: 'stale', name: 'Old split', layout: layout('s1', 'session-deleted'), savedAt: 1 },
      { id: 'archived', name: 'Archived split', layout: layout('s1', 's2'), savedAt: 2 },
    ],
  }

  /* s2 exists in the list but is archived; session-deleted does not exist at all. */
  const gone = bootWithHook(seed, undefined, {
    sessionsList: () => ({ phase: 'ready', ids: ['s1', 's2'], byId: { s1: { id: 's1', title: 'Alpha', blank: false }, s2: { id: 's2', title: 'Beta', blank: false } } }),
  }).hook
  gone.applyView('stale')
  const afterGone = leavesOf(gone)
  assert.deepEqual(afterGone.map((leaf) => leaf.sessionId), ['s1', null], 'a deleted Session is not bound')
  assert.equal(afterGone.length, 2, 'the shape of the saved split is kept')
  assert.equal(gone.state().preset, 2, 'the pane count follows the restored split')

  /* The stored entry heals itself, because the pruned layout becomes the current view. */
  const healed = gone.state().views.find((view) => view.id === 'stale')
  assert.ok(healed !== undefined, 'the saved entry still exists')
  assert.equal(leavesOf({ state: () => ({ layout: healed.layout }) })[1].sessionId, null, 'the saved entry no longer names the dead Session')

  const archived = bootWithHook(seed, undefined, {
    sessionsList: () => ({ phase: 'ready', ids: ['s1', 's2'], byId: { s1: { id: 's1', title: 'Alpha', blank: false }, s2: { id: 's2', title: 'Beta', blank: false } } }),
    workspaces: { groups: [], workspaceId: 'default', archivedSessionIds: ['s2'] },
  }).hook
  archived.applyView('archived')
  assert.deepEqual(leavesOf(archived).map((leaf) => leaf.sessionId), ['s1', null], 'an archived Session is not bound')

  /* While the list is still loading there is no authority to prune against, so keep the ids. */
  const loading = bootWithHook(seed, undefined, {
    sessionsList: () => ({ phase: 'loading', ids: [], byId: {} }),
  }).hook
  loading.applyView('stale')
  assert.deepEqual(leavesOf(loading).map((leaf) => leaf.sessionId), ['s1', 'session-deleted'], 'nothing is pruned before the list is ready')
})

test('opening a conversation lands on a valid pane, whatever shape it switches to', () => {
  const two = (first, second) => ({
    kind: 'split', id: 's1', dir: 'row', ratio: 0.5,
    a: { kind: 'leaf', id: 'p1', sessionId: first },
    b: { kind: 'leaf', id: 'p2', sessionId: second },
  })
  const four = {
    kind: 'split', id: 's1', dir: 'row', ratio: 0.5,
    a: { kind: 'leaf', id: 'p1', sessionId: 's1' },
    b: { kind: 'split', id: 's2', dir: 'col', ratio: 0.5,
      a: { kind: 'split', id: 's3', dir: 'col', ratio: 0.5,
        a: { kind: 'leaf', id: 'p2', sessionId: 's2' },
        b: { kind: 'leaf', id: 'p3', sessionId: 's3' } },
      b: { kind: 'leaf', id: 'p4', sessionId: 's4' } },
  }

  /* Focused on p4 (a four-pane id) while the saved split has only two panes. */
  const hook = bootWithHook({
    version: 3,
    layout: four,
    focused: 'p4',
    preset: 4,
    seeded: true,
    currentViewId: null,
    views: [{ id: 'small', name: 'Two', layout: two('s1', 's2'), savedAt: 1 }],
  }, undefined, {
    sessionsList: () => ({
      phase: 'ready',
      ids: ['s1', 's2', 's3', 's4'],
      byId: {
        s1: { id: 's1', title: 'A', blank: false },
        s2: { id: 's2', title: 'B', blank: false },
        s3: { id: 's3', title: 'C', blank: false },
        s4: { id: 's4', title: 'D', blank: false },
      },
    }),
  }).hook

  hook.openFor('s1')
  const switched = hook.state()
  const ids = leavesOf(hook).map((leaf) => leaf.id)
  assert.ok(
    ids.includes(switched.focused),
    'switching to a smaller saved split must not leave focus on a pane that no longer exists',
  )
  assert.equal(switched.focused, 'p1', 'the pane holding the requested Session wins when the old focus is invalid')
  assert.equal(switched.currentViewId, 'small', 'the saved split becomes current')

  /* Opening a Session that already sits in the ad-hoc split moves focus to its pane. */
  const adHoc = bootWithHook({
    version: 3,
    layout: two('s1', 's2'),
    focused: 'p2',
    preset: 2,
    seeded: true,
    currentViewId: null,
    views: [],
  }).hook
  adHoc.openFor('s1')
  assert.equal(adHoc.state().focused, 'p1', 'opening a Session on stage moves focus to its pane')

  /* A Session in no split at all replaces the stage with a two-pane split holding it. */
  adHoc.openFor('s3')
  assert.equal(leavesOf(adHoc)[0].sessionId, 's3', 'an unknown Session starts a fresh split holding it')
  assert.equal(leavesOf(adHoc).length, 2, 'the fresh split keeps the product minimum of two panes')
})

/** The registered main panel component, from a freshly applied bundle. */
function stageComponentOf() {
  const { hook, context } = bootWithHook({
    version: 3,
    layout: {
      kind: 'split', id: 's1', dir: 'row', ratio: 0.5,
      a: { kind: 'leaf', id: 'p1', sessionId: 's1' },
      b: { kind: 'leaf', id: 'p2', sessionId: 's2' },
    },
    focused: 'p1',
    preset: 2,
    seeded: true,
    currentViewId: null,
    views: [],
  })
  assert.ok(hook !== undefined)
  const main = context.registered.find((entry) => entry.name === 'main')
  assert.ok(main !== undefined, 'main panel was not registered')
  return main.component
}

test('the split never drops below the two-pane minimum', () => {
  const seed = {
    version: 3,
    layout: {
      kind: 'split', id: 's1', dir: 'row', ratio: 0.5,
      a: { kind: 'leaf', id: 'p1', sessionId: 's1' },
      b: { kind: 'leaf', id: 'p2', sessionId: null },
    },
    focused: 'p1',
    preset: 2,
    seeded: true,
    currentViewId: null,
    views: [],
  }
  const { hook } = bootWithHook(seed)

  /* Removing the only empty pane of a two-pane split must be refused. */
  hook.remove('p2')
  assert.equal(leavesOf(hook).length, 2, 'the split cannot drop to one pane')

  /* With three panes the same removal is allowed and the shape shrinks to two. */
  hook.shape(3)
  const emptyLeaf = leavesOf(hook).find((leaf) => leaf.sessionId === null)
  assert.ok(emptyLeaf !== undefined, 'the third pane starts empty')
  hook.remove(emptyLeaf.id)
  assert.equal(leavesOf(hook).length, 2, 'an empty pane is removable while three exist')

  /* A bound pane is never removed — it is cleared, keeping the shape. */
  hook.shape(3)
  const first = leavesOf(hook)[0]
  hook.remove(first.id)
  assert.equal(leavesOf(hook).length, 3, 'removing a bound pane keeps the shape')
  assert.equal(leavesOf(hook)[0].sessionId, null, 'a bound pane is cleared, not removed')
})

test('the pane header hides remove where it cannot act', () => {
  /* Boot one bundle per case and render the component from THAT boot: a second boot would
     install its own store and the render would show the wrong layout. */
  const renderStage = (layout, focused) => {
    const { context } = bootWithHook({
      version: 3,
      layout,
      focused,
      preset: 4,
      seeded: true,
      currentViewId: null,
      views: [],
    })
    const main = context.registered.find((entry) => entry.name === 'main')
    assert.ok(main !== undefined, 'main panel was not registered')
    return expand(
      main.component({
        renderSlot: () => null,
        SessionProvider: ({ children }) => children,
        useSessions: (selector) => selector(SESSIONS),
        useSessionStatus: (selector) => selector(new Map()),
      }),
    )
  }

  const findRemoveButtons = (tree) => {
    const out = []
    const walk = (node) => {
      if (node == null || typeof node !== 'object') return
      if (Array.isArray(node)) { node.forEach(walk); return }
      const label = node.props && node.props['aria-label']
      if (typeof label === 'string' && label === 'remove') out.push(node)
      for (const child of node.children ?? []) walk(child)
    }
    walk(tree)
    return out
  }

  /* Two panes, one empty: the empty pane must not offer remove. */
  const twoPanes = renderStage({
    kind: 'split', id: 's1', dir: 'row', ratio: 0.5,
    a: { kind: 'leaf', id: 'p1', sessionId: 's1' },
    b: { kind: 'leaf', id: 'p2', sessionId: null },
  }, 'p1')
  assert.equal(findRemoveButtons(twoPanes).length, 1, 'only the bound pane offers remove at the minimum')

  /* Three panes: the empty one can be removed again. */
  const threePanes = renderStage({
    kind: 'split', id: 's1', dir: 'row', ratio: 0.5,
    a: { kind: 'leaf', id: 'p1', sessionId: 's1' },
    b: { kind: 'split', id: 's2', dir: 'col', ratio: 0.5,
      a: { kind: 'leaf', id: 'p2', sessionId: null },
      b: { kind: 'leaf', id: 'p3', sessionId: 's2' } },
  }, 'p1')
  assert.equal(findRemoveButtons(threePanes).length, 3, 'above the minimum every pane offers remove')
})

test('the maximize claim survives only while its pane keeps its Session', () => {
  const three = {
    kind: 'split', id: 's1', dir: 'row', ratio: 0.5,
    a: { kind: 'leaf', id: 'p1', sessionId: 's1' },
    b: { kind: 'split', id: 's2', dir: 'col', ratio: 0.5,
      a: { kind: 'leaf', id: 'p2', sessionId: 's2' },
      b: { kind: 'leaf', id: 'p3', sessionId: null } },
  }
  const seed = {
    version: 3,
    layout: three,
    focused: 'p2',
    preset: 3,
    seeded: true,
    currentViewId: null,
    views: [],
  }

  /* Maximizing then clearing the pane drops the claim. */
  const cleared = bootWithHook(seed).hook
  cleared.maximize('p2')
  assert.equal(cleared.state().maximized, 'p2', 'maximize records the pane')
  cleared.bind('p2', null)
  assert.equal(cleared.state().maximized, null, 'an emptied pane cannot stay maximized')

  /* Moving the maximized Session into another pane clears the pane it left, so the claim goes. */
  const moved = bootWithHook(seed).hook
  moved.maximize('p2')
  moved.bind('p1', 's2')
  const movedState = moved.state()
  assert.equal(movedState.maximized, null, 'moving the watched Session away drops the claim')
  assert.equal(leavesOf(moved)[0].sessionId, 's2', 'the Session really moved to the target pane')

  /* A bind that does not disturb the maximized pane keeps the claim: the user is still watching it. */
  const undisturbed = bootWithHook(seed).hook
  undisturbed.maximize('p2')
  undisturbed.bind('p3', 's3')
  assert.equal(undisturbed.state().maximized, 'p2', 'binding an unrelated pane must not drop the claim')
  /* ...and focus stays on the pane the user is watching, because every keyboard action lands on the
     focused pane and the other one is not on screen. */
  assert.equal(undisturbed.state().focused, 'p2', 'focus stays on the pane the user is watching')

  /* Switching to another saved split drops it too. */
  const switched = bootWithHook({
    ...seed,
    views: [{
      id: 'other', name: 'Other', savedAt: 1,
      layout: {
        kind: 'split', id: 's9', dir: 'row', ratio: 0.5,
        a: { kind: 'leaf', id: 'p1', sessionId: 's3' },
        b: { kind: 'leaf', id: 'p2', sessionId: null },
      },
    }],
  }).hook
  switched.maximize('p2')
  switched.openFor('s3')
  assert.equal(switched.state().maximized, null, 'switching splits drops the maximize claim')
})

test('an empty pane cannot be maximized, and clearing the maximized pane drops the claim', () => {
  const three = {
    kind: 'split', id: 's1', dir: 'row', ratio: 0.5,
    a: { kind: 'leaf', id: 'p1', sessionId: 's1' },
    b: { kind: 'split', id: 's2', dir: 'col', ratio: 0.5,
      a: { kind: 'leaf', id: 'p2', sessionId: 's2' },
      b: { kind: 'leaf', id: 'p3', sessionId: null } },
  }
  const seed = { version: 3, layout: three, focused: 'p1', preset: 3, seeded: true, currentViewId: null, views: [] }

  /* Maximizing an empty pane would cover every other conversation with a picker. */
  const empty = bootWithHook(seed).hook
  empty.maximize('p3')
  assert.equal(empty.state().maximized, null, 'an empty pane must not become maximized')

  /* The keyboard path goes through the same function, so the same refusal holds. */
  const bound = bootWithHook(seed).hook
  bound.maximize('p2')
  assert.equal(bound.state().maximized, 'p2', 'a bound pane can be maximized')

  /* Removing (clearing) the maximized pane must drop the claim — this branch bypasses bind. */
  bound.remove('p2')
  assert.equal(bound.state().maximized, null, 'clearing the maximized pane drops the claim')
  assert.equal(leavesOf(bound).find((leaf) => leaf.id === 'p2').sessionId, null, 'the pane is emptied, not removed')
})

test('the pane header offers maximize only where it does something', () => {
  const renderStage = (layout) => {
    const { context } = bootWithHook({
      version: 3,
      layout,
      focused: 'p1',
      preset: 3,
      seeded: true,
      currentViewId: null,
      views: [],
    })
    const main = context.registered.find((entry) => entry.name === 'main')
    return expand(
      main.component({
        renderSlot: () => null,
        SessionProvider: ({ children }) => children,
        useSessions: (selector) => selector(SESSIONS),
        useSessionStatus: (selector) => selector(new Map()),
      }),
    )
  }
  const countLabel = (tree, label) => {
    let total = 0
    const walk = (node) => {
      if (node == null || typeof node !== 'object') return
      if (Array.isArray(node)) { node.forEach(walk); return }
      if (node.props && node.props['aria-label'] === label) total += 1
      for (const child of node.children ?? []) walk(child)
    }
    walk(tree)
    return total
  }

  const tree = renderStage({
    kind: 'split', id: 's1', dir: 'row', ratio: 0.5,
    a: { kind: 'leaf', id: 'p1', sessionId: 's1' },
    b: { kind: 'split', id: 's2', dir: 'col', ratio: 0.5,
      a: { kind: 'leaf', id: 'p2', sessionId: 's2' },
      b: { kind: 'leaf', id: 'p3', sessionId: null } },
  })
  assert.equal(countLabel(tree, 'maximize'), 2, 'only bound panes offer maximize')
  assert.equal(countLabel(tree, 'remove'), 3, 'every pane can still be cleared or removed at three panes')
})

test('the empty picker distinguishes "no conversations yet" from "no matches"', () => {
  const renderPicker = (list) => {
    const { context } = bootWithHook(
      {
        version: 3,
        layout: {
          kind: 'split', id: 's1', dir: 'row', ratio: 0.5,
          a: { kind: 'leaf', id: 'p1', sessionId: null },
          b: { kind: 'leaf', id: 'p2', sessionId: null },
        },
        focused: 'p1',
        preset: 2,
        seeded: true,
        currentViewId: null,
        views: [],
      },
      undefined,
      { sessionsList: () => list },
    )
    const main = context.registered.find((entry) => entry.name === 'main')
    return expand(
      main.component({
        renderSlot: () => null,
        SessionProvider: ({ children }) => children,
        useSessions: (selector) => selector(list),
        useSessionStatus: (selector) => selector(new Map()),
      }),
    )
  }

  const emptyTexts = (tree) => {
    const out = []
    const walk = (node) => {
      if (node == null || typeof node !== 'object') return
      if (Array.isArray(node)) { node.forEach(walk); return }
      if (node.props && node.props.className === 'mv-picker-empty') {
        for (const child of node.children ?? []) if (typeof child === 'string') out.push(child)
      }
      for (const child of node.children ?? []) walk(child)
    }
    walk(tree)
    return out
  }

  /* A host with no Sessions at all: the picker explains what to do. */
  const noSessions = renderPicker({ phase: 'ready', ids: [], byId: {} })
  const firstRun = emptyTexts(noSessions)
  assert.ok(firstRun.length >= 1, 'a first run must say something')
  assert.ok(firstRun.every((entry) => entry === 'pickNone'), 'a first run uses the "no conversations yet" copy, got ' + JSON.stringify(firstRun))

  /* Sessions exist but the filter matches none: the other sentence. */
  const withSessions = renderPicker({
    phase: 'ready',
    ids: ['s1'],
    byId: { s1: { id: 's1', title: 'Alpha', blank: false } },
  })
  assert.equal(emptyTexts(withSessions).length, 0, 'with one Session the picker lists it instead of a message')
})

test('the stage bar shows which saved split is on stage', () => {
  const two = (first, second) => ({
    kind: 'split', id: 's1', dir: 'row', ratio: 0.5,
    a: { kind: 'leaf', id: 'p1', sessionId: first },
    b: { kind: 'leaf', id: 'p2', sessionId: second },
  })

  const renderWith = (currentViewId, views) => {
    const { context } = bootWithHook({
      version: 3,
      layout: two('s1', 's2'),
      focused: 'p1',
      preset: 2,
      seeded: true,
      currentViewId,
      views,
    })
    const main = context.registered.find((entry) => entry.name === 'main')
    return expand(
      main.component({
        renderSlot: () => null,
        SessionProvider: ({ children }) => children,
        useSessions: (selector) => selector(SESSIONS),
        useSessionStatus: (selector) => selector(new Map()),
      }),
    )
  }

  const barNames = (tree) => {
    const out = []
    const walk = (node) => {
      if (node == null || typeof node !== 'object') return
      if (Array.isArray(node)) { node.forEach(walk); return }
      if (node.props && node.props.className === 'mv-bar-view') {
        for (const child of node.children ?? []) if (typeof child === 'string') out.push(child)
      }
      for (const child of node.children ?? []) walk(child)
    }
    walk(tree)
    return out
  }

  const views = [{ id: 'v1', name: '盯盘 A 组', layout: two('s1', 's2'), savedAt: 1 }]

  /* While a saved split is active, its name is visible without opening the popover. */
  assert.deepEqual(barNames(renderWith('v1', views)), ['盯盘 A 组'], 'the active split name belongs in the bar')

  /* On an ad-hoc split there is no saved split, so nothing extra appears. */
  assert.deepEqual(barNames(renderWith(null, views)), [], 'an ad-hoc split shows no name')

  /* A stale currentViewId (entry gone) must not render an empty label. */
  assert.deepEqual(barNames(renderWith('gone', views)), [], 'a dangling currentViewId renders nothing')
})

test('a workspaces snapshot without an archive list still seeds panes', () => {
  /* The host builds `archivedSessionIds` with the snapshot; before the first frame it may be
     absent. Seeding must then treat every Session as not-archived instead of throwing. */
  const layout = {
    kind: 'split', id: 's1', dir: 'row', ratio: 0.5,
    a: { kind: 'leaf', id: 'p1', sessionId: 's1' },
    b: { kind: 'leaf', id: 'p2', sessionId: 's2' },
  }
  const { hook } = bootWithHook(
    { version: 3, layout, focused: 'p1', preset: 2, seeded: false, views: [], currentViewId: null },
    null,
    { omitArchived: true },
  )
  const picked = hook.seed(2)
  assert.ok(Array.isArray(picked), 'seeding returns a list')
  assert.ok(picked.length > 0, 'and still finds conversations')
})

test('the panel icon follows the requested size', () => {
  const { context } = bootWithHook(null)
  const icon = context.registered.find((entry) => entry.name === 'sidebar.panellist')
  assert.ok(icon !== undefined, 'the sidebar icon was registered')

  const sizeOf = (tree) => {
    const found = []
    const walk = (node) => {
      if (node === null || node === undefined || typeof node !== 'object') return
      if (Array.isArray(node)) { node.forEach(walk); return }
      if (node.type === 'svg') found.push(node.props)
      for (const child of node.children ?? []) walk(child)
    }
    walk(tree)
    return found[0]
  }

  /* The slot's owner props carry the requested square edge; the glyph must use it. */
  const asked = expand(icon.component({ size: 20, active: false, useSessionStatus: (selector) => selector(new Map()) }))
  assert.equal(sizeOf(asked).width, 20, 'a 20px request draws a 20px glyph')

  const fallback = expand(icon.component({ active: false, useSessionStatus: (selector) => selector(new Map()) }))
  assert.equal(sizeOf(fallback).width, 16, 'without a request the glyph stays 16px')
})

test('the shortcut registration matches the host contract', () => {
  /* Verified against the host registry (`@deepseek-ai/dsh-client-shortcuts`):
     - defaults are keyed `<runtime>:<platform>` and resolved with exactly that string;
     - `label()` is called as a function and `aliases` is read as an array;
     - dispatch consults `regions`, blocks when `modals` does not contain the open modal, and runs
       `resolve(...).run()` only when resolve answers status 'handled'. */
  const { context } = bootWithHook(null)
  const commands = context.registered.shortcuts
  assert.ok(commands.length >= 5, 'every pane command is registered')

  for (const command of commands) {
    assert.equal(typeof command.id, 'string', 'a command needs an id')
    assert.equal(typeof command.label, 'function', 'the label is re-read per locale, so it must be a function')
    assert.ok(Array.isArray(command.aliases), 'aliases is an array')
    assert.ok(Array.isArray(command.regions) && command.regions.includes('page'), 'page input must reach the command')
    assert.ok(Array.isArray(command.modals), 'modals is an array')
    assert.equal(typeof command.resolve, 'function', 'resolve produces the runnable answer')

    /* Only desktop profiles carry a default: the web shell rejects these chords, and declaring one
       would fail registration and lose the command. */
    for (const key of Object.keys(command.defaults)) {
      assert.ok(key.startsWith('desktop:'), 'only desktop defaults are declared, found ' + key)
      const binding = command.defaults[key]
      assert.equal(typeof binding.code, 'string', 'a default names a physical key code')
      assert.ok(Array.isArray(binding.modifiers), 'a default names its modifiers')
      assert.ok(binding.modifiers.includes('primary') && binding.modifiers.includes('alt'), 'defaults use primary+alt')
    }
  }

  /* The fixture has the multiview panel active, so a command owns the keystroke here; the other
     answer the dispatcher understands is 'pass', returned when another panel is showing. */
  const answer = commands[0].resolve()
  assert.equal(answer.status, 'handled', 'an active panel handles its own keystroke')
  assert.equal(typeof answer.run, 'function', 'a handled answer carries the work to run')
})

test('embeds the shipped Conversation through the host factory', () => {
  /* Verified against `@deepseek-ai/dsh-client-ui-conversation` and
     `@deepseek-ai/dsh-client-ui-subagent`: both call
     `renderFactorySlot('conversation.content', { variant, phase, hero }, { slots: { views } })`,
     and the renderer passes `options.fallback` straight to the outlet. */
  const { context } = bootWithHook(null)
  const pane = context.registered.find((entry) => entry.name === 'multiview.pane')
  assert.ok(pane !== undefined, 'the pane slot was registered')

  const calls = []
  const session = {
    sessionId: 's1',
    openState: 'open',
    removed: false,
    promptAttempted: false,
    blank: false,
    subagent: null,
  }
  const conversation = { phase: 'blank' }
  const tree = expand(
    pane.component({
      sessionId: 's1',
      useSession: (selector) => selector(session),
      useConversation: (selector) => selector(conversation),
      useSessions: (selector) => selector({ byId: { s1: { blank: true } } }),
      renderFactorySlot: (name, props, options) => {
        calls.push({ name, props, options })
        return null
      },
      renderSlot: () => null,
    }),
  )
  assert.equal(calls.length, 1, 'the pane renders exactly one factory')
  const call = calls[0]
  assert.equal(call.name, 'conversation.content', 'it embeds the shipped conversation content')
  assert.equal(call.props.variant, 'embedded', 'embedded, which is how the host renders its own subagent pane')
  assert.ok(['settling', 'hero', 'active'].includes(call.props.phase), 'phase is one of the host enum values')
  assert.equal(typeof call.props.hero, 'boolean', 'hero is a boolean')
  assert.equal(typeof call.options.slots.views, 'function', 'the chat view is pinned through the local views slot')
  assert.ok(call.options.fallback !== undefined && call.options.fallback !== null, 'a fallback explains a host without the factory')
})

test('the toolbar tooltip names the build and appends the unverified note only on hosts this build has not run on', () => {
  const seeded = {
    version: 3,
    layout: {
      kind: 'split',
      id: 's1',
      dir: 'row',
      ratio: 0.5,
      a: { kind: 'leaf', id: 'p1', sessionId: 's1' },
      b: { kind: 'leaf', id: 'p2', sessionId: 's2' },
    },
    focused: 'p1',
    preset: 2,
    seeded: true,
    views: [],
    currentViewId: null,
  }
  const dom = installDom({ 'dsh.multiview.v1': JSON.stringify(seeded) })
  const context = createContext()
  const host = globalThis
  let loaded = null
  host.__ModuleLoader__ = { load: (spec) => { loaded = spec } }
  delete host.__DSH_BOOT__
  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  new Function('window', 'document', 'localStorage', source)(host, dom.document ?? globalThis.document, globalThis.localStorage)
  const module = loaded.factory((name) => {
    if (name === 'react') return React
    throw new Error('unexpected require: ' + name)
  })
  module.apply(context.ctx)
  const main = context.registered.find((entry) => entry.name === 'main')
  assert.ok(main !== undefined, 'main panel was not registered')

  const titleFor = (version) => {
    if (version === undefined) delete host.__DSH_BOOT__
    else host.__DSH_BOOT__ = { release: { version } }
    const tree = main.component({
      renderSlot: () => null,
      SessionProvider: ({ children }) => children,
      useSessions: (selector) => selector(SESSIONS),
      useSessionStatus: (selector) => selector(new Map()),
    })
    const bar = findByClass(expand(tree), 'mv-bar-title')
    assert.equal(bar.length, 1, 'the toolbar title is missing')
    return bar[0].props.title
  }

  try {
    const base = titleFor(undefined)
    assert.ok(typeof base === 'string' && base.includes(' · '), 'the tooltip names the running build: ' + base)
    /* Hosts the bundle has actually run on stay quiet (README "Status and support"). */
    for (const version of ['0.2.1-rc.5', '0.2.1', '0.2.2-rc.1', '0.3.0-rc.1', '0.3.0-rc.2', '0.3.0-rc.3', '0.3.0-rc.4', '0.3.0-rc.5', '0.4.0-rc.1']) {
      assert.equal(titleFor(version), base, version + ' is a verified host, so its tooltip must not carry the unverified note')
    }
    /* Anything not on that list — including later 0.3 rcs and plain 0.3.0 — has to say so. */
    for (const version of ['0.2.0', '0.2.3-rc.1', '0.3.0-rc.0', '0.3.0-rc.6', '0.3.0-rc.10', '0.3.0-rc.4.1', '0.3.0', '0.3.1', '0.4.0-alpha.1', '0.4.0-rc.2', '0.4.0', '0.5.0']) {
      const title = titleFor(version)
      assert.notEqual(title, base, version + ' has not been verified; the tooltip must say so')
      /* The locale face is not bound in this fake host, so the note renders as its key here; the real
         UI fills the version placeholder. What matters at this level is that the note is appended. */
      assert.ok(title.startsWith(base + ' · '), 'an unverified host must append the note: ' + title)
    }
  } finally {
    delete host.__DSH_BOOT__
  }
})
