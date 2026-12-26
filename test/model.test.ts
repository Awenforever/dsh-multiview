/**
 * Layout algebra tests: presets, invariants, edits, repair, navigation.
 * Run with `node --test test/model.test.ts`.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  mvClampRatio,
  mvLeafCount,
  mvLeaves,
  mvLeafById,
  mvNeighbour,
  mvPreset,
  mvTranspose,
  mvLayoutAxis,
  mvStageNarrow,
  mvReconcileTree,
  mvRemoveLeaf,
  mvResize,
  mvSanitize,
  mvArrangementKey,
  mvDedupeViews,
  mvAttentionPanes,
  mvKeyCap,
  mvShortcutHint,
  mvTrimViews,
  mvMergeSearchRows,
  mvNextAttentionPane,
  mvNeedsAttention,
  mvSessionSet,
  mvSessionState,
  mvShapeTo,
  mvSwapSessions,
  mvWithSession,
  mvWorkspaceLabel,
  mvDisplayTitle,
  mvFirstText,
  mvClip,
}from '../src/client/model.ts'

/** Every leaf in reading order, as `[paneId, sessionId]` tuples. */
function bindings(node) {
  return mvLeaves(node).map((leaf) => [leaf.id, leaf.sessionId])
}

test('presets carry the requested pane count and unique identities', () => {
  for (const count of [2, 3, 4]) {
    const tree = mvPreset(count)
    const leaves = mvLeaves(tree)
    assert.equal(leaves.length, count)
    assert.equal(new Set(leaves.map((leaf) => leaf.id)).size, count)
    assert.ok(leaves.every((leaf) => leaf.sessionId === null))
  }
})

test('two-pane preset splits left and right evenly', () => {
  const tree = mvPreset(2)
  assert.equal(tree.kind, 'split')
  assert.equal(tree.dir, 'row')
  assert.equal(tree.ratio, 0.5)
  assert.deepEqual(bindings(tree), [['p1', null], ['p2', null]])
})

test('three-pane preset is one primary column plus two stacked panes', () => {
  const tree = mvPreset(3)
  assert.equal(tree.dir, 'row')
  assert.equal(tree.b.dir, 'col')
  assert.deepEqual(bindings(tree), [['p1', null], ['p2', null], ['p3', null]])
})

test('four-pane preset is a balanced 2x2', () => {
  const tree = mvPreset(4)
  assert.equal(tree.a.dir, 'col')
  assert.equal(tree.b.dir, 'col')
  assert.deepEqual(bindings(tree), [['p1', null], ['p2', null], ['p3', null], ['p4', null]])
})

test('transpose is an involution that flips every split direction and nothing else', () => {
  for (const count of [2, 3, 4]) {
    let tree = mvPreset(count)
    for (const leaf of mvLeaves(tree)) tree = mvWithSession(tree, leaf.id, 'session-' + leaf.id)
    tree = mvResize(tree, 's1', 0.6)
    const flipped = mvTranspose(tree)
    assert.notEqual(flipped, tree)
    assert.deepEqual(mvLeaves(flipped).map((leaf) => [leaf.id, leaf.sessionId]), mvLeaves(tree).map((leaf) => [leaf.id, leaf.sessionId]), `pane ids, order and Sessions survive for ${count}`)
    const dirs = (node) => (node.kind === 'leaf' ? [] : [node.dir, ...dirs(node.a), ...dirs(node.b)])
    assert.deepEqual(dirs(flipped), dirs(tree).map((dir) => (dir === 'row' ? 'col' : 'row')), `every split direction flips for ${count}`)
    assert.equal(flipped.ratio, tree.ratio, 'root ratio is kept')
    assert.deepEqual(mvTranspose(flipped), tree, 'transposing twice returns the original tree')
  }
})

test('the stacked presets are the exact transposed twins of the side-by-side ones', () => {
  const two = mvPreset(2, 'col')
  assert.equal(two.dir, 'col')
  assert.equal(two.ratio, 0.5)
  assert.equal(two.kind, 'split')
  assert.deepEqual(bindings(two), [['p1', null], ['p2', null]], 'top p1, bottom p2')

  const three = mvPreset(3, 'col')
  assert.equal(three.dir, 'col')
  assert.equal(three.ratio, 0.55)
  assert.equal(three.a.kind, 'leaf')
  assert.equal(three.b.dir, 'row', 'primary on top, the other two side by side below')
  assert.deepEqual(bindings(three), [['p1', null], ['p2', null], ['p3', null]])
  assert.deepEqual(three, mvTranspose(mvPreset(3)))

  const four = mvPreset(4, 'col')
  assert.equal(four.dir, 'col')
  assert.equal(four.a.dir, 'row')
  assert.equal(four.b.dir, 'row')
  assert.deepEqual(bindings(four), [['p1', null], ['p2', null], ['p3', null], ['p4', null]])
  assert.deepEqual(four, mvTranspose(mvPreset(4)))
  assert.deepEqual(mvPreset(4), mvPreset(4, 'row'), 'explicit row is the shipped default')
})

test('layout axis is the root direction, and shape changes follow it', () => {
  assert.equal(mvLayoutAxis(mvPreset(2)), 'row')
  assert.equal(mvLayoutAxis(mvPreset(2, 'col')), 'col')
  assert.equal(mvLayoutAxis(null), 'row', 'unusable input falls back to the shipped default')

  let turned = mvWithSession(mvPreset(2, 'col'), 'p1', 'a')
  turned = mvWithSession(turned, 'p2', 'b')
  const three = mvShapeTo(turned, 3)
  assert.equal(three.dir, 'col', 'growing keeps the turned orientation')
  assert.equal(three.b.dir, 'row')
  assert.deepEqual(bindings(three), [['p1', 'a'], ['p2', 'b'], ['p3', null]], 'Sessions follow reading order')
  const four = mvShapeTo(three, 4)
  assert.equal(four.dir, 'col')
  assert.equal(four.a.dir, 'row')
  const back = mvShapeTo(four, 2)
  assert.equal(back.dir, 'col')
  assert.deepEqual(bindings(back), [['p1', 'a'], ['p2', 'b']], 'shrinking keeps the orientation and the watched Sessions')
  const explicit = mvShapeTo(three, 2, undefined, 'row')
  assert.equal(explicit.dir, 'row', 'an explicit axis overrides the remembered one')
})

test('narrow threshold is direction-aware', () => {
  assert.equal(mvStageNarrow(1400, 900, 'row'), false)
  assert.equal(mvStageNarrow(700, 900, 'row'), true, 'side-by-side panes collapse below 900px of width')
  assert.equal(mvStageNarrow(700, 900, 'col'), false, 'stacked panes use the full width: a 700px stage still shows both')
  assert.equal(mvStageNarrow(519, 900, 'col'), false, 'a 519px stage already shows a stacked split')
  assert.equal(mvStageNarrow(480, 900, 'col'), false, 'a 480px window shows a stacked split')
  assert.equal(mvStageNarrow(388, 789, 'col'), false, 'a phone web page (388 CSS px) shows both stacked panes')
  assert.equal(mvStageNarrow(360, 780, 'col'), false, 'a 360px phone shows both stacked panes')
  assert.equal(mvStageNarrow(320, 789, 'col'), false, 'the stacked width floor is 320px')
  assert.equal(mvStageNarrow(319, 900, 'col'), true, 'below 320px even stacked panes fold to one')
  assert.equal(mvStageNarrow(388, 789, 'row'), true, 'a phone never shows side-by-side panes')
  assert.equal(mvStageNarrow(1400, 519, 'col'), true, 'short stages stay narrow in either orientation')
  assert.equal(mvStageNarrow(1400, 520, 'col'), false)
  assert.equal(mvStageNarrow(1400, 519, 'row'), true)
  assert.equal(mvStageNarrow(388, 519, 'col'), true, 'a phone with too little height folds back to the focused pane')
})

test('switching shape carries bound sessions in reading order', () => {
  let tree = mvWithSession(mvPreset(2), 'p1', 'a')
  tree = mvWithSession(tree, 'p2', 'b')
  const three = mvShapeTo(tree, 3)
  assert.deepEqual(bindings(three), [['p1', 'a'], ['p2', 'b'], ['p3', null]])
  const back = mvShapeTo(three, 2)
  assert.deepEqual(bindings(back), [['p1', 'a'], ['p2', 'b']])
})

test('a session lives in exactly one pane', () => {
  let tree = mvPreset(2)
  tree = mvWithSession(tree, 'p1', 'a')
  tree = mvWithSession(tree, 'p2', 'a')
  assert.deepEqual(bindings(tree), [['p1', null], ['p2', 'a']])
})

test('swapping exchanges only the two panes', () => {
  let tree = mvPreset(4)
  tree = mvWithSession(tree, 'p1', 'a')
  tree = mvWithSession(tree, 'p2', 'b')
  tree = mvWithSession(tree, 'p3', 'c')
  const swapped = mvSwapSessions(tree, 'p1', 'p3')
  assert.deepEqual(bindings(swapped), [['p1', 'c'], ['p2', 'b'], ['p3', 'a'], ['p4', null]])
  assert.equal(mvSwapSessions(tree, 'p1', 'p9'), tree)
  assert.equal(mvSwapSessions(tree, 'p1', 'p1'), tree)
})

test('resize clamps to the contract range', () => {
  assert.equal(mvClampRatio(0), 0.22)
  assert.equal(mvClampRatio(1), 0.78)
  assert.equal(mvClampRatio(Number.NaN), 0.5)
  const tree = mvPreset(3)
  assert.equal(mvResize(tree, tree.id, 0.9).ratio, 0.78)
  assert.equal(mvResize(tree, 'missing', 0.9), tree)
})

test('removing a pane promotes its sibling', () => {
  let tree = mvPreset(4)
  tree = mvWithSession(tree, 'p1', 'a')
  const three = mvRemoveLeaf(tree, 'p3')
  assert.equal(mvLeafCount(three), 3)
  assert.deepEqual(mvLeaves(three).map((leaf) => leaf.id), ['p1', 'p2', 'p4'])
  const two = mvRemoveLeaf(three, 'p4')
  assert.equal(mvLeafCount(two), 2)
  /* At the minimum the algebra refuses instead of returning a one-pane tree: the floor is a product
     invariant, so it lives here rather than only in the caller. */
  assert.deepEqual(mvRemoveLeaf(two, 'p1'), two)
  assert.deepEqual(mvRemoveLeaf(two, 'p2'), two)
  assert.equal(mvLeafCount(mvRemoveLeaf(two, 'p1')), 2)
})

test('sanitize accepts a good tree and repairs ratios', () => {
  const recovered = mvSanitize({ kind: 'split', id: 's1', dir: 'row', ratio: 9, a: { kind: 'leaf', id: 'p1', sessionId: 'a' }, b: { kind: 'leaf', id: 'p2', sessionId: null } })
  assert.notEqual(recovered, null)
  assert.equal(recovered.ratio, 0.78)
  assert.deepEqual(bindings(recovered), [['p1', 'a'], ['p2', null]])
})

test('sanitize rejects junk and truncates oversized trees', () => {
  assert.equal(mvSanitize(null), null)
  assert.equal(mvSanitize({ kind: 'leaf' }), null)
  assert.equal(mvSanitize({ kind: 'split', dir: 'row', ratio: 0.5, a: { kind: 'leaf', id: 'p1', sessionId: null }, b: { kind: 'nope' } }), null)
  const wide = {
    kind: 'split',
    id: 's1',
    dir: 'row',
    ratio: 0.5,
    a: { kind: 'split', id: 's2', dir: 'row', ratio: 0.5, a: { kind: 'leaf', id: 'a1', sessionId: 'a' }, b: { kind: 'leaf', id: 'a2', sessionId: 'b' } },
    b: { kind: 'split', id: 's3', dir: 'row', ratio: 0.5, a: { kind: 'split', id: 's4', dir: 'row', ratio: 0.5, a: { kind: 'leaf', id: 'b1', sessionId: 'c' }, b: { kind: 'leaf', id: 'b2', sessionId: 'd' } }, b: { kind: 'leaf', id: 'b3', sessionId: 'e' } },
  }
  const repaired = mvSanitize(wide)
  assert.ok(mvLeafCount(repaired) <= 4)
})

test('sanitize gives duplicated pane identities fresh ones', () => {
  const tree = mvSanitize({
    kind: 'split',
    id: 's1',
    dir: 'row',
    ratio: 0.5,
    a: { kind: 'leaf', id: 'p1', sessionId: 'a' },
    b: { kind: 'leaf', id: 'p1', sessionId: 'b' },
  })
  const ids = mvLeaves(tree).map((leaf) => leaf.id)
  assert.equal(new Set(ids).size, 2)
})

test('reconcile clears vanished sessions but keeps positions', () => {
  let tree = mvPreset(2)
  tree = mvWithSession(tree, 'p1', 'a')
  tree = mvWithSession(tree, 'p2', 'b')
  const kept = mvReconcileTree(tree, (id) => (id === 'a' ? id : null))
  assert.deepEqual(bindings(kept), [['p1', 'a'], ['p2', null]])
})

test('neighbour cycles in reading order', () => {
  const tree = mvPreset(4)
  assert.equal(mvNeighbour(tree, 'p1', 1), 'p2')
  assert.equal(mvNeighbour(tree, 'p4', 1), 'p1')
  assert.equal(mvNeighbour(tree, 'p1', -1), 'p4')
  assert.equal(mvNeighbour(mvPreset(2), 'p1', 1), 'p2')
  assert.equal(mvNeighbour({ kind: 'leaf', id: 'p1', sessionId: null }, 'p1', 1), 'p1')
})

test('leaf lookup and binding helpers agree', () => {
  const tree = mvWithSession(mvPreset(3), 'p2', 'x')
  assert.equal(mvLeafById(tree, 'p2').sessionId, 'x')
  assert.equal(mvLeafById(tree, 'missing'), undefined)
})

test('a session set ignores arrangement, which is what stops duplicate saved splits', () => {
  const two = mvWithSession(mvWithSession(mvPreset(2), 'p1', 'a'), 'p2', 'b')
  const swapped = mvSwapSessions(two, 'p1', 'p2')
  /* Different arrangement, same working set. */
  assert.notEqual(mvLeaves(two).map((leaf) => leaf.sessionId).join(','), mvLeaves(swapped).map((leaf) => leaf.sessionId).join(','))
  assert.equal(mvSessionSet(two), mvSessionSet(swapped))
  assert.equal(mvSessionSet(two), 'a,b')
  /* A third pane is a different set, so it earns its own entry. */
  const three = mvWithSession(mvShapeTo(two, 3), 'p3', 'c')
  assert.equal(mvSessionSet(three), 'a,b,c')
  assert.notEqual(mvSessionSet(three), mvSessionSet(two))
  /* Empty panes never contribute. */
  assert.equal(mvSessionSet(mvPreset(4)), '')
})

test('an arrangement key separates a swap from a shape change', () => {
  const two = mvWithSession(mvWithSession(mvPreset(2), 'p1', 'a'), 'p2', 'b')
  const swapped = mvSwapSessions(two, 'p1', 'p2')
  /* Same Sessions, same pane count: one arrangement, two orders. */
  assert.equal(mvArrangementKey(two), mvArrangementKey(swapped))
  assert.equal(mvArrangementKey(two), 'a,b@2')
  /* Same Sessions, more panes: a different arrangement. */
  const three = mvShapeTo(two, 3)
  assert.equal(mvArrangementKey(three), 'a,b@3')
  assert.notEqual(mvArrangementKey(three), mvArrangementKey(two))
})

test('attention excludes running, which is the agreed product rule', () => {
  const tree = mvWithSession(mvWithSession(mvPreset(3), 'p1', 'a'), 'p2', 'b')
  tree.kind === 'split' ? null : null
  const withThird = mvWithSession(tree, 'p3', 'c')
  const states = { a: 'running', b: 'waiting', c: 'idle' }
  const statusOf = (id) => states[id] ?? 'idle'

  /* Only the pane blocked on a question counts; the one producing output does not. */
  assert.deepEqual(mvAttentionPanes(withThird, statusOf), ['p2'])

  /* A split where everything is merely running asks for nothing at all. */
  const allRunning = (id) => (id === '' ? 'idle' : 'running')
  assert.deepEqual(mvAttentionPanes(withThird, allRunning), [])
  assert.equal(mvNextAttentionPane(withThird, 'p1', allRunning), null)

  /* Unread counts, and the cycle wraps back to the first candidate. */
  const unreadStates = { a: 'unread', b: 'waiting', c: 'idle' }
  const statusOf2 = (id) => unreadStates[id] ?? 'idle'
  assert.deepEqual(mvAttentionPanes(withThird, statusOf2), ['p1', 'p2'])
  assert.equal(mvNextAttentionPane(withThird, 'p1', statusOf2), 'p2')
  assert.equal(mvNextAttentionPane(withThird, 'p3', statusOf2), 'p1')
  assert.equal(mvNextAttentionPane(withThird, 'p2', statusOf2), 'p1')
})

test('loading an old profile collapses the duplicate arrangements older builds created', () => {
  const two = mvWithSession(mvWithSession(mvPreset(2), 'p1', 'a'), 'p2', 'b')
  const swapped = mvSwapSessions(two, 'p1', 'p2')
  const three = mvWithSession(mvShapeTo(two, 3), 'p3', 'c')
  const empty = mvPreset(2)

  const views = [
    { id: 'old-swapped', layout: swapped, savedAt: 10 },
    { id: 'new-ordered', layout: two, savedAt: 20 },
    { id: 'three', layout: three, savedAt: 15 },
    { id: 'single', layout: mvWithSession(mvPreset(2), 'p1', 'a'), savedAt: 30 },
    { id: 'empty', layout: empty, savedAt: 40 },
  ]

  const deduped = mvDedupeViews(views)
  const ids = deduped.map((view) => view.id)

  /* The same Sessions in the same shape collapse to one entry: the newer one wins. */
  assert.deepEqual(ids, ['new-ordered', 'three'])
  assert.equal(deduped.length, 2)

  /* A different pane count survives as its own arrangement. */
  assert.ok(ids.includes('three'))

  /* Splits that cannot be restored (one Session, or none) are dropped. */
  assert.ok(!ids.includes('single'))
  assert.ok(!ids.includes('empty'))
})

test('a hand-written name outranks a newer unnamed entry when collapsing', () => {
  const two = mvWithSession(mvWithSession(mvPreset(2), 'p1', 'a'), 'p2', 'b')
  const swapped = mvSwapSessions(two, 'p1', 'p2')

  const kept = mvDedupeViews([
    { id: 'named', layout: two, savedAt: 10, customName: '盯盘 A 组' },
    { id: 'newer-unnamed', layout: swapped, savedAt: 99 },
  ])

  assert.equal(kept.length, 1)
  assert.equal(kept[0].id, 'named', 'losing the typed name would be worse than losing the timestamp')
})

test('status classification has one source of truth, and attention has one rule', () => {
  /* Precedence: a Session blocked on a question is also running, so waiting must win. */
  assert.equal(mvSessionState({ pendingInteraction: {}, running: true }), 'waiting')
  assert.equal(mvSessionState({ running: true }), 'running')
  assert.equal(mvSessionState({ running: true, completionUnread: true }), 'running')
  assert.equal(mvSessionState({ completionUnread: true }), 'unread')
  assert.equal(mvSessionState({}), 'idle')
  assert.equal(mvSessionState(undefined), 'idle')
  assert.equal(mvSessionState(null), 'idle')

  /* Attention is derived from the same states, so new surfaces cannot invent their own rule. */
  assert.equal(mvNeedsAttention('waiting'), true)
  assert.equal(mvNeedsAttention('unread'), true)
  assert.equal(mvNeedsAttention('running'), false)
  assert.equal(mvNeedsAttention('idle'), false)
  assert.equal(mvNeedsAttention(''), false)
})

test('shrinking keeps the conversation you are watching, growing leaves every seat alone', () => {
  /* Four bound panes, focused on the last one. */
  let tree = mvWithSession(mvWithSession(mvPreset(4), 'p1', 'a'), 'p2', 'b')
  tree = mvWithSession(tree, 'p3', 'c')
  tree = mvWithSession(tree, 'p4', 'd')
  assert.deepEqual(mvLeaves(tree).map((leaf) => leaf.sessionId), ['a', 'b', 'c', 'd'])

  /* Dropping to two panes keeps the watched Session, in the first seat. */
  const shrunk = mvShapeTo(tree, 2, 'p4')
  assert.deepEqual(mvLeaves(shrunk).map((leaf) => leaf.sessionId), ['d', 'a'])

  /* When the watched pane is already inside the surviving range, order is untouched. */
  const shrunkEarly = mvShapeTo(tree, 2, 'p1')
  assert.deepEqual(mvLeaves(shrunkEarly).map((leaf) => leaf.sessionId), ['a', 'b'])

  /* Focusing the second pane must not reshuffle anything: both panes survive, so the reading
     order the user arranged stays exactly as it was. */
  const shrunkSecond = mvShapeTo(tree, 2, 'p2')
  assert.deepEqual(mvLeaves(shrunkSecond).map((leaf) => leaf.sessionId), ['a', 'b'])

  const shrunkThird = mvShapeTo(tree, 3, 'p3')
  assert.deepEqual(mvLeaves(shrunkThird).map((leaf) => leaf.sessionId), ['a', 'b', 'c'])

  /* Shrinking to three keeps the watched Session too. */
  const shrunkThree = mvShapeTo(tree, 3, 'p4')
  assert.deepEqual(mvLeaves(shrunkThree).map((leaf) => leaf.sessionId), ['d', 'a', 'b'])

  /* Growing never moves a Session out of its seat. */
  const two = mvWithSession(mvWithSession(mvPreset(2), 'p1', 'a'), 'p2', 'b')
  const grown = mvShapeTo(two, 4, 'p2')
  assert.deepEqual(mvLeaves(grown).map((leaf) => leaf.sessionId), ['a', 'b', null, null])

  /* Without a focus hint the old positional rule still applies, so callers stay simple. */
  assert.deepEqual(mvLeaves(mvShapeTo(tree, 2)).map((leaf) => leaf.sessionId), ['a', 'b'])
})

test('key caps render the way the default binding reads', () => {
  assert.equal(mvKeyCap('KeyJ'), 'J', 'letter keys drop the Key prefix')
  assert.equal(mvKeyCap('BracketLeft'), '[', 'brackets have their own cap')
  assert.equal(mvKeyCap('BracketRight'), ']', 'brackets have their own cap')
  assert.equal(mvKeyCap('Digit3'), '3', 'digits drop the Digit prefix')
  assert.equal(mvKeyCap('F7'), 'F7', 'an unmapped code passes through unchanged')
  assert.equal(mvShortcutHint('KeyM'), 'Mod+Alt+M', 'the default binding is primary+alt')
})

test('the saved-split library evicts an auto-named entry before a hand-named one', () => {
  const entry = (id, customName) => ({ id, customName })

  /* Under the cap nothing is touched, and the newcomer is kept. */
  const small = mvTrimViews([entry('new'), entry('a'), entry('b')], 12)
  assert.equal(small.views.length, 3, 'a short library keeps everything')
  assert.equal(small.keptNewcomer, true, 'the newcomer is kept')

  /* At the cap the oldest unnamed entry goes, however old the named ones are. */
  const named12 = Array.from({ length: 12 }, (_, index) => entry('v' + index, 'named ' + index))
  const mix = mvTrimViews([entry('new'), ...named12.slice(0, 11), entry('oldest-unnamed')], 12)
  assert.equal(mix.views.length, 12, 'the cap holds')
  assert.equal(mix.keptNewcomer, true, 'the newcomer is kept')
  assert.ok(!mix.views.some((view) => view.id === 'oldest-unnamed'), 'the unnamed entry is the one dropped')
  assert.equal(mix.views[0].id, 'new', 'the newcomer leads the list')

  /* A hand-written name outranks an auto-named entry even when the named one is oldest. */
  const namedOldest = mvTrimViews([entry('new'), entry('old-but-named', '盯盘'), ...Array.from({ length: 11 }, (_, index) => entry('auto' + index))], 12)
  assert.ok(namedOldest.views.some((view) => view.id === 'old-but-named'), 'a named entry survives')
  assert.equal(namedOldest.views.length, 12, 'the cap still holds')

  /* Every entry named: nothing is dropped, and the newcomer is reported as not kept. */
  const allNamed = mvTrimViews([entry('new'), ...named12], 12)
  assert.equal(allNamed.keptNewcomer, false, 'the caller learns the newcomer did not fit')
  assert.ok(!allNamed.views.some((view) => view.id === 'new'), 'no named entry is sacrificed')
  assert.equal(allNamed.views.length, 12, 'the library keeps its size')
})

test('content hits fill in behind title matches without duplicating them', () => {
  const titles = new Map([['s1', 'Alpha'], ['s2', 'Beta'], ['s3', 'Gamma']])
  const titleOf = (id) => titles.get(id) ?? null
  const rows = [{ id: 's1', title: 'Alpha', depth: 0, owner: null, onStage: false }]

  const merged = mvMergeSearchRows(rows, [
    { sessionId: 's1', snippet: 'we discussed WAL' },
    { sessionId: 's3', snippet: 'checkpoint tuning' },
    { sessionId: 'gone', snippet: 'no longer listed' },
  ], titleOf, 240)

  assert.deepEqual(merged.map((row) => row.id), ['s1', 's3'], 'title matches stay first, hits follow')
  assert.equal(merged[0].snippet, 'we discussed WAL', 'an existing row gains its snippet')
  assert.equal(merged[0].title, 'Alpha', 'the title stays authoritative')
  assert.equal(merged[1].fromContent, true, 'a hit-only row is marked as such')
  assert.ok(!merged.some((row) => row.id === 'gone'), 'a hit for an unavailable session is dropped')

  /* The cap still applies after merging. */
  const many = mvMergeSearchRows([], Array.from({ length: 5 }, (_, index) => ({ sessionId: 'h' + index, snippet: 'x' })), (id) => id, 3)
  assert.equal(many.length, 3, 'the merged list respects the cap')
})

test('the host status shape is classified as documented', () => {
  /* Shapes taken from the host's `publishStatus`:
     running: boolean | undefined, pendingInteraction: object | undefined, completionUnread: boolean. */
  assert.equal(mvSessionState({ running: true, pendingInteraction: undefined, completionUnread: false }), 'running')
  assert.equal(mvSessionState({ running: undefined, pendingInteraction: { id: 'x' }, completionUnread: false }), 'waiting')
  assert.equal(mvSessionState({ running: true, pendingInteraction: { id: 'x' }, completionUnread: false }), 'waiting', 'asking outranks running')
  assert.equal(mvSessionState({ running: false, pendingInteraction: undefined, completionUnread: true }), 'unread')
  assert.equal(mvSessionState({ running: undefined, pendingInteraction: undefined, completionUnread: false }), 'idle')
  assert.equal(mvSessionState({}), 'idle', 'an empty entry is idle')
  /* A null pending interaction is not a pending interaction. */
  assert.equal(mvSessionState({ running: true, pendingInteraction: null, completionUnread: false }), 'running')
  assert.equal(mvSessionState(undefined), 'idle')
  assert.equal(mvSessionState(null), 'idle')
})

test('a blank workspace title does not swallow the label', () => {
  /* The bug: `title ?? pathBasename ?? workspaceId` returned '' because an empty string is not
     nullish, and the picker then hid every group header. */
  assert.equal(mvWorkspaceLabel({ title: '前端', workspaceId: 'w1' }), '前端')
  assert.equal(mvWorkspaceLabel({ title: '', workspaceId: 'w1' }), 'w1', 'a blank title falls through')
  assert.equal(mvWorkspaceLabel({ title: '   ', workspaceId: 'w1' }), 'w1', 'whitespace is blank too')
  assert.equal(mvWorkspaceLabel({ workspaceId: 'w1' }), 'w1', 'a missing title falls through')
})

test('a path falls back to its basename, then to the id', () => {
  assert.equal(mvWorkspaceLabel({ path: 'C:\\work\\dsh-multiview', workspaceId: 'w1' }), 'dsh-multiview')
  assert.equal(mvWorkspaceLabel({ path: '/home/king/projects/api/', workspaceId: 'w1' }), 'api', 'a trailing slash is tolerated')
  assert.equal(mvWorkspaceLabel({ path: '', workspaceId: 'w1' }), 'w1', 'an empty path falls through')
  assert.equal(mvWorkspaceLabel({ path: 'C:\\', workspaceId: 'w1' }), 'C:', 'a drive root keeps its drive as the label')
})

test('a workspace with nothing usable yields an empty label rather than junk', () => {
  assert.equal(mvWorkspaceLabel({}), '')
  assert.equal(mvWorkspaceLabel(null), '')
  assert.equal(mvWorkspaceLabel({ title: null, path: null, workspaceId: null }), '')
  /* The label must never be the literal "undefined" or "null". */
  assert.equal(mvWorkspaceLabel({ title: undefined, path: undefined }), '')
})

test('a pane title is never blank', () => {
  /* The host trims Session titles, so an untitled Session carries ''. `??` let that through and the
     pane header rendered empty; the host's sidebar shows a localized "untitled" label instead. */
  assert.equal(mvDisplayTitle('重命名会话', '未命名'), '重命名会话')
  assert.equal(mvDisplayTitle('', '未命名'), '未命名', 'an empty title falls back')
  assert.equal(mvDisplayTitle('   ', '未命名'), '未命名', 'a whitespace title falls back')
  assert.equal(mvDisplayTitle(undefined, '未命名'), '未命名')
  assert.equal(mvDisplayTitle(null, '未命名'), '未命名')
  assert.equal(mvDisplayTitle('  重命名  ', '未命名'), '重命名', 'a real title is trimmed')
})

test('a title distinguishes an unknown session from an untitled one', () => {
  /* A deleted Session is not "untitled": the pane should say nothing is there. */
  assert.equal(mvDisplayTitle(undefined, '未命名', '选择一个会话'), '选择一个会话')
  assert.equal(mvDisplayTitle('', '未命名', '选择一个会话'), '未命名', 'known but untitled keeps the untitled label')
  assert.equal(mvDisplayTitle('话题', '未命名', '选择一个会话'), '话题')
})

test('a non-string title is rendered rather than dropped', () => {
  assert.equal(mvDisplayTitle(42, '未命名'), '42')
  assert.equal(mvDisplayTitle(0, '未命名'), '0', 'zero is a title, not an absence')
  assert.equal(mvDisplayTitle(false, '未命名'), 'false', 'false is a value, not an absence')
})

test('the first usable text wins, not the first non-null one', () => {
  /* A failed market operation reported an empty message, so the dialog showed a blank error. */
  assert.equal(mvFirstText(['磁盘已满', 'market-failed'], '失败'), '磁盘已满')
  assert.equal(mvFirstText(['', 'market-failed'], '失败'), 'market-failed', 'an empty message is skipped')
  assert.equal(mvFirstText(['   ', 'market-failed'], '失败'), 'market-failed', 'whitespace is skipped')
  assert.equal(mvFirstText([undefined, null, 'market-failed'], '失败'), 'market-failed')
  assert.equal(mvFirstText([], '失败'), '失败')
  assert.equal(mvFirstText([undefined, null, ''], '失败'), '失败')
})

test('numbers and booleans are values, not absences', () => {
  assert.equal(mvFirstText([0, 'later'], '失败'), '0', 'zero is a value')
  assert.equal(mvFirstText([false, 'later'], '失败'), 'false', 'false is a value')
  assert.equal(mvFirstText([42], '失败'), '42')
})

test('a real message is trimmed', () => {
  assert.equal(mvFirstText(['  磁盘已满  '], '失败'), '磁盘已满')
})

test('clipping never splits a character in half', () => {
  /* `slice(0, 14)` counts UTF-16 code units. An emoji is two of them, so a cut that lands inside the
     pair renders half a character. */
  const emoji = String.fromCodePoint(0x1f389)
  const title = 'abcdefghijklm' + emoji + 'tail'
  const clipped = mvClip(title, 14, '…')
  assert.equal(clipped, 'abcdefghijklm' + emoji + '…', 'the emoji stays whole')
  assert.equal([...clipped].length, 15, 'fourteen characters plus the ellipsis')
  assert.ok(!clipped.includes(String.fromCharCode(0xfffd)), 'no replacement glyph is produced')
})

test('a short title is returned untouched', () => {
  assert.equal(mvClip('短标题', 14, '…'), '短标题')
  assert.equal(mvClip('abcdefghijklmn', 14, '…'), 'abcdefghijklmn', 'exactly at the limit keeps every character')
  assert.equal(mvClip('abcdefghijklmno', 14, '…'), 'abcdefghijklmn…')
})

test('clipping tolerates junk input', () => {
  assert.equal(mvClip(undefined, 5, '…'), '')
  assert.equal(mvClip(null, 5, '…'), '')
  assert.equal(mvClip(123456, 3, '…'), '123…')
  assert.equal(mvClip('abc', 0, '…'), '…', 'a zero limit keeps nothing but the marker')
  assert.equal(mvClip('abc', -4, ''), '', 'a negative limit keeps nothing at all')
})

test('the split-name cap counts characters, not code units', () => {
  const emoji = String.fromCodePoint(0x1f9e9)
  const name = emoji.repeat(40)
  const capped = mvClip(name, 60, '')
  assert.equal([...capped].length, 40, 'forty emoji are under the cap and stay whole')
  assert.equal(capped, name)
  const long = emoji.repeat(70)
  assert.equal([...mvClip(long, 60, '')].length, 60)
  assert.ok(!mvClip(long, 60, '').includes(String.fromCharCode(0xfffd)))
})
