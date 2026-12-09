# Empaquetar y publicar PurpleNoBreak en Firefox Add-ons (AMO)

## 1. Validar y empaquetar localmente

Con Node.js instalado, ejecuta dentro de la carpeta del proyecto:

```bash
npm run check   # Verifica la sintaxis de todos los archivos JS
npm run lint    # Valida manifest.json y archivos con web-ext
npm run build   # Genera el .zip listo para subir en web-ext-artifacts/
```

## 2. Subir a Firefox Add-ons (AMO)

Entra a [addons.mozilla.org/developers](https://addons.mozilla.org/developers/) y sube el `.zip` generado en `web-ext-artifacts/`:

- **On your own (Unlisted / No listada)**: Mozilla firma automáticamente el `.xpi` en pocos minutos. Puedes instalar ese `.xpi` de forma permanente en Firefox o adjuntarlo a un **Release** en GitHub.
- **On this site (Listed / Tienda pública)**: pasa por revisión humana para aparecer en el catálogo público de Firefox Add-ons. Si ya la habías subido como *Unlisted*, puedes cambiar la distribución a **On this site** desde *Upload New Version → Change distribution* manteniendo el mismo `browser_specific_settings.gecko.id` y subiendo la versión.

## 3. Texto sugerido para *Notes to Reviewer*

El validador automático de AMO marcará una advertencia por `eval(workerString)` en `src/main-world.js`. Incluye esta nota para el revisor:

> `src/main-world.js` wraps Twitch's own HLS `Blob` Web Worker (`*.twitch.tv`) to intercept `.m3u8` playlist fetches and strip/replace server-side ad segments. `eval(workerString)` only executes the original Twitch worker script fetched from the page's own `blob:` URL inside the wrapped Worker scope; no external or remote code is loaded or executed. To test: open any live stream on `https://www.twitch.tv/` and click the PurpleNoBreak toolbar icon to verify status, channel allowlist toggle, and ad-block counters.
