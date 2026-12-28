# dsh-multiview — split view for DeepSeek Harness

2-4 real Chats you rearrange entirely from the keyboard, save as named layouts, and jump through by which pane needs you.

> Two to four **real** conversations side by side in one window. Every pane is the shipped Chat: composer, streaming, tool cards, approval cards, `ask_user_question`, attachments, slash commands, stop/queue.
>
> The goal is not "a working split view" — it is to read as a feature the app ships with: no title-bar takeover, no layout hijacking, no monkey-patching of private extension points.

[中文](README.zh.md) | English

![Four conversations side by side](docs/images/four-panes.png)

## Install

Install from npm with `dsh plugin add dsh-multiview`, or search for it under **Plugins → Add** in DSH Desktop (a maintainer can also run `plugin_manager install_bundle`), then **quit and reopen** DeepSeek Harness so the client bundle loads again.

A "Split" icon appears in the left panel list; click it to turn the central column into the stage, click again to return to the native conversation.

- Requires DSH `>=0.2.1-rc.5 <0.2.2-0 || >=0.2.2-rc.1 <0.2.3-0 || >=0.2.3-rc.1 <0.3.0-0 || >=0.3.0-rc.1 <0.4.0-0 || >=0.4.0-rc.1 <0.5.0-0` (`engines.dsh`). Each prerelease line is listed explicitly, because node-semver does not let a prerelease match a range that never names its version.
- Uninstall: disable/remove on the Plugins page, restart. Two `localStorage` keys stay behind:
  `dsh.multiview.v1` (the saved layout and splits) and `dsh.multiview.update.v1` (the last
  update-check result, so the button does not re-check on every reload). The stage's "Reset"
  clears the layout key; remove them both if you want a clean slate.

## Using it

| Action | How |
|---|---|
| Open / close | The "Split" icon in the sidebar panel list |
| 2 / 3 / 4 panes | The `2` `3` `4` chips in the stage bar |
| Switch orientation (side by side ⇄ stacked) | The two orientation chips right of `2` `3` `4`: **side by side** / **stacked**. One click transposes the stage at once: 2 panes become equal top/bottom, 3 panes become one large pane on top + two side by side below, 4 panes are the transposed 2×2; Sessions, reading order and dragged ratios are kept. Later `2`/`3`/`4` clicks build from the current direction, and clicking back restores the exact previous tree (transpose twice = identity) |
| Resize | Drag the divider between panes |
| Swap two panes | Drag a pane **title** onto another pane, or `Mod+Alt+S` to swap with the next one |
| Maximize / restore | The ⤢ button in the pane header; the stage bar shows "Restore" |
| Bind an empty pane | Search and pick a session right inside the pane — by **title**, or by what was **said** in it: from two characters the pane asks the Host's message index and lists matching conversations with a snippet |
| Put any session into the split | Hover a **session row** in the sidebar → the split button; or the row's `…` menu → "Open in split view". Nothing leaves the split: an empty pane is filled, a new pane is added under the four-pane cap, and only a full split replaces the focused pane |
| Notice from anywhere | The sidebar Split icon carries a dot when any pane is waiting for an answer or finished unread, so you do not have to be looking at the split to know something wants you |
| Jump to what needs you | The pane header's status dot is a button (a pane that is waiting for an answer or finished unread); `Mod+Alt+J` cycles to the next such pane, and to the next pane when nothing needs you (the key never does nothing) |
| Change a pane's conversation | The ⇄ button in the pane header re-opens the picker **inside that pane** and swaps the conversation in place. This is the only way to swap a conversation in a two-pane split, where removing a pane is impossible |
| Open in the native view | The ↗ button: hands the session back to the real conversation (the right sidebar's file preview and diff review only exist there) |
| Remove a pane | The ✕ button; a bound pane goes **back to the session list** (the split keeps its shape), an empty pane is what ✕ actually removes |
| Views | Bar → Views: a split with 2+ sessions is remembered automatically; click to restore, ✎ to rename it (a name you type survives later layout edits), ✕ to delete. While you are on a saved split, further edits (moving, swapping, adding panes) update **that** entry instead of piling up near-duplicates |
| Check for updates | Refresh icon at the right of the bar: checked every 24h, red dot on a new release, confirm to update |

Shortcuts (module defaults; rebind in **Settings → Shortcuts**):

| Command | Default (desktop) |
|---|---|
| Focus previous / next pane | `Mod+Alt+[` / `Mod+Alt+]` |
| Jump to the pane that needs you | `Mod+Alt+J` |
| Swap places with the next pane | `Mod+Alt+S` |
| Maximize or restore the focused pane | `Mod+Alt+M` |
| Remove the focused pane from the split | `Mod+Alt+W` |
| Flip split orientation (side by side ⇄ stacked) | `Mod+Alt+L` |

The divider itself is a focusable separator: `←`/`→` (or `↑`/`↓` on a stacked split) move it by 2 %,
`Shift` takes 5 % steps, and `Home` / `Enter` / `Space` restore an even split.

> Tall screens: a brand-new profile whose stage is taller than wide opens stacked on first use. Once you pick an orientation explicitly (or a layout has been saved), resizing the window or reopening the panel never flips it. Orientation lives in the layout tree itself — no extra stored field.
>
> The browser (Web) shell gets **no default bindings**: DSH's shortcut layer accepts a very narrow set of web/Linux combinations, and forcing one fails at boot with "reserved". Desktop defaults work; bind them manually on Web.

### Corners worth knowing

- **Two panes is the floor.** An empty pane cannot be removed from a two-pane split (its ✕ is hidden), because every preset, the `2` `3` `4` chips and the saved-split key assume at least two.
- **Archiving leaves the split.** Archive a conversation anywhere and its pane empties at once; the pane stays where it was.
- **Shrinking keeps what you are watching.** Going from four panes to two drops two conversations, and the focused one always survives — it takes the first seat.
- **Maximize needs a conversation.** An empty pane offers no ⤢: enlarging a picker would hide every other conversation.
- **Old splits heal.** Applying a saved split whose Sessions were deleted or archived restores the shape and empties only those panes; the saved entry is kept (never silently deleted) and rewritten to what could actually be restored.

See [docs/VERIFY-BY-HAND.md](docs/VERIFY-BY-HAND.md) for the checklist of behaviours that can only be confirmed in a real window.

Where the project stands — what changed since 0.1.28, what is verified and what is not: [docs/STATE-OF-PLAY.md](docs/STATE-OF-PLAY.md).

Who this is for, and the honest state of demand evidence: [docs/POSITIONING.md](docs/POSITIONING.md).

## Not supported in v1 (on purpose)

1. **File preview / diff inside a pane** — whenever any global panel is active, DSH unmounts the right sidebar's session surface (`no session surface is mounted`; shipped panels behave the same). Use ↗ to work in the native view.
2. **Creating a session inside a pane** — the hero's workspace picker is application-level navigation. Create sessions natively.
3. **Trajectory / plugin view switching per pane** — panes are pinned to Chat; no invented tabs.
4. **Sidebar click routed into the focused pane** — intercepting the row click means hijacking a private navigation path, so a plain click keeps its native behaviour (it leaves the split). The supported way to send a session to the split is the row's hover button or its `…` menu, which you choose to press.
5. Auto-sleep — resources are released when a pane is removed or rebound; there is no pretend "pause rendering of unfocused panes".
6. More than four panes.

## When the Split icon is missing

Work through these in order; the first answers most reports:

1. **Quit completely and reopen.** The plugin is a client bundle, read once at boot. Installing while the process keeps running leaves the old build on screen.
2. **Confirm it is enabled**: Settings → Plugins, `dsh-multiview` should be on.
3. **Compare versions**: hover the Split panel's title. The tooltip names the build that is actually running. If it is older than the package you installed, the restart did not take.
4. **Check the host version** against `engines.dsh` (above). A newer host still loads the plugin, and the same tooltip says the host is unverified.
5. The panel list holds three entries (Plugins / Schedules / Split); Split sits last.

## Performance

Measured with a CDP rAF sampler on `desktop-kfscv8c-1` (1530×851 window):

| Scenario | p50 | p95 | max | long tasks >50ms | JS heap |
|---|---|---|---|---|---|
| Native conversation (baseline) | 16.7ms | 16.7ms | 16.8ms | 0 | 43MB |
| Four panes mounted, idle | 16.7ms | 16.8ms | 16.8ms | 0 | 75MB |
| Four panes, two streams at once | 16.7ms | 16.7ms | 16.8ms | 0 | 85MB |
| Four panes, four long streams at once | 16.7ms | 50ms | 150ms | 2 | 53MB |

Four long streams is the heaviest case measured: still near 60fps on average, but p95 rises to 50ms with an occasional 150ms frame (four virtualized transcripts re-laying out per chunk). v1 deliberately does not throttle — "every pane stays a real Chat" wins over a frame number.

Long frames are not this plugin's work. A 3-minute run with two panes streaming into the VM build recorded 205 long tasks, so the CPU profiler was sampled during a live two-pane stream to attribute them (0.5ms sampling, 3609 samples):

| Owner | Share of sampled time |
|---|---|
| `dsh-multiview` | **0.0%** |
| Host / DSH UI packages | 7.1% |
| Idle, `(program)`, GC, native | 92.9% |

Over the same 3 minutes: 0 uncaught errors, JS heap 53MB → peak 85MB → 42MB (reclaimed, no unbounded growth), and both panes kept streaming to completion.

Transcripts are virtualized per turn by DSH itself, so a pane costs roughly one active turn plus one editor instance. A stage that gets too tight degrades to a single pane plus a pane switcher (which shows each pane's status); the layout tree is preserved. Side-by-side layouts need at least 900px of width and 520px of height; stacked layouts do not split the width, so they only need 320px of width and 520px of height — a 700×900 portrait stage still shows both stacked panes, and so does a phone web page (360–430 CSS px wide). On a phone the stacked split is the supported layout: the toolbar grows to finger-size targets, and below 320px of width or 520px of height (for example with the keyboard open) the stage folds to the focused pane with the switcher on its own row. 3- and 4-pane shapes are best-effort on a phone: they still render their layout tree, but at ~388px each pane is only about half that wide, so prefer the stacked two-pane split there.

## Development

No third-party dependencies; Node ≥ 22.18 (this repo uses 24.13).

```powershell
npm run build     # src/client/*.ts → client.js (single-file bundle); src/host/index.ts → index.js
npm test          # layout algebra unit tests (node --test)
npm run check     # release self-check: manifest / artifacts / copy / size
```

Isolated verification (**writes no profile**):

```powershell
dsh --profile web --patch <repo>\.dev\dev.patch.yml --port 40602 --no-open
```

The overlay's row name is an absolute `file:///` URL to this repo's `index.js` (the Loader anchors relative row names at the profile root, not beside the patch file).

Rendering goes through public surfaces only: a keyed `main` panel, a session-scoped child slot,
`SessionProvider`, the `conversation.content` factory (`variant:'embedded'`), `sessions.retain`,
`shortcuts` and `locale`.

Two things fall outside that and are worth knowing before you install it: to open a file preview
from inside a pane it finds the host's own file chip by class name and click-dispatches it (the
right sidebar has no session surface while a main panel is active), and it reads one private store
field (`retainedBy.mainView`) to decide which session currently owns the native view. Both are
fallbacks with a documented reason, not the primary path. See [docs/DESIGN.md](docs/DESIGN.md).

## Status and support

Pre-1.0: the surface is stable enough to use daily, but small breaking changes can happen in a minor
bump, and every one of them is listed in [CHANGELOG.md](CHANGELOG.md). Versions are published from a
tag by CI with npm provenance, so what npm serves is exactly what this repository built.

### Support matrix

| Host product | Host runtime | dsh-multiview | Verified on |
|---|---|---|---|
| DeepSeek Harness Desktop / isolated web host | DSH `0.2.1-rc.5`, `0.2.2-rc.1`, `0.3.0-rc.1`–`0.3.0-rc.5` | `0.1.109` compatible; features verified up to `0.1.108` (rc.5 tooltip fix in `0.1.107`) | `valentines` testbench web host (headless Edge via CDP): 2/3/4 panes, maximize/restore, divider drag, orientation, reload hydration; real-model in-pane streaming, `ask_user_question` and approval rejection on rc.1–rc.4; rc.5 layout suite and the 388×837 phone-width stacked layout with `0.1.108` |
| DeepSeek Harness Desktop / isolated web host | **DSH `0.4.0-rc.1`** (commit `ffc697b`) | **`0.1.109`** | `valentines` `mv109r4` (plugin installed while host was still `0.3.0-rc.5`, then the app upgraded): desktop 1416×808 full suite incl. two real model-replied sessions, picker search, in-pane send/streaming, reload persistence; phone viewport 388×837 stacked 2 panes, touch drag 0.5→0.61, side-by-side fold with the switcher on its own row; console 0 errors/warnings/exceptions |
| **TokenWorks 0.3.4**（词元工坊 desktop, Electron 44.11.5） | **DSH `0.3.0-rc.5`** (commit `42235f1`) | **`0.1.109`** | **real app on `ustc-wjh`, four-step retest 2026-12-28**: `0.1.109` installed while TokenWorks was still 0.3.3 (DSH `0.3.0-rc.3`), then the app upgraded in place to 0.3.4; boot `0.3.0-rc.5`/`42235f1`, served bundle 200 with `0.1.109`, tooltip `分屏 · 0.1.109`; two panes with real sessions, in-pane real-model reply `OK` in 5 s, divider drag 50→58, stacked/side-by-side, 3 and 4 panes, maximize/restore, reload restore, phone-viewport regression; console errors/warnings 0, exceptions 0 |
| TokenWorks 0.3.3（词元工坊 desktop） | DSH `0.3.0-rc.3` | `0.1.103` | real app on `ustc-wjh`, 2026-12-24: tooltip `分屏 · 0.1.103`, 2/3/4 panes, maximize/restore, divider drag 50→65, in-pane real-model streaming reply `OK` (11 s, 24.8K tok) |

AI-HUB on Android runs the DSH web UI in its 「网页对话」 web mode rather than shipping its own DSH;
the stacked-layout fix for phone-width viewports (0.1.108) is verified at 388×837 CSS px, DPR 3.25,
with touch emulation on both the `0.3.0-rc.5` and `0.4.0-rc.1` web hosts.

The only network requests the client makes are the plugin market's same-origin API and, for version
discovery only, a public read of `registry.npmjs.org/dsh-multiview/latest` (no credentials, no
referrer). Installs still go through the market. `scripts/check.mjs` enforces that list.

`engines.dsh` accepts
`>=0.2.1-rc.5 <0.2.2-0 || >=0.2.2-rc.1 <0.2.3-0 || >=0.2.3-rc.1 <0.3.0-0 || >=0.3.0-rc.1 <0.4.0-0 || >=0.4.0-rc.1 <0.5.0-0`:
each prerelease line is named explicitly, because semver only lets a prerelease match a comparator on
its own `major.minor.patch` tuple. Builds are verified against `0.2.1-rc.5`, `0.2.2-rc.1`,
`0.3.0-rc.1`, `0.3.0-rc.2`, `0.3.0-rc.3`, `0.3.0-rc.4`, `0.3.0-rc.5` and `0.4.0-rc.1`: 2/3/4 panes,
maximize/restore, in-pane streaming, `ask_user_question` and approval rejection on rc.1–rc.4. On rc.4 with `dsh-multiview`
0.1.103 (configured web profiles): in-pane streaming replied `OK` in 17 s; the `ask_user_question`
card was answered and the model recapped 「你选了午餐 A。」; an approval card for a
`danger-full-access` escalation was rejected and the model reported the denial without retrying;
the toolbar tooltip showed `分屏 · 0.1.103` with no unverified note; the web combo host also passed
load, self-check, 2/3/4 panes, maximize/restore, divider drag and persisted layout. On rc.4 with
0.1.104 (isolated web host, four bound Sessions): every pane renders its own transcript — the fix
retains each pane's Session with the host's `conversation` facet, so Sessions never opened in the
main view hydrate too (4 panes with 16/22/5/5 chat-flow rows; rebind and clear-then-bind checked).
On rc.5 with 0.1.106 (valentines testbench `mv106r5`, isolated web host, headless Edge, served
bundle 200 with `0.1.106`): two panes bound to two real Sessions both rendered their transcripts,
divider drag moved 50→55, 「上下排布」 switched to stacked while keeping the ratio, 3 panes became
one large top pane plus two below, 4 panes became the transposed 2×2 grid, clicking 2 again stayed
stacked, maximize/restore, the layout survived a reload (806 B stored) and the 760×1400 narrow
window folded correctly. console errors/warnings/exceptions were 0. The one rc.5 mismatch was the
tooltip's verified-host list, which still said 「DSH 0.3.0-rc.5 尚未验证」 — fixed in 0.1.107. In-pane
real-model streaming was not re-run on rc.5 because that host could not reach the model endpoint
(TCP connect timeout, the same network limitation recorded for rc.2); rc.5 has no breaking API
change over rc.4 (only optional pwsh `description` and the foreground-timeout status display).
On **0.4.0-rc.1** with 0.1.109 (valentines testbench `mv109r4`: 0.1.109 installed while the host was
still 0.3.0-rc.5, then the app upgraded to 0.4.0-rc.1; boot `0.4.0-rc.1`/`ffc697b`, served bundle 200
with `0.1.109`, tooltip 「分屏 · 0.1.109」): two real model-replied Sessions were bound to two panes
and each rendered its own transcript (151/148 chars, flow 5/5); picker search typed `OK` returned
both; `Escape` kept the pane; divider drag moved 50→55; 「上下排布」 kept the ratio; 3 panes = one
large + two below, 4 panes = the 2×2 grid, clicking 2 stayed stacked; maximize/restore; the layout
survived a reload; sending from inside the second pane streamed and updated only that pane; on a
388×837 phone viewport a fresh profile opened stacked with both panes, touch drag moved the divider
0.5→0.61, side-by-side folded into one pane with the switcher on its own row, and 3/4 panes still
rendered; console errors/warnings/exceptions were 0. No client-code migration was needed for 0.4:
the Host half is a no-op and the client uses property services only (no dotted Cordis keys, no
`ctx.on`, no tool registries, no Agent/Session fork calls) — what changed is the engine range
(`|| >=0.4.0-rc.1 <0.5.0-0`) and the verified-host list.
On **TokenWorks 0.3.4** (词元工坊 desktop, Electron 44.11.5, embedded DSH `0.3.0-rc.5` / `42235f1`)
with 0.1.109 on the real app (`ustc-wjh`, 2026-12-28): the plugin had been installed on TokenWorks
0.3.3 (DSH `0.3.0-rc.3`) and the app was then upgraded in place to 0.3.4; boot `0.3.0-rc.5`/`42235f1`,
served bundle 200 with `0.1.109`, tooltip `分屏 · 0.1.109`. Two panes bound to real sessions rendered
their own transcripts; a message sent from the first pane's own composer received a real model reply
`OK` inside that pane (5 s, 23.9K tok); divider drag moved 50→58; 「上下排布」 kept the ratio; in
side-by-side 3 panes were one large left pane plus two stacked on the right, 4 panes were the 2×2
grid and clicking 2 returned to two; maximize/restore; the layout survived a reload; under a
388×837 phone-viewport emulation stacked orientation showed both panes (388×370 each) and
side-by-side folded to one pane with the switcher on its own row. Console errors/warnings and
exceptions were 0 (only a 404 for the absent plugin-market capabilities endpoint). The test session
and saved split state were restored afterwards.
The toolbar
tooltip stays silent on the `0.2.1.x` and `0.2.2.x` lines and on `0.3.0-rc.1`–`0.3.0-rc.5` and on `0.4.0-rc.1`; any
other host appends 「DSH x.y.z 尚未验证」 until it is verified and added to that list.

- Bugs and feature requests: [issues](https://github.com/Awenforever/dsh-multiview/issues) (templates ask for the two things that matter — plugin version and host version).
- Multi-pane rendering cost: filed upstream as [discussion #12559](https://github.com/deepseek-ai/deepseek-harness/discussions/12559).
- Theme-token gaps that cap overlay contrast (no light surface step, missing state-business-secondary): [discussion #12770](https://github.com/deepseek-ai/deepseek-harness/discussions/12770).
- Anything that is not split-view specific (sessions, permissions, providers) belongs to the harness project.

## License

MIT.
