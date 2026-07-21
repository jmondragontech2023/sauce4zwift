# Modules — what does what

This is a file-oriented map of the repository. Read [Architecture](architecture.md) first if you want the big picture.

## Top-level layout

| Path | Purpose |
|------|---------|
| `src/` | Main process / Node core (Zwift, stats, windows, webserver) |
| `pages/` | Overlay HTML + renderer scripts + styles |
| `shared/` | Code shared by main and renderer (sauce math lib, curves, routes) |
| `test/` | Node test suite (`npm test`) |
| `tools/` | Build helpers |
| `build/` | Packaging assets (icons, Docker, entitlements) |
| `docs/` | This documentation |
| `assets/` | Marketing / screenshot assets (not shipped in app) |

---

## `src/` — main process

| File | What it does |
|------|----------------|
| `loader.js` | Electron entrypoint. Single-instance, logging, Sentry, GPU flags; launches main or headless. |
| `main.mjs` | Electron app orchestration: auth, mods, tray, updates, window open, IPC bridges. |
| `headless.mjs` | CLI/headless runner with credential args; no UI windows. |
| `app.mjs` | Shared `SauceApp`: settings, GameMonitor/GameConnection wiring, StatsProcessor, webserver start. |
| `zwift.mjs` | Zwift protocol client: API, GameMonitor, GameConnectionServer, player-state decode, protobuf helpers. |
| `zwift.proto` | Protobuf schema for game packets and APIs. |
| `stats.mjs` | **StatsProcessor** — live athlete stats, nearby/groups, chat, segments, FIT replay/export. |
| `windows.mjs` | BrowserWindow lifecycle, overlays, dialogs, profiles, macOS fullscreen emulation. |
| `window-manifests.json` | Built-in widget definitions (id, file, default bounds, overlay flags). |
| `webserver.mjs` | Express + WebSocket API server. |
| `rpc.mjs` | Register/invoke named RPC handlers; event emitter subscription helper. |
| `mods.mjs` / `mods-core.mjs` | Find, validate, enable mods; content script/CSS lists; packed install. |
| `storage.mjs` | Key/value SQLite settings store. |
| `db.mjs` | `better-sqlite3` database factory. |
| `env.mjs` | World/course/road/route/segment lookups from packed game data. |
| `hotkeys.mjs` | Global hotkey bindings. |
| `menu.mjs` | Application menu and tray. |
| `patreon.mjs` | Patreon OAuth / membership checks. |
| `argparse.mjs` | CLI argument parser. |
| `logging.js` | File + console logging. |
| `secrets.mjs` | Keytar credential helpers. |
| `mime.mjs` | MIME types for mod static files. |
| `fs-safe.js` | Retrying filesystem helpers. |
| `unzoom.mjs` | macOS display-zoom safety helper process. |
| `preload/*` | Context-bridge scripts injected into BrowserWindows. |

### Preload scripts (`src/preload/`)

| File | Role |
|------|------|
| `common.js` | Exposes `electron` API, event subscribe ports, mod content injection, theme flash prevention. |
| `dialog.js` | Dialog-specific bridge. |
| `zwift-login.js` | Login window bridge. |
| `patron-link.js` | Patreon linking bridge. |
| `storage-proxy.js` | Storage access for special windows. |
| `webview.js` | Hardening for browser-source `<webview>`. |

---

## `pages/` — UI

| Area | Purpose |
|------|---------|
| `*.html` | One page per window / dialog (watching, groups, geo, chat, …) |
| `*-manifest.json` | Per-widget metadata used by some pages |
| `*-settings.html` | Settings UI for a widget |
| `src/*.mjs` | Renderer logic for each widget |
| `scss/` | Sass sources (compiled during build) |
| `templates/` | HTML templates |
| `gauges/` | Individual gauge HTML pages |
| `fonts/`, `images/`, `sounds/` | Static assets |

### Key renderer scripts (`pages/src/`)

| File | What it does |
|------|----------------|
| `common.mjs` | Bootstrap: RPC proxy, subscribe/unsubscribe, settings store, locale, athlete helpers. |
| `fields.mjs` | Field definitions and grid renderer used by watching/groups. |
| `watching.mjs` | Watching athlete overlay. |
| `groups.mjs` | Groups / pack gaps overlay. |
| `nearby.mjs` | Nearby riders table. |
| `geo.mjs` / `map.mjs` | Live map (SVG path) + elevation. |
| `geo-canvas.mjs` / `map-canvas.mjs` | Alternate canvas map implementation. |
| `chat.mjs` | Chat overlay. |
| `overview.mjs` | Control center (windows, mods, profiles, hotkeys). |
| `analysis.mjs` | Post-ride / session analysis. |
| `events.mjs` | Event browser. |
| `athletes.mjs` | Athlete search / following management. |
| `segments.mjs` | Segment results UI. |
| `gauge.mjs` | Shared gauge widget. |
| `game-control.mjs` | Companion action buttons. |
| `browser-source.mjs` | Custom URL overlay. |
| `file-replay.mjs` | FIT file replay controls. |
| `charts.mjs` | ECharts helpers. |

> Note: `map.mjs`/`geo.mjs` and `map-canvas.mjs`/`geo-canvas.mjs` are parallel map stacks. The shipping geo window uses the SVG path (`geo.html`). Keep that in mind before editing both.

---

## `shared/` — shared libraries

| File / folder | What it does |
|---------------|----------------|
| `sauce/base.mjs` | `sleep`, debounce, `LRUCache` |
| `sauce/data.mjs` | Rolling averages, peaks, stream helpers |
| `sauce/power.mjs` | NP/TSS, W′bal, zones, draft models |
| `sauce/geo.mjs` | Distances, bounds, VAM |
| `sauce/locale.mjs` | Unit formatting |
| `sauce/perf.mjs` | TRIMP / CTL / ATL style metrics |
| `sauce/pace.mjs` | Pace / work helpers |
| `sauce/time.mjs` | Robust clock helpers |
| `sauce/template.mjs` | HTML templating |
| `sauce/browser.mjs` | Browser utilities |
| `curves.mjs` | Bezier/Catmull road curves |
| `routes.mjs` | Route composition from road sections |
| `report.mjs` | Error reporting helpers |
| `deps/` | Generated Zwift world data (`worldlist`, roads, segments) |

---

## Mods / plugins

1. Unpacked mods live in `Documents/SauceMods/<mod>/manifest.json`.
2. Packed mods install into `userData/mods/`.
3. Manifest can declare `content_js`, `content_css`, `windows[]`, and `web_root`.
4. Content scripts are injected into internal Sauce windows; windows appear in Overview; web roots are served at `/mods/<id>/...`.

Example: https://github.com/saucellc/sauce4zwift-mod-example

---

## Tests (`test/`)

| File | Coverage |
|------|----------|
| `curves.test.mjs` | Road/route curve math |
| `lru.test.mjs` | LRU cache |
| `wbal.test.mjs` | W′bal differential stability |
| `stats.mjs` | Segment-results caching, athlete profile mapping helpers |

Run with `npm test` (Node's built-in test runner).
