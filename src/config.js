/**
 * PurpleNoBreak — Configuración centralizada
 *
 * Aquí viven todas las constantes que Twitch suele cambiar con el tiempo.
 * Si algún día deja de bloquear anuncios, este es el primer archivo que debes revisar.
 */
(function () {
  'use strict';

  const contentDefaults = globalThis.PNB_SHARED?.createContentDefaultSettings?.() || {
    enabled: true,
    showBanner: true,
    debugLogs: false,
    allowlist: [],
    language: 'auto'
  };

  window.PURPLE_NOBREAK_CONFIG = {
    // Versión interna de compatibilidad con scriptlets tipo vaft
    version: 24,

    // --- Detección e intercepción HLS ---
    // Texto que Twitch inserta en los .m3u8 cuando hay anuncios incrustados (SSAI)
    adSignifier: 'stitched',

    // Client-ID público de la web de Twitch y hash del query PlaybackAccessToken
    clientId: 'kimne78kx3ncx6brgo4mv6wki5h1ko',
    playbackAccessTokenHash: 'ed230aa1e33e07eebb8928504583da78a5173989fadfb1ac94be06a04f3cdbe9',

    // Tipos de reproductor de respaldo en orden de prioridad.
    // Puedes reordenarlos o añadir nuevos (ej. 'picture-by-picture-CACHED').
    backupPlayerTypes: [
      'embed',                     // Calidad fuente (Source)
      'popout',                    // Calidad fuente (Source)
      'autoplay',                  // Calidad 360p (respaldo rápido)
      'picture-by-picture-CACHED'  // Calidad 360p cacheada (último respaldo)
    ],
    fallbackPlayerType: 'embed',
    // Vacío para abrir con el reproductor nativo (evita Error #4000 en Firefox); al detectar anuncio cambia al respaldo
    forceAccessTokenPlayerType: '',

    // --- Estrategia de reproducción y recarga ---
    // Elimina segmentos de anuncio si no se consigue un stream limpio
    isAdStrippingEnabled: true,
    skipPlayerReloadOnHevc: false,
    alwaysReloadPlayerOnAd: false,
    reloadPlayerAfterAd: true,
    playerReloadMinimalRequestsTime: 1500,
    playerReloadMinimalRequestsPlayerIndex: 2, // índice en backupPlayerTypes ('autoplay')

    // --- Mitigación de buffering / congelamiento ---
    playerBufferingFix: true,
    playerBufferingDelay: 600,
    playerBufferingSameStateCount: 3,
    playerBufferingDangerZone: 1,
    playerBufferingDoPlayerReload: false,
    playerBufferingMinRepeatDelay: 8000,
    playerBufferingPrerollCheckEnabled: false,
    playerBufferingPrerollCheckOffset: 5,

    // --- Preferencias por defecto del usuario (sobrescritas por storage.local) ---
    ...contentDefaults
  };
})();
