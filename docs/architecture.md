# Architecture

Sauce for Zwift is an Electron app (with an optional headless Node mode) that acts as a second Zwift game client. It watches the world through a **monitor** account, optionally controls the game through a **main** account companion connection, computes rich stats, and shows them in overlay windows and/or a local web server.

## Why two Zwift logins?

Sauce is a full encrypted game client. Using a separate monitor login lets Sauce:

1. Stay connected without fighting the primary game session for the same TCP companion slot.
2. Run on a different machine than Zwift itself.
3. Stream nearby rider data even when you are watching someone else.

## Startup paths

### Normal (Electron) path

1. `package.json` → `src/loader.js`
2. Loader handles single-instance lock, GPU flags, file logging, optional Sentry.
3. `src/main.mjs` creates `ElectronSauceApp`, prompts for EULA / Patreon / dual Zwift auth.
4. Mods are discovered and enabled.
5. `SauceApp.start()` wires GameMonitor + optional GameConnection + StatsProcessor + webserver.
6. Widget windows open from saved profiles (`src/windows.mjs`).

### Headless path

```shell
sauce4zwift --headless --main-username ... --main-password ... \
  --monitor-username ... --monitor-password ...
```

`src/loader.js` re-executes under Node (`ELECTRON_RUN_AS_NODE`) and runs `src/headless.mjs`. Same core (`SauceApp` + StatsProcessor + webserver), no BrowserWindows. Settings live separately under `~/.sauce4zwift`.

## Runtime components

```mermaid
flowchart LR
  ZW[Zwift servers] --> GM[GameMonitor]
  ZW --> API[ZwiftAPI REST]
  ZW -.-> GCS[GameConnectionServer]
  GM -->|playerStates| SP[StatsProcessor]
  API --> SP
  GCS -->|watch/chat/powerups| SP
  SP -->|RPC events| WIN[Overlay windows]
  SP -->|REST + WS| WEB[WebServer :1080]
  MODS[Mods] --> WIN
  MODS --> WEB
```

| Component | File(s) | Role |
|-----------|---------|------|
| **ZwiftAPI** | `src/zwift.mjs` | HTTPS login + REST/protobuf APIs (profiles, events, segments, workouts) |
| **GameMonitor** | `src/zwift.mjs` | Encrypted world relay; emits `inPacket` with nearby `playerStates` |
| **GameConnectionServer** | `src/zwift.mjs` | Local TCP server that Zwift's companion protocol connects to |
| **StatsProcessor** | `src/stats.mjs` | Athlete DB, rolling/peak stats, gaps, groups, chat, FIT export |
| **Windows** | `src/windows.mjs` | Electron BrowserWindows / overlays / dialogs |
| **WebServer** | `src/webserver.mjs` | Express static + `/api` + WebSocket events |
| **RPC** | `src/rpc.mjs` | Named handler registry shared by IPC and HTTP |
| **Mods** | `src/mods.mjs`, `src/mods-core.mjs` | Discover, validate, inject plugin content |

## Data flow (athlete → UI)

1. `GameMonitor` receives packets and runs `processPlayerStateMessage()`.
2. `StatsProcessor.onIncoming` / `processState` updates each athlete's collectors (power, HR, draft, W′bal, road history, segments, laps).
3. Every ~1s `_statesProcessor` recomputes nearby riders and groups; gaps use road-history checkpoints when possible.
4. Formatted payloads are emitted (`nearby`, `groups/v2`, `athlete/watching`, …).
5. Frontends subscribe:
   - Electron: `ipcMain.handle('subscribe')` → MessageChannel → `pages/src/common.mjs`
   - Browser: WebSocket `/api/ws/events`

## Settings & persistence

| Store | Location | Contents |
|-------|----------|----------|
| `storage.sqlite` | Electron `userData` (or `~/.sauce4zwift` headless) | App settings, window profiles, mod state, etc. |
| Athlete DB | under userData via StatsProcessor | Cached athlete profiles / marks |
| Keytar | OS keychain | Zwift main + monitor credentials |
| `Documents/SauceMods` | user Documents | Unpacked mods |
| `Documents/Sauce/logs` | user Documents | Log files |
| Per-widget settings | renderer `localStorage` | Keys like `watching-settings-v3` |

Important Storage keys: `app-settings`, `window-profiles`, `mod-settings`, `mod-installed`, `hotkeys`, `eula-consent`, `patron-membership`.

## Overlay windows

Built-in window types are declared in `src/window-manifests.json` (overview, watching, groups, nearby, geo/map, chat, gauges, events, analysis, browser-source, …). Each HTML page under `pages/` loads scripts from `pages/src/`. Mods can register additional window manifests.

## Security notes

- The web API is powerful (RPC can change settings, send chat, watch athletes) and currently uses open CORS.
- Prefer binding to localhost when exposing a machine on an untrusted network.
- Mods cannot run native code by design; they are content scripts / web assets only.
