/**
 * PurpleNoBreak — Puente ISOLATED world ↔ MAIN world
 * Sincroniza ajustes de storage.local con main-world.js y reenvía
 * el estado de bloqueo hacia background.js y el popup.
 */
(function () {
  'use strict';

  const api = globalThis.browser ?? globalThis.chrome;
  const shared = globalThis.PNB_SHARED || {};

  function getDefaultSettings() {
    if (typeof shared.createContentDefaultSettings === 'function') {
      return shared.createContentDefaultSettings();
    }
    return {
      enabled: true,
      showBanner: true,
      debugLogs: false,
      allowlist: [],
      language: 'auto'
    };
  }

  const normalizeLanguage = typeof shared.normalizeLanguage === 'function'
    ? shared.normalizeLanguage
    : (lang) => ((lang === 'es' || lang === 'en') ? lang : 'auto');

  const normalizeAllowlist = typeof shared.normalizeAllowlist === 'function'
    ? shared.normalizeAllowlist
    : (list) => (Array.isArray(list) ? list.map((ch) => String(ch).toLowerCase()) : []);

  const pendingStatusResolvers = new Set();

  function postToMain(type, payload) {
    window.postMessage({
      source: 'pnb-bridge',
      type,
      payload
    }, window.location.origin);
  }

  function requestStatusFromMain(timeoutMs = 350) {
    return new Promise((resolve) => {
      let settled = false;
      const finish = (status) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        pendingStatusResolvers.delete(finish);
        resolve(status);
      };
      const timer = setTimeout(() => finish(null), timeoutMs);
      pendingStatusResolvers.add(finish);
      postToMain('PNB_GET_STATUS');
    });
  }

  async function syncSettingsToMain() {
    const defaults = getDefaultSettings();
    try {
      const stored = await api.storage.local.get(defaults);
      postToMain('PNB_SET_SETTINGS', {
        enabled: Boolean(stored.enabled),
        showBanner: Boolean(stored.showBanner),
        debugLogs: Boolean(stored.debugLogs),
        allowlist: normalizeAllowlist(stored.allowlist),
        language: normalizeLanguage(stored.language)
      });
    } catch {
      postToMain('PNB_SET_SETTINGS', defaults);
    }
  }

  api.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'local') return;
    const updated = {};
    if (changes.enabled) updated.enabled = Boolean(changes.enabled.newValue);
    if (changes.showBanner) updated.showBanner = Boolean(changes.showBanner.newValue);
    if (changes.debugLogs) updated.debugLogs = Boolean(changes.debugLogs.newValue);
    if (changes.allowlist) updated.allowlist = normalizeAllowlist(changes.allowlist.newValue);
    if (changes.language) updated.language = normalizeLanguage(changes.language.newValue);
    if (Object.keys(updated).length > 0) {
      postToMain('PNB_SET_SETTINGS', updated);
    }
  });

  window.addEventListener('message', (event) => {
    if (event.source !== window || event.origin !== window.location.origin || !event.data || event.data.source !== 'pnb-main') {
      return;
    }
    if (event.data.type === 'PNB_STATUS_UPDATE') {
      const status = event.data.payload;
      if (pendingStatusResolvers.size > 0) {
        for (const finish of Array.from(pendingStatusResolvers)) {
          finish(status);
        }
      }
      try {
        Promise.resolve(api.runtime.sendMessage({
          type: 'TAB_STATUS_UPDATE',
          status
        })).catch(() => {});
      } catch {}
    }
  });

  api.runtime.onMessage.addListener((message, sender, sendResponse) => {
    (async () => {
      try {
        if (!message || !message.type) {
          sendResponse({ ok: false });
          return;
        }
        if (message.type === 'RELOAD_PLAYER') {
          postToMain('PNB_RELOAD_PLAYER');
          sendResponse({ ok: true });
        } else if (message.type === 'REQUEST_STATUS') {
          const status = await requestStatusFromMain();
          sendResponse({ ok: true, status });
        } else {
          sendResponse({ ok: false });
        }
      } catch {
        sendResponse({ ok: false });
      }
    })();
    return true;
  });

  syncSettingsToMain();
})();
