/**
 * PurpleNoBreak — Lógica del Popup
 */
(function () {
  'use strict';

  const api = globalThis.browser ?? globalThis.chrome;
  const DEFAULT_SETTINGS = {
    enabled: true,
    showBanner: true,
    debugLogs: false
  };

  const toggleEnabled = document.getElementById('toggleEnabled');
  const toggleBanner = document.getElementById('toggleBanner');
  const toggleDebug = document.getElementById('toggleDebug');
  const btnReload = document.getElementById('btnReload');
  const statusDot = document.getElementById('statusDot');
  const statusPill = document.getElementById('statusPill');
  const feedbackText = document.getElementById('feedbackText');

  let activeTabId = null;
  let isTwitchTab = false;

  function renderStatus(enabled, tabStatus) {
    statusDot.className = 'dot';
    statusPill.className = 'status-pill';

    if (!enabled) {
      statusDot.classList.add('disabled');
      statusPill.classList.add('disabled');
      statusPill.textContent = 'Pausado';
      return;
    }

    if (!isTwitchTab) {
      statusPill.textContent = 'Fuera de Twitch';
      return;
    }

    if (tabStatus && tabStatus.hasAds) {
      statusDot.classList.add('blocking');
      statusPill.classList.add('blocking');
      statusPill.textContent = tabStatus.activeBackupPlayerType
        ? `Bloqueando (${tabStatus.activeBackupPlayerType})`
        : 'Bloqueando ad';
      return;
    }

    statusDot.classList.add('active');
    statusPill.classList.add('active');
    statusPill.textContent = 'Protegido';
  }

  async function init() {
    const settings = await api.storage.local.get(DEFAULT_SETTINGS);
    toggleEnabled.checked = Boolean(settings.enabled);
    toggleBanner.checked = Boolean(settings.showBanner);
    toggleDebug.checked = Boolean(settings.debugLogs);

    const tabs = await api.tabs.query({ active: true, currentWindow: true });
    const currentTab = tabs && tabs[0];
    if (currentTab) {
      activeTabId = currentTab.id;
      try {
        const url = new URL(currentTab.url || '');
        isTwitchTab = /(^|\.)twitch\.tv$/.test(url.hostname);
      } catch {
        isTwitchTab = false;
      }
    }

    btnReload.disabled = !isTwitchTab;

    let tabStatus = null;
    if (isTwitchTab && activeTabId !== null) {
      try {
        const res = await api.runtime.sendMessage({
          type: 'GET_TAB_STATUS',
          tabId: activeTabId
        });
        tabStatus = res?.status || null;
      } catch {
        tabStatus = null;
      }
    }

    renderStatus(toggleEnabled.checked, tabStatus);
  }

  toggleEnabled.addEventListener('change', async () => {
    const enabled = toggleEnabled.checked;
    await api.storage.local.set({ enabled });
    renderStatus(enabled, null);
  });

  toggleBanner.addEventListener('change', async () => {
    await api.storage.local.set({ showBanner: toggleBanner.checked });
  });

  toggleDebug.addEventListener('change', async () => {
    await api.storage.local.set({ debugLogs: toggleDebug.checked });
  });

  btnReload.addEventListener('click', async () => {
    if (!isTwitchTab || activeTabId === null) return;
    try {
      await api.tabs.sendMessage(activeTabId, { type: 'RELOAD_PLAYER' });
      feedbackText.textContent = 'Reproductor recargado.';
    } catch {
      feedbackText.textContent = 'Recarga la pestaña de Twitch para aplicar.';
    }
    setTimeout(() => {
      feedbackText.textContent = '';
    }, 2500);
  });

  init();
})();
