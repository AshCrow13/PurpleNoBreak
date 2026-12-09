# PurpleNoBreak

[Español](README.md)

Standalone **Firefox** extension (Manifest V3) that blocks ads on live Twitch streams by intercepting HLS (`.m3u8`) playlists and Web Workers, based on the `vaft` strategy from `TwitchAdSolutions`.

## Features

- **Standalone**: does not require uBlock Origin or any userscript manager.
- **Modularized `vaft` engine**: intercepts `window.Worker` and `fetch` at `document_start` (`world: "MAIN"`) to request clean streams (`embed` → `popout` → `autoplay` → `picture-by-picture-CACHED`) and strip ad segments as a last resort.
- **Popup controls**: live on/off toggle, in-player notice toggle, per-channel allowlist, per-tab and total ad-block counters, **ES / EN** language switcher (auto-detected from browser language) for both the popup and in-player notice, player reload button, and **Debug logs** mode to diagnose Twitch changes.
- **No telemetry**: does not collect or send any user data (`data_collection_permissions: none`).

## Screenshots

| On a Twitch channel | On Twitch | Outside Twitch |
| :---: | :---: | :---: |
| ![Popup on a Twitch channel](docs/screenshots/PNB-EnCanalEN.png) | ![Popup on Twitch](docs/screenshots/PNB-EnTwitchEN.png) | ![Popup outside Twitch](docs/screenshots/PNB-NoTwitchEN.png) |

## Installation on Firefox (Desktop 128+)

1. Download the signed `.xpi` file from the [latest Release](https://github.com/AshCrow13/PurpleNoBreak/releases/latest).
2. Drag and drop it into a Firefox window (or open `about:addons` → gear icon → **Install Add-on From File...**).
3. Accept the permissions for `twitch.tv` and you're done: it will stay permanently installed.

### Development mode (temporary)

1. Open Firefox and go to `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on...**.
3. Select the `manifest.json` file inside the project folder.
4. Open any stream on `twitch.tv` and click the **PurpleNoBreak** toolbar icon to view status, allowlist the channel, or enable debug logs.

> **Important if you used `TwitchAdSolutions` in uBlock Origin:** you can keep using uBlock Origin for the rest of the web, but remove `twitch.tv##+js(twitch-videoad)` from **My filters** and reset `userResourcesLocation` to `unset` so two hooks do not compete on `window.Worker`.

## License and credits

- **MIT** License — Copyright (c) 2026 [AshCrow13](https://github.com/AshCrow13) (see [`LICENSE`](LICENSE)).
- HLS interception engine based on [`vaft`](https://github.com/pixeltris/TwitchAdSolutions) by **TwitchAdSolutions Contributors** (MIT).
