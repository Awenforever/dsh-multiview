/**
 * Shared test harness: a fake host that boots the real bundle, plus a stateful hook runtime so
 * components behind `useState` can be opened, clicked and re-rendered.
 *
 * Extracted from the interaction tests once a second file needed it; duplicating the host is how
 * the two copies drift apart and start disagreeing about what the bundle is given.
 */
import { readFileSync } from 'node:fs'

/* ---------- element tree ---------- */
export function createElement(type, props, ...children) {
  return { type, props: props ?? {}, children: children.flat(Infinity).filter((child) => child != null) }
}

/* ---------- mutable React surface ----------
   The bundle captures this object once, so swapping its hook methods between passes is how the
   harness supplies live state without touching shipped code. */
export const React = {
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

/* ---------- stateful hook runtime ---------- */
const componentIds = new WeakMap()
let nextComponentId = 1
/** Stable identity for a function component. */
function idFor(type) {
  const existing = componentIds.get(type)
  if (existing !== undefined) return existing
  const assigned = nextComponentId++
  componentIds.set(type, assigned)
  return assigned
}

/* Set by expand()/renderOnce() so hooks know which instance is rendering. */
let currentKey = 'root'
/* The stage element every fake ref resolves to. `bootHost` seeds it from `stageWidth` /
   `stageHeight` so a test can mount the stage already tall (or already narrow). */
let stageFrame = { width: 1400, height: 900 }

export function createHarness() {
  const slots = { state: new Map(), refs: new Map() }
  let cursor = 0
  let dirty = false
  let effects = []
  const effectCleanups = new Map()

  const hooks = {
    useState(initial) {
      const key = currentKey + ':' + String(cursor++)
      if (!slots.state.has(key)) slots.state.set(key, typeof initial === 'function' ? initial() : initial)
      const set = (next) => {
        const current = slots.state.get(key)
        const value = typeof next === 'function' ? next(current) : next
        if (value === current) return
        slots.state.set(key, value)
        dirty = true
      }
      return [slots.state.get(key), set]
    },
    useReducer(_reducer, initial) {
      const key = currentKey + ':' + String(cursor++)
      if (!slots.state.has(key)) slots.state.set(key, initial)
      const dispatch = (next) => {
        const current = slots.state.get(key)
        slots.state.set(key, typeof next === 'function' ? next(current) : next)
        dirty = true
      }
      return [slots.state.get(key), dispatch]
    },
    useRef(initial) {
      const key = currentKey + ':' + String(cursor++)
      if (!slots.refs.has(key)) slots.refs.set(key, { current: initial })
      return slots.refs.get(key)
    },
    useEffect(effect) {
      effects.push({ key: currentKey + ':' + String(cursor++), effect })
    },
    useLayoutEffect(effect) {
      effects.push({ key: currentKey + ':' + String(cursor++), effect })
    },
    useMemo(factory) {
      return factory()
    },
    useCallback(callback) {
      return callback
    },
    useContext() {
      return {}
    },
    useSyncExternalStore(_subscribe, getSnapshot) {
      return getSnapshot()
    },
    createContext(value) {
      return { Provider: null, _value: value }
    },
  }

  function renderOnce(component, props) {
    cursor = 0
    dirty = false
    effects = []
    const saved = {}
    for (const key of Object.keys(hooks)) {
      saved[key] = React[key]
      React[key] = hooks[key]
    }
    const savedKey = currentKey
    currentKey = String(idFor(component)) + '@root'
    try {
      return expand(component(props))
    } finally {
      currentKey = savedKey
      for (const key of Object.keys(saved)) React[key] = saved[key]
    }
  }

  /**
   * Render until the tree stops changing, then start the final pass's effects.
   *
   * Effects of the last pass must run too: a debounced search or an interval is *registered* during
   * that pass, and skipping it means the scheduled work never starts, which looks like a component
   * that ignores its input.
   */
  function flushEffects(pending) {
    for (const { key, effect } of pending) {
      const previous = effectCleanups.get(key)
      if (typeof previous === 'function') {
        try {
          previous()
        } catch {
          /* A failing cleanup must not hide the assertion that follows. */
        }
        effectCleanups.delete(key)
      }
      const cleanup = effect()
      if (typeof cleanup === 'function') effectCleanups.set(key, cleanup)
    }
  }

  function render(component, props, maxPasses = 20) {
    let tree = renderOnce(component, props)
    let pass = 0
    while (dirty && pass < maxPasses) {
      const pending = effects
      effects = []
      flushEffects(pending)
      tree = renderOnce(component, props)
      pass += 1
    }
    flushEffects(effects)
    effects = []
    return tree
  }

  /** Run every effect cleanup, as unmounting the tree would. */
  function unmount() {
    for (const [key, cleanup] of effectCleanups) {
      try {
        cleanup()
      } catch {
        /* ignore */
      }
      effectCleanups.delete(key)
    }
  }

  return { render, unmount }
}

/* ---------- tree helpers ---------- */
export function expand(node, depth = 0, path = 'r') {
  if (node == null || depth > 60) return node
  if (Array.isArray(node)) return node.map((child, index) => expand(child, depth, path + '.' + String(index)))
  if (typeof node !== 'object') return node
  if (typeof node.type === 'function') {
    const children = node.children.length <= 1 ? node.children[0] : node.children
    const isClass = node.type.prototype && node.type.prototype.render !== undefined
    const saved = currentKey
    /* The path makes two instances of one component distinct; the id keeps components apart. */
    currentKey = String(idFor(node.type)) + '@' + path
    try {
      if (isClass) {
        const instance = new node.type({ ...node.props, children })
        return expand(instance.render(), depth + 1, path)
      }
      return expand(node.type({ ...node.props, children }), depth + 1, path)
    } finally {
      currentKey = saved
    }
  }
  /* A ref must resolve to something an observer can measure, otherwise every effect that touches
     `ref.current` silently skips its work and the branch it guards is never exercised. */
  const ref = node.props.ref
  if (ref !== null && typeof ref === 'object' && 'current' in ref) {
    if (ref.current === null) {
      const element = {
        clientWidth: stageFrame.width,
        clientHeight: stageFrame.height,
        style: {},
        addEventListener() {},
        removeEventListener() {},
        querySelector() { return null },
        querySelectorAll() { return [] },
        getAttribute() { return null },
        closest() { return null },
        contains() { return false },
        focus() {},
        setAttribute() {},
      }
      ref.current = element
      if (Array.isArray(globalThis.document?.resizedElements)) globalThis.document.resizedElements.push(element)
    }
  }
  return { ...node, children: (node.children ?? []).map((child, index) => expand(child, depth, path + '.' + String(index))) }
}

export function collect(node, predicate, out = []) {
  if (node == null || typeof node !== 'object') return out
  if (Array.isArray(node)) {
    node.forEach((child) => collect(child, predicate, out))
    return out
  }
  if (predicate(node)) out.push(node)
  for (const child of node.children ?? []) collect(child, predicate, out)
  return out
}

export const byClass = (tree, className) =>
  collect(tree, (node) => {
    const value = node.props && node.props.className
    return typeof value === 'string' && value.split(/\s+/).includes(className)
  })

export const byLabel = (tree, label) => collect(tree, (node) => node.props && node.props['aria-label'] === label)

export function textOf(node) {
  let text = ''
  const walk = (value) => {
    if (value == null) return
    if (typeof value === 'string' || typeof value === 'number') { text += String(value); return }
    if (Array.isArray(value)) { value.forEach(walk); return }
    if (typeof value === 'object') walk(value.children ?? [])
  }
  walk(node)
  return text.trim()
}

/** Minimal event object: handlers in the bundle call these two methods. */
export const fakeEvent = () => ({ stopPropagation: () => {}, preventDefault: () => {} })

/* ---------- fake host ---------- */
export const SESSION_IDS = ['s1', 's2', 's3']

export function makeSessions(ids = SESSION_IDS) {
  return {
    phase: 'ready',
    ids,
    byId: Object.fromEntries(ids.map((id) => [id, { id, title: id.toUpperCase(), blank: false }])),
  }
}

/**
 * Boot the real bundle against a fake host.
 * @param options - `sessions` snapshot, `archived` ids, and a persisted `seed` payload.
 * @returns the registered main component, the debug hook and the shortcut catalog.
 */
export function bootHost(options = {}) {
  const list = options.sessions ?? makeSessions()
  const archived = options.archived ?? []
  stageFrame = { width: options.stageWidth ?? 1400, height: options.stageHeight ?? 900 }
  const store = {}
  const localStorage = {
    getItem: (key) => (key in store ? store[key] : null),
    setItem: (key, value) => { store[key] = String(value) },
    removeItem: (key) => { delete store[key] },
  }
  /* `rawSeed` writes the exact string, which is how a corrupt or hand-edited document is simulated. */
  if (options.seed !== undefined) store['dsh.multiview.v1'] = JSON.stringify(options.seed)
  if (options.rawSeed !== undefined) store['dsh.multiview.v1'] = String(options.rawSeed)

  const document = {
    head: { appendChild: () => {}, removeChild: () => {} },
    createElement: () => ({ dataset: {}, style: {}, appendChild: () => {}, remove: () => {}, setAttribute: () => {}, focus: () => {} }),
    querySelector: () => null,
    querySelectorAll: () => [],
    body: { hasAttribute: () => false, setAttribute: () => {}, removeAttribute: () => {}, style: {} },
    addEventListener: () => {},
    removeEventListener: () => {},
    documentElement: { style: {} },
    activeElement: null,
  }
  /* Size is test-controlled: `host.resize({ width, height })` fires every observer. */
  const observers = new Set()
  class ResizeObserverStub {
    constructor(callback) {
      this.callback = callback
      this.targets = []
      observers.add(this)
    }
    observe(target) {
      this.targets.push(target)
    }
    unobserve() {}
    disconnect() {
      observers.delete(this)
    }
  }

  const window = {
    addEventListener: () => {},
    removeEventListener: () => {},
    matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
    requestAnimationFrame: (callback) => setTimeout(callback, 0),
    cancelAnimationFrame: (handle) => clearTimeout(handle),
    innerWidth: 1440,
    innerHeight: 900,
    devicePixelRatio: 1,
    location: { hostname: 'localhost', protocol: 'http:', search: '', href: 'http://localhost/' },
    navigator: { userAgent: 'node', platform: 'linux' },
  }
  /* The bundle reads storage through `window`, so the fake window has to carry the same objects. */
  /* `options.fetch` replaces the network; an unreachable host is the interesting case here. */
  const fakeFetch = options.fetch ?? (() => Promise.reject(new Error('offline in tests')))
  window.fetch = fakeFetch
  /* Bare `fetch(...)` inside the bundle resolves to globalThis, not to the fake window. */
  globalThis.fetch = fakeFetch
  window.AbortController = globalThis.AbortController
  window.localStorage = localStorage
  window.document = document
  window.window = window
  Object.assign(globalThis, {
    window,
    document,
    localStorage,
    location: window.location,
    /* Called bare, not through `window`, by code that defers work to the next frame. */
    requestAnimationFrame: window.requestAnimationFrame,
    cancelAnimationFrame: window.cancelAnimationFrame,
  })

  const registered = []
  registered.shortcuts = []
  /* Every Session retention a pane asks for, in order: [sessionId, options]. */
  const retainCalls = []
  const panel = { activePanelId: options.activePanelId === undefined ? 'multiview' : options.activePanelId }
  const context = {
    effect: (body) => { if (typeof body === 'function') body(); return () => {} },
    locale: { register: () => {}, bind: () => (key) => key },
    slots: {
      register: (declaration, component) => {
        registered.push({ name: declaration.name, key: declaration.key, component })
        return { dispose: () => {} }
      },
      inject: (name, body) => {
        const isGenerator = typeof body === 'function' && body.constructor && body.constructor.name === 'GeneratorFunction'
        return isGenerator ? [...body()] : body()
      },
    },
    sessions: {
      list: { getSnapshot: () => list },
      retain: (...args) => { retainCalls.push(args); return { ready: Promise.resolve(), release: () => {} } },
      useList: (selector) => selector(list),
      /* Content search: the happy path by default; a test can override it through options.search. */
      search: options.search ?? (() => Promise.resolve({ ok: true, value: { items: [], hasMore: false } })),
    },
    workspaces: {
      list: {
        getSnapshot: () =>
          options.omitArchived === true
            ? { items: [], pinnedSessionIds: [] }
            : { groups: [], workspaceId: 'default', items: [], archivedSessionIds: archived },
      },
      useList: (selector) => selector({ groups: [], workspaceId: 'default', items: [] }),
    },
    layout: {
      /* Which main panel the host has selected. A split test that starts outside the panel
         passes `activePanelId: null` so `selectPanel` behaves like the real navigation and the
         stage mounts afterwards. */
      panelInfo: { getSnapshot: () => ({ activePanelId: panel.activePanelId }) },
      usePanelInfo: (selector) => selector({ activePanelId: panel.activePanelId }),
      selectPanel: (id) => {
        panel.activePanelId = id === undefined ? null : id
        return true
      },
    },
    uiWorkspace: { openSession: () => {} },
    shortcuts: { register: (entry) => { registered.shortcuts.push(entry); return () => {} } },
  }

  let loaded = null
  const loader = { load: (spec) => { loaded = spec } }
  /* The bundle reads `window` for listeners and for the loader, so it must receive the fake window
     rather than globalThis: Node's globalThis has no addEventListener, and any effect that listens
     would throw only once effects actually run. */
  window.__ModuleLoader__ = loader
  globalThis.__ModuleLoader__ = loader
  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  new Function('window', 'document', 'localStorage', source)(window, document, localStorage)
  const module = loaded.factory((name) => {
    if (name === 'react') return React
    throw new Error('unexpected require: ' + name)
  })
  module.apply(context)

  const main = registered.find((entry) => entry.name === 'main')
  const icon = registered.find((entry) => entry.name === 'sidebar.panellist')
  /** Pretend the stage element is this size, then fire the observers. */
  const resize = ({ width = 1400, height = 900 } = {}) => {
    for (const element of document.resizedElements ?? []) {
      element.clientWidth = width
      element.clientHeight = height
    }
    for (const observer of [...observers]) observer.callback([], observer)
  }

  globalThis.ResizeObserver = ResizeObserverStub
  window.ResizeObserver = ResizeObserverStub
  document.resizedElements = []

  return {
    resize,
    stage: main === undefined ? undefined : main.component,
    icon: icon === undefined ? undefined : icon.component,
    hook: window.__mvDebug ?? globalThis.__mvDebug,
    shortcuts: registered.shortcuts,
    /* Every slot registration, so a test can drive the sidebar row action and menu item. */
    entries: registered,
    context,
    retainCalls,
  }
}

/** Pane leaves of the given layout in reading order. */
export function leavesOf(node, out = []) {
  if (node == null) return out
  if (node.kind === 'leaf') {
    out.push(node)
    return out
  }
  leavesOf(node.a, out)
  leavesOf(node.b, out)
  return out
}
