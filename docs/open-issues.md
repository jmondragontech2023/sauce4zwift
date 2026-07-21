# Open issues — analysis & possible solutions

This document reviews open issues on the upstream repo
[SauceLLC/sauce4zwift](https://github.com/SauceLLC/sauce4zwift/issues)
and sketches implementable approaches. These are proposals for future work,
not commitments.

Last reviewed against upstream open issues: **2026-07-17**.

---

## #139 — Expose bike/wheel models of riders

**Ask:** Plugins want bike frame / wheel model on `ad.athlete` or `ad.state`.

**Status in this fork:** Partial implementation landed.

- Protobuf `PlayerProfiles` already defines `bikeFrame`, `bikeWheelFront`,
  `bikeWheelRear`, and `virtualBikeModel` (`src/zwift.proto`).
- `_profileToAthlete()` now copies those fields onto the athlete object so they
  appear in `ad.athlete` for nearby/watching payloads and the HTTP API.

**Remaining work:**

1. Confirm JSON `getProfile('me')` returns the same fields; if not, prefer the
   protobuf bulk path (already used for nearby profile refresh).
2. Optional: ship or fetch a Zwift asset catalog to map IDs → human names
   (`"Tron Bike"`, wheel set names). Without a catalog, IDs alone are still useful
   for mods that maintain their own lookup tables.
3. If live kit changes mid-ride are not reflected in profiles, consider reading
   appearance fields from world updates / player state when available.

**Complexity:** Low–medium (naming/catalog is the hard part).

---

## #138 — Replay

**Ask:** Record nearby riders (position, power, etc.) and replay on an
interactive map with scrubbing and per-rider charts. Maintainer interest noted
toward the Analysis window.

**Proposed solution:**

1. **Session recorder** inside `StatsProcessor`:
   - On each `_statesProcessor` tick, append a compact frame:
     `{wt, athletes: [{id, x, y, roadTime, power, hr, draft, ...}]}`
   - Cap to ~100 nearby athletes; sample at 1 Hz (matches FIT-ish density).
2. **Storage:** write rotating chunks to disk (SQLite or compressed JSONL/FIT).
   Rough size: 100 athletes × 1 Hz × ~40 bytes ≈ 14 MB/hour uncompressed;
   zip/zstd easily >80% reduction.
3. **Playback UI:** extend `pages/src/analysis.mjs` + geo map:
   - timeline slider, play/pause, speed
   - draw athletes as dots from recorded frames
   - reuse existing stream chart components per selected athlete
4. **Privacy:** default record only while Sauce is running; optional exclude
   muted/ninja athletes; clear retention policy in settings.
5. **Stretch:** multi-user merge of overlapping recordings (as commenters suggested).

**Complexity:** High (storage + UI + sync), but builds on existing Analysis and map stacks.

---

## #134 — Discord Status Support

**Ask:** Show current ride/event as Discord rich presence. A community plugin
exists but needs native code; Sauce mods cannot run native modules.

**Proposed solution (matches maintainer suggestion):**

1. Keep Discord IPC/RPC in a **small native sidecar** or hosted bridge
   (user-installed helper, or optional Sauce-managed helper process owned by core
   — not by mods).
2. Sauce core or a pure-web mod publishes status over HTTP:
   `POST http://127.0.0.1:<bridge>/status` with route, event name, power, HR.
3. Alternatively, first-party optional feature in `SauceApp` using Discord's
   Game SDK / Rich Presence over IPC from the main process (Electron can do
   this without exposing native APIs to mods).
4. Settings: enable/disable, template string (`{route} · {event} · {watts}W`).

**Complexity:** Medium. Prefer first-party main-process integration over loosening mod sandboxing.

---

## #133 — Second rider / family account on one install

**Ask:** Parent wants daughter’s Zwift account as a second selectable rider,
similar to ZwiftHacks multi-login.

**Proposed solution:**

1. Extend credential storage from single `zwift-login` / `zwift-monitor-login`
   to a **profile list** in Keytar + Storage:
   `{id, label, mainUser, monitorUser, athleteId}`.
2. Overview UI: “Switch rider profile” → restart monitor + re-auth (or hot-swap
   if carefully sequenced).
3. Keep window layouts either global or per-profile (setting).
4. Document that monitor accounts are still required per active profile.

**Complexity:** Medium (auth UX + careful reconnect). No protocol blocker.

---

## #99 — Pagination / tabs for browser source window

**Ask:** Multiple URLs/pages inside Browser Source, switchable during a ride
(climbs, Discord overlays, etc.).

**Proposed solution:**

1. Extend browser-source settings schema from one URL to `pages: [{title, url}]`.
2. UI: tab bar or hotkey / RPC `browserSourceSetPage(index)`.
3. Persist last-selected tab per window instance.
4. Optional auto-rotate timer for streamers.

**Complexity:** Low. Localized to `browser-source.mjs` + settings HTML.

---

## #90 — Settings window improvements (touch-friendly)

**Ask:** Windows tab hard to use with sweaty hands / touch; small buttons; no
scroll memory; dangerous delete proximity.

**Proposed solution:**

1. Remember Overview/settings window size & scroll position in Storage.
2. Reorder: **Profiles** above **Active windows**, or move Profiles to its own tab.
3. Larger hit targets (min 44px) for Activate / reorder controls.
4. Confirm dialog or undo snackbar before Delete Profile.
5. Drag-and-drop ordering instead of tiny arrows.
6. Optional “compact vs touch” density toggle.

**Complexity:** Low–medium, mostly `overview.mjs` + CSS.

---

## #66 — Following riders in-game status (WorldList)

**Ask:** Show which followed riders are currently in Zwift and which world,
using drop-in WorldList API. Likely on Athletes page.

**Proposed solution:**

1. `ZwiftAPI` already has drop-in fetch (`/relay/dropin` → `DropInWorldList`).
2. Add `StatsProcessor.refreshFollowingPresence()` on an interval (e.g. 60s)
   and/or when Athletes page opens.
3. Join WorldList player IDs with `getFollowingAthletes()`.
4. UI section on `athletes.html`: avatar, name, world/course, event if known,
   “Watch” button (requires game connection).

**Complexity:** Low–medium. API pieces largely exist.

---

## #41 — Window for rolling collector metrics

**Ask:** Dedicated overlay for rolling/peak metrics (5s–60m power, W/kg, HR,
Est. FTP) like Zwift Activity Monitor.

**Proposed solution:**

1. New window manifest `rolling-metrics` (or extend Watching with a layout preset).
2. Data already exists on `ad.stats` / collectors for periods
   `[5, 15, 60, 300, 1200, 3600]` in `stats.mjs`.
3. Renderer: simple table/grid bound to `athlete/watching`.
4. Est. FTP column using standard factors (0.95×20′, 1.0×60′, etc.) — pure UI math.
5. Make fields configurable like Watching.

**Complexity:** Low. Mostly UI; stats backend is ready.

---

## #39 — Advanced filtering in Athletes (following/followers)

**Ask:** Power users with ~5000 follows need filters: pending follow requests,
mutual follows, not-followed-back, last-seen, etc.

**Proposed solution:**

1. Cache followees/followers with relationship flags already partially mapped
   (`follower`, `following`, `followRequest`, `favorite` in `_profileToAthlete`).
2. Athletes page filter chips:
   - Pending requests (outgoing)
   - Mutual
   - Following but not follower
   - Favorites
   - Has racing score / category
3. Virtualized list (5000 DOM rows is painful) — reuse nearby table virtualization patterns if any, or windowed rendering.
4. Bulk actions: unfollow selected pending requests (with confirm).

**Complexity:** Medium (UI + pagination/virtualization). Data model mostly there.

---

## #20 — Auto-add yellow/red beacons to marked riders

**Ask:** During group rides, auto-mark ride leader (yellow) and sweeper (red)
beacons in Nearby.

**Proposed solution:**

1. Identify beacon role source:
   - Event/subgroup APIs sometimes expose leader/sweeper type filters
     (`getEventSubgroupEntrants` type `leader` | `sweeper`).
   - Confirm whether player state or world updates also signal beacon status;
     document the chosen signal.
2. When user is in a group ride/event, maintain `autoMarkedBeaconIds`.
3. Call existing `updateAthlete(id, {marked: true})` for leader/sweeper; clear
   when event ends or athletes drop beacon.
4. Setting: “Auto-mark beacons” under Nearby/Groups.

**Complexity:** Low once the signal is confirmed; medium if reverse-engineering is needed.

---

## #6 — Private messages don't work

**Ask:** DMs don't arrive because Sauce consumes the world stream on the
**monitor** account, not the riding account. Companion Game mode can also
conflict on some platforms (Android banded rides).

**Proposed solution:**

1. **Preferred:** poll or subscribe to a messaging API authenticated as the
   **main** account (`ZwiftAPI` already used for social actions).
2. Fallback: when GameConnection is connected, ingest PM events from the
   companion channel (main account).
3. Outbound DMs already tend to need game connection — keep Chat DM button
   gated on `gameConnection` (recent upstream change).
4. Document platform limitation: Sauce’s companion server can prevent Zwift
   Companion app from entering Game mode simultaneously.

**Complexity:** Medium; depends on which PM transport Zwift still exposes.

---

## Suggested implementation order

| Priority | Issue | Why |
|----------|-------|-----|
| 1 | #139 bike models | Nearly done; catalog/names optional follow-up |
| 2 | #41 rolling metrics window | High value, low risk, data exists |
| 3 | #99 browser-source tabs | Small, self-contained UX win |
| 4 | #90 settings UX | Quality-of-life, touch users |
| 5 | #66 following presence | API exists (`dropin`) |
| 6 | #20 auto-mark beacons | Nice for group rides |
| 7 | #133 multi-rider profiles | Auth UX work |
| 8 | #39 athlete filters | Helps power users |
| 9 | #134 Discord presence | Needs native/sidecar design |
| 10 | #6 private messages | Protocol constraints |
| 11 | #138 replay | Largest feature; Analysis-centric |

---

## Contributing fixes upstream

If you implement any of these on a fork:

1. Keep changes incremental and testable.
2. Prefer extending existing windows/RPC over new protocols.
3. Document user-facing behavior in release notes.
4. Open a focused PR upstream against [SauceLLC/sauce4zwift](https://github.com/SauceLLC/sauce4zwift).
