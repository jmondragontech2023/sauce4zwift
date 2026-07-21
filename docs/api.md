# HTTP & WebSocket API

Sauce starts a local web server (default **http://localhost:1080**) so overlays and external tools can use the same live data as the desktop windows.

Visit `/api` in a browser while Sauce is running for a live directory of endpoints.

## Base URLs

| Protocol | Default | Notes |
|----------|---------|-------|
| HTTP | `http://<host>:1080` | Port from setting `webServerPort` |
| HTTPS | `https://<host>:1081` | Only if `https/key.pem` + `https/cert.pem` exist |
| WebSocket | `ws://<host>:1080/api/ws/events` | Same events as Electron IPC |

Disable with app setting `webServerEnabled = false`.

## Static content

- `/` — overlay pages from `pages/`
- `/shared/` — shared libraries
- `/mods/<modId>/...` — enabled mod web roots

## REST highlights

### Athletes

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/athlete/v1/:id\|self\|watching` | Formatted athlete data (v1) |
| GET | `/api/athlete/v2/:id?resource=...` | Selective v2 payload (`athlete`, `state`, `stats`, …) |
| GET | `/api/athlete/laps/v1/:id` | Lap history |
| GET | `/api/athlete/segments/v1/:id` | Segment efforts |
| GET | `/api/athlete/events/v1/:id` | Event slices |
| GET | `/api/athlete/streams/v1/:id` | Time-series streams |

Athlete objects may include bike equipment asset IDs when available from the Zwift profile API:

- `bikeFrame`
- `bikeWheelFront`
- `bikeWheelRear`
- `virtualBikeModel`

These are numeric Zwift asset identifiers, not display names.

### Nearby & groups

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/nearby/v1` / `v2` | Nearby athletes with gaps |
| GET | `/api/groups/v1` / `v2` | Pack/group summaries |

### RPC proxy

Any registered RPC can be invoked over HTTP:

| Method | Path |
|--------|------|
| GET/POST | `/api/rpc/v1/:name` |
| GET | `/api/rpc/v2/:name/<base64url-args>` |

Examples of useful RPC names: `getAthleteData`, `getNearbyData`, `getGroupsData`, `watch`, `getChatHistory`, `getWorkoutQueue`.

> Prefer `getWorkoutQueue` over the legacy `getQueue` name.

### Mods

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/mods/v1` | Available mods |

## WebSocket events

Connect to `/api/ws/events` and send JSON requests:

```json
{
  "type": "request",
  "uid": 1,
  "method": "subscribe",
  "arg": {
    "source": "stats",
    "event": "nearby"
  }
}
```

Events arrive as:

```json
{
  "type": "event",
  "uid": "<subscription-id>",
  "data": { }
}
```

Common sources: `stats`, `gameConnection`, `windows`, `mods`, `logs`, `app`.

Common `stats` events: `nearby`, `groups`, `groups/v2`, `athlete/watching`, `athlete/self`, `states`, `chat`.

Unsubscribe with `"method": "unsubscribe"`.

## Security

- API responses currently allow CORS `*`.
- RPC can perform privileged actions (settings, chat, watch).
- Treat the webserver as local-trusted infrastructure. Do not expose it to the public internet without an authenticating reverse proxy.
- Prefer `127.0.0.1` binding on shared networks when possible.
