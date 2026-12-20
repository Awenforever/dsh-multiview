/**
 * Scenario test: the target situation end to end — three conversations watched at once.
 *
 * This is the acceptance test for the product's stated purpose: one person, 2-4 conversations making
 * progress on their own, who must notice the moment one needs them. It ties together injection, pane
 * binding, attention, the sidebar badge, the saved-split library and its name in the bar.
 */

import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  bootHost,
  createHarness,
  byClass,
  byLabel,
  collect,
  textOf,
  fakeEvent,
  leavesOf,
  makeSessions,
} from './harness.mjs'

const props = (list, statuses) => ({
  renderSlot: () => null,
  SessionProvider: ({ children }) => children,
  useSessions: (selector) => selector(list),
  useSessionStatus: (selector) => selector(statuses ?? new Map()),
})

test('watching three conversations: attention, badge, saved split and focus jump', () => {
  const list = makeSessions(['s1', 's2', 's3'])
  const { stage, icon, hook, shortcuts } = bootHost({ sessions: list })
  const harness = createHarness()

  /* 1. Put three conversations on stage, the way a user would. */
  hook.shape(3)
  hook.bind('p1', 's1')
  hook.bind('p2', 's2')
  hook.bind('p3', 's3')
  const state = hook.state()
  assert.deepEqual(leavesOf(state.layout).map((leaf) => leaf.sessionId), ['s1', 's2', 's3'], 'three panes hold three conversations')
  assert.equal(state.views.length, 1, 'the working set is remembered as a saved split')

  /* 2. Statuses: one blocked on a question, one finished unread, one merely running. */
  const statuses = new Map([
    ['s1', { pendingInteraction: {} }],
    ['s2', { completionUnread: true }],
    ['s3', { running: true }],
  ])

  /* The sidebar icon counts two panes that want the user — running does not count. */
  const iconTree = harness.render(icon, { size: 16, active: false, useSessionStatus: (selector) => selector(statuses) })
  const badges = byClass(iconTree, 'mv-icon-badge')
  assert.equal(badges.length, 1, 'the sidebar icon shows a badge')
  assert.equal(badges[0].props['data-count'], '2', 'the badge counts exactly the two panes that need the user')

  /* 3. The stage marks those two panes and leaves the running one quiet. */
  const tree = harness.render(stage, props(list, statuses))
  const dots = collectDots(tree)
  assert.deepEqual(dots.map((dot) => dot.props['data-state']), ['waiting', 'unread', 'running'], 'each pane reports its own state')

  /* Every non-idle dot is clickable (clicking focuses its pane); what "needs the user" changes is
     the badge count asserted above, not whether the dot can be clicked. */
  const dotButtons = byClass(tree, 'mv-dot-action')
  assert.equal(dotButtons.length, 3, 'each active pane dot is a button that focuses its pane')

  /* 4. The attention shortcut skips the running pane. */
  const attention = shortcuts.find((entry) => entry.id === 'multiview.pane.attention')
  assert.ok(attention !== undefined, 'the attention command is registered')
  const handled = attention.resolve()
  assert.equal(handled.status, 'handled', 'the command is live on the split panel')
  harness.render(stage, props(list, statuses))

  /* Focus starts on the last bound pane; jumping must land on a pane that needs the user. */
  const before = hook.state().focused
  assert.equal(before, 'p3', 'binding the third conversation focused it')
  handled.run()
  const after = hook.state().focused
  assert.ok(after === 'p1' || after === 'p2', 'the jump lands on a pane that wants the user, never the running one')

  /* 5. The saved split carries the working set, and its name reaches the bar once applied. */
  const view = hook.state().views[0]
  hook.renameView(view.id, '盯盘 A 组')
  hook.applyView(view.id)
  const named = harness.render(stage, props(list, statuses))
  assert.deepEqual(byClass(named, 'mv-bar-view').map((node) => textOf(node)), ['盯盘 A 组'], 'the bar names the split you are in')

  /* 6. Archiving a conversation empties its pane and drops it from the badge count. */
  const saved = hook.state()
  const payload = {
    version: 3,
    layout: saved.layout,
    focused: saved.focused,
    preset: saved.preset,
    seeded: true,
    views: saved.views,
    currentViewId: saved.currentViewId,
  }
  const archivedHost = bootHost({ sessions: list, archived: ['s2'], seed: payload })
  archivedHost.hook.clearArchived()
  const remaining = leavesOf(archivedHost.hook.state().layout).map((leaf) => leaf.sessionId)
  assert.deepEqual(remaining, ['s1', null, 's3'], 'the archived conversation leaves its pane, the others stay put')
})

/** Every pane's status dot, in reading order. */
function collectDots(tree) {
  const panes = byClass(tree, 'mv-pane')
  return panes.flatMap((pane) => byClass(pane, 'mv-dot'))
}

test('the attention shortcut always moves the user, even when nothing waits', () => {
  /* Silence is indistinguishable from a broken key. With nothing asking for the user the command
     walks to the next pane instead of spending the keystroke on nothing. It only runs while the
     split is the active panel, so the movement is always on screen. */
  const list = makeSessions(['s1', 's2', 's3'])
  const { stage, hook, shortcuts } = bootHost({ sessions: list })
  const harness = createHarness()

  hook.shape(3)
  hook.bind('p1', 's1')
  hook.bind('p2', 's2')
  hook.bind('p3', 's3')

  const attention = shortcuts.find((entry) => entry.id === 'multiview.pane.attention')
  assert.ok(attention !== undefined, 'the attention command is registered')

  /* Everything idle: nothing wants the user. */
  const idle = new Map([
    ['s1', {}],
    ['s2', {}],
    ['s3', {}],
  ])
  harness.render(stage, props(list, idle))

  const answer = attention.resolve()
  assert.equal(answer.status, 'handled', 'the command owns its keystroke on the split panel')

  const before = hook.state().focused
  answer.run()
  const after = hook.state().focused
  assert.notEqual(after, before, 'the keystroke moves the user somewhere')

  /* And with a pane waiting, it still lands there rather than merely moving on. */
  const waiting = new Map([
    ['s1', { pendingInteraction: {} }],
    ['s2', {}],
    ['s3', {}],
  ])
  harness.render(stage, props(list, waiting))
  attention.resolve().run()
  assert.equal(hook.state().focused, 'p1', 'a pane that needs the user wins over walking onward')
})

test('focus never lands on a pane the user cannot see', () => {
  /* While a pane is maximized only that pane is on screen, so moving focus elsewhere would leave the
     focused pane invisible — and the next keystroke (close, maximize) would act on something the user
     cannot see. Focusing a different pane therefore leaves the maximized view. */
  const list = makeSessions(['s1', 's2'])
  const { stage, hook, shortcuts } = bootHost({ sessions: list })
  const harness = createHarness()

  hook.bind('p1', 's1')
  hook.bind('p2', 's2')
  hook.maximize('p1')
  assert.equal(hook.state().maximized, 'p1', 'the pane is maximized')

  const focusNext = shortcuts.find((entry) => entry.id === 'multiview.pane.focusNext')
  assert.ok(focusNext !== undefined, 'the focus command is registered')
  harness.render(stage, props(list, new Map()))

  focusNext.resolve().run()
  const state = hook.state()
  assert.notEqual(state.focused, state.maximized, 'the focused pane is the visible pane')
  assert.equal(state.maximized, null, 'moving focus leaves the maximized view')
  assert.equal(state.focused, 'p2', 'and lands on the neighbouring pane')
})

test('an archived conversation cannot leave its pane maximized and empty', () => {
  /* Maximizing an empty pane is refused on the way in, but a pane could be maximized first and emptied
     afterwards. The stage would then show a full-screen picker hiding everything else. */
  const list = makeSessions(['s1', 's2'])
  /* The fixture reads the archive list by reference, so it can change between renders. */
  const archive = []
  const { stage, hook } = bootHost({ sessions: list, archived: archive })
  const harness = createHarness()

  hook.bind('p1', 's1')
  hook.bind('p2', 's2')
  hook.maximize('p1')
  assert.equal(hook.state().maximized, 'p1', 'p1 is maximized')

  /* The host reports s1 as archived; the pane empties under the maximized claim. */
  archive.push('s1')
  hook.clearArchived()
  harness.render(stage, props(list, new Map()))

  const state = hook.state()
  const pane = leavesOf(state.layout).find((leaf) => leaf.id === 'p1')
  assert.equal(pane.sessionId, null, 'the archived conversation left its pane')
  assert.equal(state.maximized, null, 'so the maximized claim is dropped too')
})

test('the toolbar tooltip names the running build', () => {
  /* A profile can hold a newer package while the app still renders the bundle it loaded at boot.
     Without the version in the tooltip that looks like a broken plugin, so the tooltip carries it. */
  const list = makeSessions(['s1', 's2'])
  const { stage, hook } = bootHost({ sessions: list })
  const harness = createHarness()
  hook.bind('p1', 's1')
  hook.bind('p2', 's2')
  const tree = harness.render(stage, {
    renderSlot: () => null,
    SessionProvider: ({ children }) => children,
    useSessions: (selector) => selector(list),
    useSessionStatus: (selector) => selector(new Map()),
  })
  const title = byClass(tree, 'mv-bar-title')[0]
  assert.ok(title !== undefined, 'the bar has a title element')
  const tooltip = String(title.props.title ?? '')
  assert.match(tooltip, /\d+\.\d+\.\d+/, 'the tooltip names a version')
  assert.ok(tooltip.includes(hook.version), 'and it is the version of the running bundle')
})

test('every pane retains its Session with the conversation facet, so the host assembles its chat', () => {
  /* DSH 0.3.0-rc.4: uiConversation.retainedConversation only feeds a Session the host is
     "conversation"-retaining (`retainedFacets.conversation > 0`). Without the facet a pane keeps
     its shell (title, phase, composer, statistics) but shows no entries, even though the Session
     is open and its events are loaded. The host's main view, sidebar and subagent chat all pass
     `facets: { conversation: true }`; a pane must do the same. */
  const list = makeSessions(['s1', 's2', 's3'])
  const { stage, hook, retainCalls } = bootHost({ sessions: list })
  const harness = createHarness()
  hook.shape(3)
  hook.bind('p1', 's1')
  hook.bind('p2', 's2')
  hook.bind('p3', 's3')
  const tree = harness.render(stage, props(list))
  assert.equal(byClass(tree, 'mv-pane').length, 3, 'three panes render')
  assert.ok(retainCalls.length >= 3, 'each pane asked the host to retain its Session')
  const retainedIds = [...new Set(retainCalls.map(([id]) => id))].sort()
  assert.deepEqual(retainedIds, ['s1', 's2', 's3'], 'one retention per bound Session, none unbound')
  for (const [id, options] of retainCalls) {
    assert.equal(options.source, 'multiview', `pane ${id} keeps the multiview source`)
    assert.equal(options.facets?.conversation, true, `pane ${id} holds the conversation facet`)
  }
})

test('the orientation chips transpose the stage and later shapes keep the chosen direction', () => {
  const list = makeSessions(['s1', 's2', 's3'])
  const { stage, hook, shortcuts } = bootHost({ sessions: list })
  const harness = createHarness()
  hook.bind('p1', 's1')
  hook.bind('p2', 's2')
  const orientButtons = (tree) =>
    collect(tree, (node) => node.type === 'button' && node.props !== undefined && node.props['data-orient'] !== undefined)

  let tree = harness.render(stage, props(list))
  let buttons = orientButtons(tree)
  assert.equal(buttons.length, 2, 'two orientation chips live beside the shape chips')
  assert.equal(hook.state().layout.dir, 'row', 'the shipped two-pane split starts side by side')
  assert.equal(buttons.find((b) => b.props['data-orient'] === 'row').props['aria-pressed'], 'true')
  assert.equal(buttons.find((b) => b.props['data-orient'] === 'col').props['aria-pressed'], 'false')

  buttons.find((b) => b.props['data-orient'] === 'col').props.onClick()
  const turned = hook.state().layout
  assert.equal(turned.dir, 'col', 'choosing stacked transposes the stage at once')
  assert.equal(turned.ratio, 0.5)
  assert.deepEqual(leavesOf(turned).map((leaf) => [leaf.id, leaf.sessionId]), [['p1', 's1'], ['p2', 's2']], 'panes keep their ids and Sessions: p1 is now on top')
  tree = harness.render(stage, props(list))
  buttons = orientButtons(tree)
  assert.equal(buttons.find((b) => b.props['data-orient'] === 'col').props['aria-pressed'], 'true')
  assert.equal(buttons.find((b) => b.props['data-orient'] === 'row').props['aria-pressed'], 'false')

  /* Same chip again: already in that orientation, so the tree is not rebuilt. */
  buttons.find((b) => b.props['data-orient'] === 'col').props.onClick()
  assert.equal(hook.state().layout, turned, 'choosing the orientation already in effect is a no-op')
  assert.equal(hook.state().seeded, true, 'an explicit orientation choice is remembered')

  /* Shape changes after turning keep the direction. */
  hook.shape(3)
  const three = hook.state().layout
  assert.equal(three.dir, 'col', '3 panes built while turned stack vertically first')
  assert.equal(three.b.dir, 'row', 'primary on top, the two others side by side below')
  assert.deepEqual(leavesOf(three).map((leaf) => leaf.sessionId), ['s1', 's2', null], 'Sessions follow reading order')

  /* Transpose is an involution on a turned 3-pane arrangement. */
  buttons = orientButtons(harness.render(stage, props(list)))
  buttons.find((b) => b.props['data-orient'] === 'row').props.onClick()
  const twin = hook.state().layout
  assert.equal(twin.dir, 'row')
  assert.equal(twin.b.dir, 'col')
  assert.deepEqual(leavesOf(twin).map((leaf) => leaf.id), leavesOf(three).map((leaf) => leaf.id))
  buttons = orientButtons(harness.render(stage, props(list)))
  buttons.find((b) => b.props['data-orient'] === 'col').props.onClick()
  assert.deepEqual(hook.state().layout, three, 'turning back restores the exact previous tree')

  /* One keyboard command toggles the same axis. */
  const orient = shortcuts.find((entry) => entry.id === 'multiview.pane.orient')
  assert.ok(orient !== undefined, 'the orient command is registered')
  const handled = orient.resolve()
  assert.equal(handled.status, 'handled', 'the orient command is live on the split panel')
  handled.run()
  assert.equal(hook.state().layout.dir, 'row', 'the shortcut flips the axis back')
})

test('a fresh tall stage starts stacked; a stored layout is never re-oriented', () => {
  const list = makeSessions(['s1', 's2'])
  const tall = bootHost({ sessions: list, stageWidth: 800, stageHeight: 1400 })
  tall.hook.bind('p1', 's1')
  tall.hook.bind('p2', 's2')
  createHarness().render(tall.stage, props(list))
  assert.equal(tall.hook.state().layout.dir, 'col', 'first open on a stage taller than wide picks top/bottom')
  assert.deepEqual(leavesOf(tall.hook.state().layout).map((leaf) => [leaf.id, leaf.sessionId]), [['p1', 's1'], ['p2', 's2']], 'the opening Session stays in p1 on top')

  /* An explicit choice outranks the tall-stage guess even before any reload. */
  tall.hook.orient('row')
  assert.equal(tall.hook.state().layout.dir, 'row', 'the user can turn the tall stage back to side by side')
  createHarness().render(tall.stage, props(list))
  assert.equal(tall.hook.state().layout.dir, 'row', 'reopening the panel does not flip the explicitly chosen orientation back')

  const wide = bootHost({ sessions: list })
  wide.hook.bind('p1', 's1')
  wide.hook.bind('p2', 's2')
  createHarness().render(wide.stage, props(list))
  assert.equal(wide.hook.state().layout.dir, 'row', 'a landscape stage keeps the shipped left/right default')

  const savedRow = {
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
  const stored = bootHost({ sessions: list, seed: savedRow, stageWidth: 800, stageHeight: 1400 })
  createHarness().render(stored.stage, props(list))
  assert.equal(stored.hook.state().layout.dir, 'row', 'a stored side-by-side layout is not flipped on a tall stage')
})
