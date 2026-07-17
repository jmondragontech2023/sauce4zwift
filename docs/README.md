# Sauce for Zwift — Documentation

Easy-to-follow guides for understanding how this codebase works.

| Doc | What it covers |
|-----|----------------|
| [Architecture](architecture.md) | How the app starts, talks to Zwift, and serves overlays |
| [Modules](modules.md) | What each major file/folder is responsible for |
| [API](api.md) | Built-in HTTP / WebSocket API |
| [Open issues & future work](open-issues.md) | Upstream GitHub issues with practical solution sketches |
| [Contributing](../CONTRIBUTING.md) | How to build, run, and test locally |

## Mental model (30 seconds)

```text
Loader → Main/Headless → SauceApp
                              ├─ GameMonitor (Zwift world data, monitor account)
                              ├─ GameConnection (companion controls, main account)
                              ├─ StatsProcessor (stats, nearby, groups, chat)
                              ├─ Windows (Electron overlays)
                              └─ WebServer (same data over HTTP/WS)
```

**StatsProcessor is the brain.** Overlay windows and the web API are two frontends over the same RPC/event bus.

## Who should read what?

- **New contributor:** start with Architecture, then Modules, then Contributing.
- **Plugin / mod author:** Modules (mods section) + API + the [mod example](https://github.com/saucellc/sauce4zwift-mod-example).
- **Planning features:** Open issues & future work.
