# Privacy Policy / Política de Privacidad — PurpleNoBreak

Last updated / Última actualización: 2026-12-10

---

## English

### Overview

PurpleNoBreak does **not** collect, store, sell, share, or transmit any personal data, authentication credentials, or browsing history off your device.

### Data Stored Locally on Your Device

PurpleNoBreak only uses your browser's built-in extension storage (`storage.local` and `storage.session`) to keep your preferences and local runtime state on your own device:

- **`storage.local`**: Protection on/off state (`enabled`), in-player notice preference (`showBanner`), debug logging toggle (`debugLogs`), interface language (`language`), your per-channel allowlist (`allowlist`), and a local numeric count of blocked ad breaks (`totalAdsBlocked`).
- **`storage.session`**: Ephemeral per-tab player/ad-blocking state (`tabStatus_<tabId>`) used to update the toolbar badge and popup status while a Twitch tab is open; automatically cleared when tabs or the browser close.

### Network Requests and Third-Party Services

- PurpleNoBreak does **not** send any data to developer servers, analytics providers, or third-party trackers.
- It does **not** use cookies or external scripts.
- All ad interception happens locally inside your browser on `*.twitch.tv` by switching Twitch's own HLS playback requests to clean stream player types.

### User Control and Deletion

You can clear all locally stored extension data at any time by uninstalling PurpleNoBreak or clearing extension storage in your browser settings.

### Contact

For privacy questions or reports, please open an issue at:
https://github.com/AshCrow13/PurpleNoBreak/issues

---

## Español

### Resumen

PurpleNoBreak **no** recopila, almacena, vende, comparte ni transmite datos personales, credenciales de inicio de sesión ni historial de navegación fuera de tu dispositivo.

### Datos almacenados localmente en tu dispositivo

PurpleNoBreak únicamente utiliza el almacenamiento interno del navegador (`storage.local` y `storage.session`) para guardar tus preferencias y el estado temporal de la pestaña en tu propio equipo:

- **`storage.local`**: Estado de protección activa (`enabled`), aviso en el reproductor (`showBanner`), modo de logs (`debugLogs`), idioma elegido (`language`), lista de canales permitidos (`allowlist`) y el contador numérico local de bloqueos (`totalAdsBlocked`).
- **`storage.session`**: Estado efímero por pestaña (`tabStatus_<tabId>`) para mostrar el badge y la información del popup mientras navegas en Twitch; se elimina automáticamente al cerrar la pestaña o el navegador.

### Red y servicios de terceros

- PurpleNoBreak **no** envía datos a servidores del desarrollador, servicios de analítica ni rastreadores de terceros.
- **No** utiliza cookies ni scripts remotos.
- Toda la intercepción de anuncios se ejecuta localmente en tu navegador dentro de `*.twitch.tv`.

### Control y eliminación de datos

Puedes borrar todos los datos locales en cualquier momento desinstalando PurpleNoBreak o limpiando el almacenamiento de la extensión desde la configuración de tu navegador.

### Contacto

Para consultas de privacidad, abre un issue en:
https://github.com/AshCrow13/PurpleNoBreak/issues
