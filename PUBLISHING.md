# Empaquetar y publicar PurpleNoBreak (Firefox AMO & Chrome Web Store)

## 1. Validar y empaquetar localmente

Con Node.js instalado, ejecuta dentro de la carpeta del proyecto:

```bash
npm run check          # Verifica la sintaxis de todos los archivos JS (Firefox, Chrome y build)
npm run build          # Genera dist/firefox/, dist/chrome/ y ambos .zip en web-ext-artifacts/
npm run build:firefox  # Solo Firefox (dist/firefox/ + purplenobreak-<version>-firefox.zip)
npm run build:chrome   # Solo Chrome  (dist/chrome/  + purplenobreak-<version>-chrome.zip)
npm run lint           # Valida dist/firefox/ con web-ext lint
```

Los paquetes generados quedan en:
- **Firefox:** `web-ext-artifacts/purplenobreak-<version>-firefox.zip` (y carpeta `dist/firefox/`)
- **Chrome / Chromium:** `web-ext-artifacts/purplenobreak-<version>-chrome.zip` (y carpeta `dist/chrome/`)

---

## 2. Subir a Firefox Add-ons (AMO)

Entra a [addons.mozilla.org/developers](https://addons.mozilla.org/developers/) y sube `web-ext-artifacts/purplenobreak-<version>-firefox.zip`:

- **On your own (Unlisted / No listada)**: Mozilla firma automáticamente el `.xpi` en pocos minutos. Puedes instalar ese `.xpi` de forma permanente en Firefox o adjuntarlo a un **Release** en GitHub.
- **On this site (Listed / Tienda pública)**: pasa por revisión humana para aparecer en el catálogo público de Firefox Add-ons. Si ya la habías subido como *Unlisted*, puedes cambiar la distribución a **On this site** desde *Upload New Version → Change distribution* manteniendo el mismo `browser_specific_settings.gecko.id` y subiendo la versión.

### Texto sugerido para *Notes to Reviewer* (AMO)

El validador automático de AMO puede marcar una advertencia por `eval(workerString)` en `src/main-world.js`. Incluye esta nota para el revisor:

> `src/main-world.js` wraps Twitch's own HLS `Blob` Web Worker (`*.twitch.tv`) to intercept `.m3u8` playlist fetches and strip/replace server-side ad segments. `eval(workerString)` only executes the original Twitch worker script fetched from the page's own `blob:` URL inside the wrapped Worker scope; no external or remote code is loaded or executed. To test: open any live stream on `https://www.twitch.tv/` and click the PurpleNoBreak toolbar icon to verify status, channel allowlist toggle, and ad-block counters.

---

## 3. Instalar o publicar en Chrome / Chromium

### Instalación local / pruebas (sin tienda)
1. Ejecuta `npm run build:chrome`.
2. Abre `chrome://extensions` (o `edge://extensions`, `brave://extensions`).
3. Activa **Modo de desarrollador** (*Developer mode*).
4. Haz clic en **Cargar descomprimida** (*Load unpacked*) y selecciona la carpeta `dist/chrome/`.

### Publicar en Chrome Web Store (CWS)
1. Revisa [`CHROMEWEBSTORE.md`](CHROMEWEBSTORE.md) — contiene todos los textos de la ficha, justificación de permisos (`storage` y `*://*.twitch.tv/*`), declaración de privacidad y notas para revisores.
2. Verifica que [`PRIVACY.md`](PRIVACY.md) esté publicado en la rama principal de GitHub antes de enviar la revisión.
3. Añade capturas de pantalla de `1280×800` (el icono `icons/icon-128.png` ya cumple `128×128`).
4. Sube `web-ext-artifacts/purplenobreak-<version>-chrome.zip` en el [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole).
