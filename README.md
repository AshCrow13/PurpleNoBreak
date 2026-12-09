# PurpleNoBreak

Extensión independiente (Manifest V3) para **Firefox** que bloquea anuncios en streams en vivo de Twitch mediante intercepción de playlists HLS (`.m3u8`) y Web Workers, basada en la estrategia `vaft` de `TwitchAdSolutions`.

## Características

- **Independiente**: no requiere uBlock Origin ni gestores de userscripts.
- **Motor `vaft` modularizado**: intercepta `window.Worker` y `fetch` en `document_start` (`world: "MAIN"`) para solicitar streams limpios (`embed` → `popout` → `autoplay` → `picture-by-picture-CACHED`) y filtrar segmentos de anuncios como último respaldo.
- **Control desde el popup**: interruptor on/off en vivo, toggle del aviso en el reproductor, botón para recargar el reproductor y modo **Logs de depuración** para diagnosticar cambios de Twitch.
- **Sin telemetría**: no recopila ni envía datos del usuario (`data_collection_permissions: none`).

## Instalación en Firefox (modo desarrollo / temporal)

1. Abre Firefox y entra a `about:debugging#/runtime/this-firefox`.
2. Haz clic en **Cargar complemento temporal...** (*Load Temporary Add-on...*).
3. Selecciona el archivo `manifest.json` dentro de la carpeta del proyecto.
4. Abre cualquier stream en `twitch.tv` y haz clic en el ícono de **PurpleNoBreak** para ver el estado o activar logs.

> **Importante si usabas `TwitchAdSolutions` en uBlock Origin:** puedes seguir usando uBlock Origin para el resto de internet, pero elimina `twitch.tv##+js(twitch-videoad)` de **Mis filtros** y devuelve `userResourcesLocation` a `unset` para que no compitan dos hooks sobre `window.Worker`.

## Empaquetar y publicar en Firefox Add-ons (AMO)

Con Node.js instalado puedes validar y generar el `.zip` listo para subir a [addons.mozilla.org/developers](https://addons.mozilla.org/developers/):

```bash
npm run check   # Verifica sintaxis JS
npm run lint    # Valida manifest y archivos con web-ext
npm run build   # Genera el .zip en web-ext-artifacts/
```

En AMO puedes elegir:
- **On your own (Unlisted / No listada)**: Mozilla firma automáticamente el `.xpi` en minutos para instalarlo de forma permanente en Firefox o distribuirlo en **GitHub Releases**.
- **On this site (Listed / Tienda pública)**: pasa por revisión para aparecer en el catálogo oficial de Firefox.

### Texto sugerido para *Notes to Reviewer* en AMO

El validador automático marcará una advertencia por `eval(workerString)` en `src/main-world.js`. Puedes incluir esta nota para el revisor:

> `src/main-world.js` wraps Twitch's own HLS `Blob` Web Worker (`*.twitch.tv`) to intercept `.m3u8` playlist fetches and strip/replace server-side ad segments. `eval(workerString)` only executes the original Twitch worker script fetched from the page's own `blob:` URL inside the wrapped Worker scope; no external or remote code is loaded or executed.

## Guía de mantenimiento (cuando Twitch cambie algo)

Casi todos los parámetros volátiles están centralizados en [`src/config.js`](src/config.js):

- **`adSignifier`**: marcador que Twitch inserta en los `.m3u8` durante anuncios (actualmente `'stitched'`).
- **`backupPlayerTypes`**: lista en orden de prioridad de tipos de reproductor alternativos (`['embed', 'popout', 'autoplay', 'picture-by-picture-CACHED']`).
- **`clientId` y `playbackAccessTokenHash`**: credenciales públicas de GraphQL (`gql.twitch.tv/gql`) para pedir tokens de respaldo.
- **Logs de depuración**: actívalos desde el popup y abre la consola (`F12`) en Twitch para ver mensajes `[PurpleNoBreak]` con el resultado de cada `playerType`.

## Adaptación futura a Chrome / Brave / Edge

El código ya usa Manifest V3, `"world": "MAIN"` y la API `chrome.*`. Para portarla a navegadores Chromium, cambia `"background": { "scripts": ["src/background.js"] }` por `"background": { "service_worker": "src/background.js" }` en `manifest.json` (y quita `browser_specific_settings` si la publicas en Chrome Web Store).

## Licencia y créditos

- Licencia **MIT** — Copyright (c) 2026 [AshCrow13](https://github.com/AshCrow13) (ver [`LICENSE`](LICENSE)).
- Motor de intercepción HLS basado en [`vaft`](https://github.com/pixeltris/TwitchAdSolutions) de **TwitchAdSolutions Contributors** (MIT).
