/**
 * PurpleNoBreak — Utilidades y valores por defecto compartidos
 * Disponible en background, content scripts (ISOLATED/MAIN) y popup.
 */
(function () {
  'use strict';

  const TWITCH_ORIGINS = Object.freeze(['*://*.twitch.tv/*']);

  const DEFAULT_SETTINGS = Object.freeze({
    enabled: true,
    showBanner: true,
    debugLogs: false,
    allowlist: Object.freeze([]),
    totalAdsBlocked: 0,
    language: 'auto'
  });

  const RESERVED_TWITCH_PATHS = new Set([
    'directory', 'downloads', 'jobs', 'p', 'payments', 'products', 'search',
    'settings', 'subscriptions', 'team', 'turbo', 'u', 'videos', 'wallet',
    'inventory', 'drops', 'friends', 'messages', 'following', 'schedule',
    'about', 'clips'
  ]);

  function createDefaultSettings() {
    return {
      enabled: DEFAULT_SETTINGS.enabled,
      showBanner: DEFAULT_SETTINGS.showBanner,
      debugLogs: DEFAULT_SETTINGS.debugLogs,
      allowlist: [],
      totalAdsBlocked: DEFAULT_SETTINGS.totalAdsBlocked,
      language: DEFAULT_SETTINGS.language
    };
  }

  function createContentDefaultSettings() {
    return {
      enabled: DEFAULT_SETTINGS.enabled,
      showBanner: DEFAULT_SETTINGS.showBanner,
      debugLogs: DEFAULT_SETTINGS.debugLogs,
      allowlist: [],
      language: DEFAULT_SETTINGS.language
    };
  }

  function isTwitchHostname(hostname) {
    return /(^|\.)twitch\.tv$/.test(String(hostname || ''));
  }

  function normalizeLanguage(lang) {
    return (lang === 'es' || lang === 'en') ? lang : 'auto';
  }

  function normalizeAllowlist(list) {
    return Array.isArray(list) ? list.map((ch) => String(ch).toLowerCase()) : [];
  }

  function resolveLanguage(lang, uiLang) {
    if (lang === 'es' || lang === 'en') return lang;
    const candidate = uiLang || (typeof navigator !== 'undefined' && navigator.language) || 'es';
    return String(candidate).toLowerCase().startsWith('es') ? 'es' : 'en';
  }

  function extractChannelFromUrl(urlStr) {
    try {
      const url = new URL(urlStr || '');
      if (!isTwitchHostname(url.hostname)) return null;
      const segments = url.pathname.split('/').filter(Boolean);
      if (segments.length === 0) return null;
      let candidate = null;
      if ((segments[0] === 'popout' || segments[0] === 'moderator') && segments[1]) {
        candidate = segments[1];
      } else if (!RESERVED_TWITCH_PATHS.has(segments[0].toLowerCase())) {
        candidate = segments[0];
      }
      if (candidate && /^[a-z0-9_]{1,25}$/i.test(candidate)) {
        return candidate.toLowerCase();
      }
    } catch {}
    return null;
  }

  globalThis.PNB_SHARED = Object.freeze({
    TWITCH_ORIGINS,
    DEFAULT_SETTINGS,
    RESERVED_TWITCH_PATHS,
    createDefaultSettings,
    createContentDefaultSettings,
    isTwitchHostname,
    normalizeLanguage,
    normalizeAllowlist,
    resolveLanguage,
    extractChannelFromUrl
  });
})();
