# Chrome Web Store Listing — PurpleNoBreak

> Last Updated: 2026-12-10

## Store Listing

**Extension Name** [REQUIRED]
PurpleNoBreak

**Short Description** [REQUIRED]
Standalone Twitch live-stream ad blocker via HLS interception with per-channel allowlist and counters.

*(Note: Keep aligned with `manifests/chrome.json` `"description"` — currently 84 chars in Spanish: `"Bloqueador independiente de anuncios en streams de Twitch mediante intercepción HLS."` — or localize via `_locales` in a future release if desired.)*

**Detailed Description** [REQUIRED]
PurpleNoBreak is a standalone Manifest V3 extension that blocks video advertisements on live Twitch streams by intercepting HLS (.m3u8) playlists and Web Workers without requiring uBlock Origin or a userscript manager.

Key features:
Standalone HLS and Web Worker interception running at document_start on twitch.tv
Automatic switching to clean backup stream player types (embed, popout, autoplay, picture-by-picture-CACHED) with ad-segment filtering as fallback
Live on/off toggle directly from the toolbar popup
Optional in-player notice showing when an ad break is being blocked
Per-channel allowlist ("Allow on this channel") to pause blocking on specific creators
Per-tab and total blocked-ad counters
Built-in Spanish and English interface (auto-detected from browser language, with manual ES/EN toggle)
One-click player reload button and optional F12 debug logging mode

How to use:
1. Install PurpleNoBreak and ensure access to twitch.tv is enabled.
2. Open any live stream on twitch.tv; ad interception runs automatically.
3. Click the PurpleNoBreak toolbar icon to toggle protection, allow ads on the current channel, view block counts, switch language (ES/EN), or reload the player.

Privacy:
PurpleNoBreak does not collect, track, or transmit any user data off your device. Preferences and counters are stored solely in local browser storage.

Support and source code:
https://github.com/AshCrow13/PurpleNoBreak
https://github.com/AshCrow13/PurpleNoBreak/issues

**Category** [REQUIRED]
Productivity

**Single Purpose** [REQUIRED]
Blocks video advertisements on live Twitch streams via HLS playlist interception with per-channel controls.

**Primary Language** [REQUIRED]
English

## Graphics & Assets

| Asset | Dimensions | Status | Filename |
|-------|-----------|--------|----------|
| Store Icon [REQUIRED] | 128×128 PNG | ✅ Ready | `icons/icon-128.png` |
| Screenshot 1 [REQUIRED] | 1280×800 or 640×400 | ⬜ Not created | *(Need 1280×800 capture; `docs/screenshots/***.png` are ~375×667 popup-only)* |
| Screenshot 2 [RECOMMENDED] | 1280×800 or 640×400 | ⬜ Not created | |
| Screenshot 3 [RECOMMENDED] | 1280×800 or 640×400 | ⬜ Not created | |
| Small Promo Tile [RECOMMENDED] | 440×280 | ⬜ Not created | |
| Marquee Promo Tile | 1400×560 | ⬜ Not created | |

### Screenshot Notes
- Capture at `1280×800` (PNG or JPEG without alpha) showing Twitch live playback with the PurpleNoBreak popup open:
  1. Active protection on a live channel (`Protegido` / `Protected` + allowlist toggle + counters).
  2. Blocking an ad break with the in-player notice visible (`Bloqueando anuncio` / `Blocking ad`).
  3. Channel allowlist and ES/EN language switcher.

## Permissions Justification

| Permission | Type | Justification |
|------------|------|---------------|
| `storage` | permissions | Stores user preferences locally in `chrome.storage.local` (protection enabled/disabled, in-player notice toggle, debug logs toggle, ES/EN language preference, per-channel allowlist, and local blocked-ad counter) and stores ephemeral per-tab blocking status in `chrome.storage.session` to update the toolbar badge and popup UI. |
| `*://*.twitch.tv/*` | host_permissions | Required to inject `src/shared.js`, `src/config.js`, `src/main-world.js` (`world: "MAIN"`), and `src/bridge.js` (`world: "ISOLATED"`) on Twitch pages at `document_start` to intercept HLS `.m3u8` playlists and Web Workers for ad blocking, and to read the active Twitch channel URL in the popup for the per-channel allowlist and status display. |

## Privacy & Data Use

### Data Collection

**Does the extension collect user data?** No

All preferences (`enabled`, `showBanner`, `debugLogs`, `allowlist`, `language`, `totalAdsBlocked`) remain strictly on the user's device via `chrome.storage.local`, and per-tab status (`tabStatus_<tabId>`) is kept ephemerally in `chrome.storage.session`. No user data is transmitted to developer servers or third parties.

### Data Use Certification
- [x] Data is NOT sold to third parties
- [x] Data is NOT used for purposes unrelated to the extension's core functionality
- [x] Data is NOT used for creditworthiness or lending purposes

## Privacy Policy

**Privacy Policy URL** [REQUIRED if collecting data, RECOMMENDED otherwise]
`https://github.com/AshCrow13/PurpleNoBreak/blob/main/PRIVACY.md`

*(Verify that this URL is pushed and publicly accessible before submitting to the Chrome Web Store.)*

## Distribution

**Visibility**: Public
**Regions**: All regions
**Pricing**: Free

## Developer Info

**Publisher Name** [REQUIRED]
AshCrow13

**Contact Email** [REQUIRED]
Configured privately in the Chrome Web Store Developer Dashboard (support via https://github.com/AshCrow13/PurpleNoBreak/issues)

**Support URL / Email** [RECOMMENDED]
https://github.com/AshCrow13/PurpleNoBreak/issues

**Homepage URL** [RECOMMENDED]
https://github.com/AshCrow13/PurpleNoBreak

## Version History

| Version | Date | Changes | Status |
|---------|------|---------|--------|
| 0.3.1 | 2026-12-17 | Synchronized extension version across manifests and build artifacts (`purplenobreak-0.3.1-chrome.zip`) | Ready for packaging |
| 0.3.0 | 2026-12-10 | Added Chrome/Chromium MV3 support (`src/service-worker.js`, `manifests/chrome.json`), multi-browser build pipeline (`scripts/build.js`), backup HLS validation fixes, and CWS/privacy documentation | Superseded |

## Review Notes

### Reviewer Notes (for Chrome Web Store Dashboard)
> `src/main-world.js` runs in `world: "MAIN"` on `*://*.twitch.tv/*` and wraps Twitch's own HLS `Blob` Web Worker to intercept `.m3u8` playlist fetches and strip/replace server-side ad segments. `eval(workerString)` inside the wrapped Worker blob only executes the original Twitch worker script fetched synchronously from the page's own `blob:` URL (`*.twitch.tv`) inside the Worker scope; no external or remotely hosted code is downloaded or executed. To test: open any live stream on `https://www.twitch.tv/` and click the PurpleNoBreak toolbar icon to verify status, per-channel allowlist toggle, ES/EN switcher, and ad-block counters.

### Known Issues / Policy Caution
- Chrome Web Store reviewers enforce strict **Remotely Hosted Code** checks on MV3 submissions and may flag `eval(workerString)` in `src/main-world.js` during automated or manual review even though `workerString` only comes from Twitch's own `blob:` URL. Keep the reviewer note above ready when submitting, and verify `web-ext-artifacts/purplenobreak-0.3.1-chrome.zip` does not include dev/doc files.
