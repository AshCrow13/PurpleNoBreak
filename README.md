# PurpleNoBreak

[English](README.en.md) · [Política de privacidad](PRIVACY.md)

Extensión independiente (Manifest V3) para **Firefox** y **Chrome / Chromium** que bloquea anuncios en streams en vivo de Twitch mediante intercepción de playlists HLS (`.m3u8`) y Web Workers, basada en la estrategia `vaft` de `TwitchAdSolutions`.

## Características

- **Independiente**: no requiere uBlock Origin ni gestores de userscripts.
- **Multi-navegador (MV3)**: compatible con **Firefox 128+** y navegadores basados en **Chromium 111+** (Chrome, Edge, Brave, Opera) desde un mismo código fuente.
- **Motor `vaft` modularizado**: intercepta `window.Worker` y `fetch` en `document_start` (`world: "MAIN"`) para solicitar streams limpios (`embed` → `popout` → `autoplay` → `picture-by-picture-CACHED`) y filtrar segmentos de anuncios como último respaldo.
- **Control desde el popup**: interruptor on/off en vivo, toggle del aviso en el reproductor, botón para permitir anuncios en el canal actual (*Permitir en este canal*), contadores de bloqueos en la pestaña y totales, selector de idioma (**ES / EN**) para el popup y el aviso en pantalla, botón para recargar el reproductor y modo **Logs de depuración** para diagnosticar cambios de Twitch.
- **Sin telemetría**: no recopila ni envía datos del usuario (ver [`PRIVACY.md`](PRIVACY.md)).

## Capturas

| En un canal de Twitch | En Twitch | Fuera de Twitch |
| :---: | :---: | :---: |
| ![Popup en un canal de Twitch](docs/screenshots/PNB-EnCanalES.png) | ![Popup en Twitch](docs/screenshots/PNB-EnTwitchES.png) | ![Popup fuera de Twitch](docs/screenshots/PNB-NoTwitchES.png) |

## Instalación en Firefox (Desktop 128+)

1. Descarga el archivo `.xpi` firmado desde la [última versión en Releases](https://github.com/AshCrow13/PurpleNoBreak/releases/latest).
2. Arrástralo a una ventana de Firefox (o ábrelo desde `about:addons` → ícono de engranaje → **Instalar complemento desde archivo...**).
3. Acepta los permisos para `twitch.tv` y listo: quedará instalada de forma permanente.

### Modo desarrollo en Firefox (temporal)

1. Abre Firefox y entra a `about:debugging#/runtime/this-firefox`.
2. Haz clic en **Cargar complemento temporal...** (*Load Temporary Add-on...*).
3. Selecciona el archivo `manifest.json` en la raíz del proyecto (o ejecuta `npm run build:firefox` y carga `dist/firefox/manifest.json`).
4. Abre cualquier stream en `twitch.tv` y haz clic en el ícono de **PurpleNoBreak** para ver el estado o activar logs.

## Instalación en Chrome / Chromium (Chrome 111+, Edge, Brave, Opera)

1. Descarga y descomprime `purplenobreak-*-chrome.zip` desde [Releases](https://github.com/AshCrow13/PurpleNoBreak/releases/latest), o genera el paquete localmente con:
   ```bash
   npm run build:chrome
   ```
   Esto creará la carpeta lista para usar en `dist/chrome/`.
2. Abre `chrome://extensions` (o la página de extensiones de tu navegador Chromium).
3. Activa **Modo de desarrollador** (*Developer mode*).
4. Haz clic en **Cargar descomprimida** (*Load unpacked*) y selecciona la carpeta `dist/chrome/` (o la carpeta descomprimida del `.zip`).
5. Abre cualquier stream en `twitch.tv` y haz clic en el ícono de **PurpleNoBreak**.

> **Importante si usabas `TwitchAdSolutions` en uBlock Origin:** puedes seguir usando uBlock Origin para el resto de internet, pero elimina `twitch.tv##+js(twitch-videoad)` de **Mis filtros** y devuelve `userResourcesLocation` a `unset` para que no compitan dos hooks sobre `window.Worker`.

## Licencia y créditos

- Licencia **MIT** — Copyright (c) 2026 [AshCrow13](https://github.com/AshCrow13) (ver [`LICENSE`](LICENSE)).
- Motor de intercepción HLS basado en [`vaft`](https://github.com/pixeltris/TwitchAdSolutions) de **TwitchAdSolutions Contributors** (MIT).
