/**
 * PurpleNoBreak — Background script (MV3 event page)
 * Gestiona valores iniciales de configuración, estado por pestaña y badge del ícono.
 */
(function () {
  'use strict';

  const api = globalThis.browser ?? globalThis.chrome;
  const shared = globalThis.PNB_SHARED || {};

  function getDefaultSettings() {
    if (typeof shared.createDefaultSettings === 'function') {
      return shared.createDefaultSettings();
    }
    return {
      enabled: true,
      showBanner: true,
      debugLogs: false,
      allowlist: [],
      totalAdsBlocked: 0,
      language: 'auto'
    };
  }

  let totalAdsQueue = Promise.resolve();

  function incrementTotalAdsBlocked() {
    totalAdsQueue = totalAdsQueue
      .then(async () => {
        const { totalAdsBlocked } = await api.storage.local.get({ totalAdsBlocked: 0 });
        await api.storage.local.set({ totalAdsBlocked: (Number(totalAdsBlocked) || 0) + 1 });
      })
      .catch(() => {});
    return totalAdsQueue;
  }

  function getTabStorage() {
    return api.storage.session ?? api.storage.local;
  }

  function tabKey(tabId) {
    return `tabStatus_${tabId}`;
  }

  async function updateBadge(tabId, status) {
    if (typeof tabId !== 'number') return;
    try {
      if (status && (status.enabled === false || status.isChannelAllowlisted)) {
        await api.action.setBadgeText({ text: 'OFF', tabId });
        await api.action.setBadgeBackgroundColor({ color: '#666666', tabId });
      } else if (status && status.hasAds) {
        await api.action.setBadgeText({ text: 'AD', tabId });
        await api.action.setBadgeBackgroundColor({ color: '#9146FF', tabId });
      } else {
        await api.action.setBadgeText({ text: '', tabId });
      }
    } catch {
      // La pestaña pudo haberse cerrado
    }
  }

  api.runtime.onInstalled.addListener(async () => {
    try {
      const defaults = getDefaultSettings();
      const current = await api.storage.local.get(Object.keys(defaults));
      const toSet = {};
      for (const [key, val] of Object.entries(defaults)) {
        if (typeof current[key] === 'undefined') {
          toSet[key] = val;
        }
      }
      if (Object.keys(toSet).length > 0) {
        await api.storage.local.set(toSet);
      }
    } catch {
      // Ignorar errores de inicialización de storage
    }
  });

  api.runtime.onMessage.addListener((message, sender, sendResponse) => {
    (async () => {
      try {
        if (!message || !message.type) {
          sendResponse({ ok: false });
          return;
        }

        if (message.type === 'TAB_STATUS_UPDATE') {
          const tabId = sender?.tab?.id;
          if (typeof tabId === 'number') {
            const store = getTabStorage();
            await store.set({ [tabKey(tabId)]: message.status });
            await updateBadge(tabId, message.status);
          }
          if (message.status?.adBlockIncrement) {
            await incrementTotalAdsBlocked();
          }
          sendResponse({ ok: true });
        } else if (message.type === 'GET_TAB_STATUS') {
          const tabId = message.tabId;
          if (typeof tabId !== 'number') {
            sendResponse({ status: null });
            return;
          }
          const store = getTabStorage();
          const result = await store.get(tabKey(tabId));
          sendResponse({ status: result[tabKey(tabId)] || null });
        } else {
          sendResponse({ ok: false });
        }
      } catch {
        sendResponse({ ok: false });
      }
    })();
    return true;
  });

  api.tabs.onRemoved.addListener(async (tabId) => {
    try {
      const store = getTabStorage();
      await store.remove(tabKey(tabId));
    } catch {
      // Ignorar errores de limpieza
    }
  });
})();
