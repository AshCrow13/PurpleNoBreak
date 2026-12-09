/**
 * PurpleNoBreak — Puente ISOLATED world ↔ MAIN world
 * Sincroniza ajustes de storage.local con main-world.js y reenvía
 * el estado de bloqueo hacia background.js y el popup.
 */
(function () {
  'use strict';

  const api = globalThis.browser ?? globalThis.chrome;
  const DEFAULT_SETTINGS = {
    enabled: true,
    showBanner: true,
    debugLogs: false
  };

  function postToMain(type, payload) {
    window.postMessage({
      source: 'pnb-bridge',
      type,
      payload
    }, '*');
  }

  async function syncSettingsToMain() {
    try {
      const stored = await api.storage.local.get(DEFAULT_SETTINGS);
      postToMain('PNB_SET_SETTINGS', {
        enabled: Boolean(stored.enabled),
        showBanner: Boolean(stored.showBanner),
        debugLogs: Boolean(stored.debugLogs)
      });
    } catch {
      postToMain('PNB_SET_SETTINGS', DEFAULT_SETTINGS);
    }
  }

  api.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'local') return;
    const updated = {};
    if (changes.enabled) updated.enabled = Boolean(changes.enabled.newValue);
    if (changes.showBanner) updated.showBanner = Boolean(changes.showBanner.newValue);
    if (changes.debugLogs) updated.debugLogs = Boolean(changes.debugLogs.newValue);
    if (Object.keys(updated).length > 0) {
      postToMain('PNB_SET_SETTINGS', updated);
    }
  });

  window.addEventListener('message', (event) => {
    if (event.source !== window || !event.data || event.data.source !== 'pnb-main') {
      return;
    }
    if (event.data.type === 'PNB_STATUS_UPDATE') {
      api.runtime.sendMessage({
        type: 'TAB_STATUS_UPDATE',
        status: event.data.payload
      }).catch(() => {});
    }
  });

  api.runtime.onMessage.addListener((message, sender, sendResponse) => {
    (async () => {
      if (!message || !message.type) {
        sendResponse({ ok: false });
        return;
      }
      if (message.type === 'RELOAD_PLAYER') {
        postToMain('PNB_RELOAD_PLAYER');
        sendResponse({ ok: true });
      } else if (message.type === 'REQUEST_STATUS') {
        postToMain('PNB_GET_STATUS');
        sendResponse({ ok: true });
      } else {
        sendResponse({ ok: false });
      }
    })();
    return true;
  });

  syncSettingsToMain();
})();
