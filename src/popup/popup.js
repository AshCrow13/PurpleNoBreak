/**
 * PurpleNoBreak — Lógica del Popup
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

  const TRANSLATIONS = {
    es: {
      statTabLabel: 'En esta pestaña',
      statTotalLabel: 'Total bloqueados',
      labelEnabled: 'Protección activa',
      descEnabled: 'Intercepta y reemplaza anuncios HLS',
      labelBanner: 'Aviso en el reproductor',
      descBanner: 'Muestra una etiqueta al bloquear',
      labelDebug: 'Logs de depuración',
      descDebug: 'Imprime eventos en la consola F12',
      labelLanguage: 'Idioma',
      descLanguage: 'Interfaz y aviso en pantalla',
      labelAllowlist: 'Permitir en este canal',
      allowlistDesc: (ch) => `Pausar bloqueo en ${ch}`,
      btnReload: 'Recargar reproductor',
      footerEngine: 'Motor: vaft (embed → popout → autoplay → pbp)',
      footerReport: 'Reportar fallo',
      statusPaused: 'Pausado',
      statusOutside: 'Fuera de Twitch',
      statusAllowlisted: 'Permitido en canal',
      statusBlocking: (type) => (type ? `Bloqueando (${type})` : 'Bloqueando ad'),
      statusProtected: 'Protegido',
      feedbackAllowlisted: (ch) => `Bloqueo pausado en ${ch}.`,
      feedbackUnallowlisted: (ch) => `Bloqueo activado en ${ch}.`,
      feedbackReloaded: 'Reproductor recargado.',
      feedbackReloadTab: 'Recarga la pestaña de Twitch para aplicar.'
    },
    en: {
      statTabLabel: 'This tab',
      statTotalLabel: 'Total blocked',
      labelEnabled: 'Active protection',
      descEnabled: 'Intercepts and replaces HLS ads',
      labelBanner: 'In-player notice',
      descBanner: 'Shows a badge when blocking ads',
      labelDebug: 'Debug logs',
      descDebug: 'Prints events to the F12 console',
      labelLanguage: 'Language',
      descLanguage: 'Popup and in-player notice',
      labelAllowlist: 'Allow on this channel',
      allowlistDesc: (ch) => `Pause blocking on ${ch}`,
      btnReload: 'Reload player',
      footerEngine: 'Engine: vaft (embed → popout → autoplay → pbp)',
      footerReport: 'Report issue',
      statusPaused: 'Paused',
      statusOutside: 'Outside Twitch',
      statusAllowlisted: 'Allowed on channel',
      statusBlocking: (type) => (type ? `Blocking (${type})` : 'Blocking ad'),
      statusProtected: 'Protected',
      feedbackAllowlisted: (ch) => `Blocking paused on ${ch}.`,
      feedbackUnallowlisted: (ch) => `Blocking enabled on ${ch}.`,
      feedbackReloaded: 'Player reloaded.',
      feedbackReloadTab: 'Reload the Twitch tab to apply.'
    }
  };

  const RESERVED_TWITCH_PATHS = new Set([
    'directory', 'downloads', 'jobs', 'p', 'payments', 'products', 'search',
    'settings', 'subscriptions', 'team', 'turbo', 'u', 'videos', 'wallet',
    'inventory', 'drops', 'friends', 'messages', 'following', 'schedule',
    'about', 'clips'
  ]);

  const toggleEnabled = document.getElementById('toggleEnabled');
  const toggleBanner = document.getElementById('toggleBanner');
  const toggleDebug = document.getElementById('toggleDebug');
  const toggleAllowlist = document.getElementById('toggleAllowlist');
  const allowlistRow = document.getElementById('allowlistRow');
  const allowlistChannelDesc = document.getElementById('allowlistChannelDesc');
  const btnReload = document.getElementById('btnReload');
  const statusDot = document.getElementById('statusDot');
  const statusPill = document.getElementById('statusPill');
  const feedbackText = document.getElementById('feedbackText');
  const versionText = document.getElementById('versionText');
  const statTabBlocked = document.getElementById('statTabBlocked');
  const statTotalBlocked = document.getElementById('statTotalBlocked');
  const statTabLabel = document.getElementById('statTabLabel');
  const statTotalLabel = document.getElementById('statTotalLabel');
  const labelEnabled = document.getElementById('labelEnabled');
  const descEnabled = document.getElementById('descEnabled');
  const labelBanner = document.getElementById('labelBanner');
  const descBanner = document.getElementById('descBanner');
  const labelDebug = document.getElementById('labelDebug');
  const descDebug = document.getElementById('descDebug');
  const labelLanguage = document.getElementById('labelLanguage');
  const descLanguage = document.getElementById('descLanguage');
  const labelAllowlist = document.getElementById('labelAllowlist');
  const footerEngine = document.getElementById('footerEngine');
  const footerReport = document.getElementById('footerReport');
  const btnLangEs = document.getElementById('btnLangEs');
  const btnLangEn = document.getElementById('btnLangEn');

  let activeTabId = null;
  let isTwitchTab = false;
  let currentChannel = null;
  let allowlist = [];
  let lastTabStatus = null;
  let feedbackTimer = null;
  let currentLang = 'es';

  function resolveLanguage(lang) {
    if (lang === 'es' || lang === 'en') return lang;
    const uiLang = (api.i18n?.getUILanguage?.() || navigator.language || 'es').toLowerCase();
    return uiLang.startsWith('es') ? 'es' : 'en';
  }

  function t() {
    return TRANSLATIONS[currentLang] || TRANSLATIONS.es;
  }

  function applyLanguage(lang) {
    currentLang = resolveLanguage(lang);
    document.documentElement.lang = currentLang;
    const strings = t();

    statTabLabel.textContent = strings.statTabLabel;
    statTotalLabel.textContent = strings.statTotalLabel;
    labelEnabled.textContent = strings.labelEnabled;
    descEnabled.textContent = strings.descEnabled;
    labelBanner.textContent = strings.labelBanner;
    descBanner.textContent = strings.descBanner;
    labelDebug.textContent = strings.labelDebug;
    descDebug.textContent = strings.descDebug;
    labelLanguage.textContent = strings.labelLanguage;
    descLanguage.textContent = strings.descLanguage;
    labelAllowlist.textContent = strings.labelAllowlist;
    btnReload.textContent = strings.btnReload;
    footerEngine.textContent = strings.footerEngine;
    footerReport.textContent = strings.footerReport;

    if (currentChannel) {
      allowlistChannelDesc.textContent = strings.allowlistDesc(currentChannel);
    }

    btnLangEs.classList.toggle('active', currentLang === 'es');
    btnLangEn.classList.toggle('active', currentLang === 'en');
    renderStatus(toggleEnabled.checked, lastTabStatus);
  }

  function extractChannelFromUrl(urlStr) {
    try {
      const url = new URL(urlStr || '');
      if (!/(^|\.)twitch\.tv$/.test(url.hostname)) return null;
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

  function showFeedback(text) {
    if (feedbackTimer) {
      clearTimeout(feedbackTimer);
    }
    feedbackText.textContent = text;
    feedbackTimer = setTimeout(() => {
      feedbackText.textContent = '';
      feedbackTimer = null;
    }, 2500);
  }

  function renderStatus(enabled, tabStatus) {
    const strings = t();
    statusDot.className = 'dot';
    statusPill.className = 'status-pill';

    if (!enabled) {
      statusDot.classList.add('disabled');
      statusPill.classList.add('disabled');
      statusPill.textContent = strings.statusPaused;
      return;
    }

    if (!isTwitchTab) {
      statusPill.textContent = strings.statusOutside;
      return;
    }

    if (currentChannel && allowlist.includes(currentChannel)) {
      statusDot.classList.add('allowlisted');
      statusPill.classList.add('allowlisted');
      statusPill.textContent = strings.statusAllowlisted;
      return;
    }

    if (tabStatus && tabStatus.hasAds) {
      statusDot.classList.add('blocking');
      statusPill.classList.add('blocking');
      statusPill.textContent = strings.statusBlocking(tabStatus.activeBackupPlayerType);
      return;
    }

    statusDot.classList.add('active');
    statusPill.classList.add('active');
    statusPill.textContent = strings.statusProtected;
  }

  async function init() {
    versionText.textContent = `v${api.runtime.getManifest().version}`;

    const settings = await api.storage.local.get(DEFAULT_SETTINGS);
    toggleEnabled.checked = Boolean(settings.enabled);
    toggleBanner.checked = Boolean(settings.showBanner);
    toggleDebug.checked = Boolean(settings.debugLogs);
    allowlist = Array.isArray(settings.allowlist)
      ? settings.allowlist.map((ch) => String(ch).toLowerCase())
      : [];
    statTotalBlocked.textContent = String(Number(settings.totalAdsBlocked) || 0);

    const tabs = await api.tabs.query({ active: true, currentWindow: true });
    const currentTab = tabs && tabs[0];
    if (currentTab) {
      activeTabId = currentTab.id;
      try {
        const url = new URL(currentTab.url || '');
        isTwitchTab = /(^|\.)twitch\.tv$/.test(url.hostname);
        currentChannel = extractChannelFromUrl(currentTab.url);
      } catch {
        isTwitchTab = false;
        currentChannel = null;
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

    lastTabStatus = tabStatus;
    if (!currentChannel && tabStatus?.channel) {
      currentChannel = String(tabStatus.channel).toLowerCase();
    }
    statTabBlocked.textContent = String(Number(tabStatus?.adsBlockedCount) || 0);

    if (isTwitchTab && currentChannel) {
      allowlistRow.hidden = false;
      toggleAllowlist.checked = allowlist.includes(currentChannel);
    } else {
      allowlistRow.hidden = true;
    }

    applyLanguage(settings.language);
  }

  toggleEnabled.addEventListener('change', async () => {
    const enabled = toggleEnabled.checked;
    await api.storage.local.set({ enabled });
    renderStatus(enabled, lastTabStatus);
  });

  toggleBanner.addEventListener('change', async () => {
    await api.storage.local.set({ showBanner: toggleBanner.checked });
  });

  toggleDebug.addEventListener('change', async () => {
    await api.storage.local.set({ debugLogs: toggleDebug.checked });
  });

  toggleAllowlist.addEventListener('change', async () => {
    if (!currentChannel) return;
    const isAllowed = toggleAllowlist.checked;
    const next = new Set(allowlist);
    if (isAllowed) {
      next.add(currentChannel);
    } else {
      next.delete(currentChannel);
    }
    allowlist = Array.from(next);
    await api.storage.local.set({ allowlist });
    renderStatus(toggleEnabled.checked, lastTabStatus);
    showFeedback(isAllowed ? t().feedbackAllowlisted(currentChannel) : t().feedbackUnallowlisted(currentChannel));
  });

  btnLangEs.addEventListener('click', async () => {
    await api.storage.local.set({ language: 'es' });
    applyLanguage('es');
  });

  btnLangEn.addEventListener('click', async () => {
    await api.storage.local.set({ language: 'en' });
    applyLanguage('en');
  });

  btnReload.addEventListener('click', async () => {
    if (!isTwitchTab || activeTabId === null) return;
    try {
      await api.tabs.sendMessage(activeTabId, { type: 'RELOAD_PLAYER' });
      showFeedback(t().feedbackReloaded);
    } catch {
      showFeedback(t().feedbackReloadTab);
    }
  });

  init();
})();
