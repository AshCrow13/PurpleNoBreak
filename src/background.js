/**
 * PurpleNoBreak — Background script (MV3 event page)
 * Gestiona valores iniciales de configuración, estado por pestaña y badge del ícono.
 */
(function () {
  'use strict';

  const api = globalThis.browser ?? globalThis.chrome;
  const DEFAULT_SETTINGS = {
    enabled: true,
    showBanner: true,
    debugLogs: false,
    allowlist: [],
    totalAdsBlocked: 0,
    language: 'auto'
  };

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
    const current = await api.storage.local.get(Object.keys(DEFAULT_SETTINGS));
    const toSet = {};
    for (const [key, val] of Object.entries(DEFAULT_SETTINGS)) {
      if (typeof current[key] === 'undefined') {
        toSet[key] = val;
      }
    }
    if (Object.keys(toSet).length > 0) {
      await api.storage.local.set(toSet);
    }
  });

  api.runtime.onMessage.addListener((message, sender, sendResponse) => {
    (async () => {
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
          const { totalAdsBlocked } = await api.storage.local.get({ totalAdsBlocked: 0 });
          await api.storage.local.set({ totalAdsBlocked: (Number(totalAdsBlocked) || 0) + 1 });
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
