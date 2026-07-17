# Contributing

Thanks for helping improve Sauce for Zwift. This guide covers local development
on this repository.

## Prerequisites

- Node.js 20+ (Electron version is pinned in `package.json`)
- npm
- Platform build tools for native modules (`better-sqlite3`, `keytar`)
- Optional: Zwift main + monitor accounts for live testing

## Setup

```shell
git clone <your-fork-url>
cd sauce4zwift
npm clean-install
make build          # compiles Sass, prepares build.json / deps
```

## Run

```shell
make run            # or: npm start
make run-debug      # Electron inspector
```

Headless (API-only) mode:

```shell
# After building a binary, or via Electron-as-Node — see README
sauce4zwift --headless --help
```

## Test & lint

```shell
npm test            # node --test (curves, LRU, W′bal, stats helpers)
npx eslint .
```

## Project docs

Start here:

- [docs/README.md](docs/README.md) — doc index
- [docs/architecture.md](docs/architecture.md) — system design
- [docs/modules.md](docs/modules.md) — file responsibilities
- [docs/api.md](docs/api.md) — HTTP/WS API
- [docs/open-issues.md](docs/open-issues.md) — issue analysis & solution sketches

## Making changes

1. Create a focused branch.
2. Prefer small, behavior-preserving refactors unless the task is a feature.
3. Add or extend tests when touching pure logic (`shared/`, collectors, caches).
4. Update docs when you change architecture, API, or module responsibilities.
5. Do not commit secrets, credentials, or local `build.json` overrides with keys.

## Mods vs core

- User-facing extensions that don't need native code → **mod**
  (see https://github.com/saucellc/sauce4zwift-mod-example).
- Protocol, stats engine, window manager, security → **core** changes here.

## Upstream

This project originates from [SauceLLC/sauce4zwift](https://github.com/SauceLLC/sauce4zwift).
When proposing fixes meant for everyone, prefer opening a PR upstream after
validating on a fork.
