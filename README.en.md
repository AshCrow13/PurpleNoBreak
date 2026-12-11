# PurpleNoBreak

[Español](README.md) · [Privacy Policy](PRIVACY.md)

Standalone **Firefox** and **Chrome / Chromium** extension (Manifest V3) that blocks ads on live Twitch streams by intercepting HLS (`.m3u8`) playlists and Web Workers, based on the `vaft` strategy from `TwitchAdSolutions`.

## Features

- **Standalone**: does not require uBlock Origin or any userscript manager.
- **Cross-browser (MV3)**: supports **Firefox 128+** and **Chromium 111+** browsers (Chrome, Edge, Brave, Opera) from a single shared codebase.
- **Modularized `vaft` engine**: intercepts `window.Worker` and `fetch` at `document_start` (`world: "MAIN"`) to request clean streams (`embed` → `popout` → `autoplay` → `picture-by-picture-CACHED`) and strip ad segments as a last resort.
- **Popup controls**: live on/off toggle, in-player notice toggle, per-channel allowlist, per-tab and total ad-block counters, **ES / EN** language switcher (auto-detected from browser language) for both the popup and in-player notice, player reload button, and **Debug logs** mode to diagnose Twitch changes.
- **No telemetry**: does not collect or send any user data (see [`PRIVACY.md`](PRIVACY.md)).

## Screenshots

| On a Twitch channel | On Twitch | Outside Twitch |
| :---: | :---: | :---: |
| ![Popup on a Twitch channel](docs/screenshots/PNB-EnCanalEN.png) | ![Popup on Twitch](docs/screenshots/PNB-EnTwitchEN.png) | ![Popup outside Twitch](docs/screenshots/PNB-NoTwitchEN.png) |

## Installation on Firefox (Desktop 128+)

1. Download the signed `.xpi` file from the [latest Release](https://github.com/AshCrow13/PurpleNoBreak/releases/latest).
2. Drag and drop it into a Firefox window (or open `about:addons` → gear icon → **Install Add-on From File...**).
3. Accept the permissions for `twitch.tv` and you're done: it will stay permanently installed.

### Development mode on Firefox (temporary)

1. Open Firefox and go to `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on...**.
3. Select `manifest.json` in the project root (or run `npm run build:firefox` and load `dist/firefox/manifest.json`).
4. Open any stream on `twitch.tv` and click the **PurpleNoBreak** toolbar icon to view status, allowlist the channel, or enable debug logs.

## Installation on Chrome / Chromium (Chrome 111+, Edge, Brave, Opera)

1. Download and unzip `purplenobreak-*-chrome.zip` from [Releases](https://github.com/AshCrow13/PurpleNoBreak/releases/latest), or build it locally with:
   ```bash
   npm run build:chrome
   ```
   This outputs the ready-to-load unpacked extension to `dist/chrome/`.
2. Open `chrome://extensions` (or your Chromium browser's extensions page).
3. Enable **Developer mode**.
4. Click **Load unpacked** and select the `dist/chrome/` directory (or the unzipped folder).
5. Open any stream on `twitch.tv` and click the **PurpleNoBreak** toolbar icon.

> **Important if you used `TwitchAdSolutions` in uBlock Origin:** you can keep using uBlock Origin for the rest of the web, but remove `twitch.tv##+js(twitch-videoad)` from **My filters** and reset `userResourcesLocation` to `unset` so two hooks do not compete on `window.Worker`.

## License and credits

- **MIT** License — Copyright (c) 2026 [AshCrow13](https://github.com/AshCrow13) (see [`LICENSE`](LICENSE)).
- HLS interception engine based on [`vaft`](https://github.com/pixeltris/TwitchAdSolutions) by **TwitchAdSolutions Contributors** (MIT).
