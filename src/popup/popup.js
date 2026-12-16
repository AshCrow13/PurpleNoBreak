/**
 * PurpleNoBreak — Lógica del Popup
 */
(function () {
  'use strict';

  const api = globalThis.browser ?? globalThis.chrome;
  const shared = globalThis.PNB_SHARED || {};
  const TWITCH_ORIGINS = shared.TWITCH_ORIGINS || ['*://*.twitch.tv/*'];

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

  const isTwitchHostname = typeof shared.isTwitchHostname === 'function'
    ? shared.isTwitchHostname
    : (hostname) => /(^|\.)twitch\.tv$/.test(String(hostname || ''));

  const normalizeAllowlist = typeof shared.normalizeAllowlist === 'function'
    ? shared.normalizeAllowlist
    : (list) => (Array.isArray(list) ? list.map((ch) => String(ch).toLowerCase()) : []);

  const extractChannelFromUrl = typeof shared.extractChannelFromUrl === 'function'
    ? shared.extractChannelFromUrl
    : () => null;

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
      statusPermissionNeeded: 'Sin permiso',
      statusOutside: 'Fuera de Twitch',
      statusAllowlisted: 'Permitido en canal',
      statusBlocking: (type) => (type ? `Bloqueando (${type})` : 'Bloqueando ad'),
      statusProtected: 'Protegido',
      permissionText: 'Se necesita permiso para twitch.tv para bloquear anuncios.',
      btnGrantPermission: 'Conceder permiso',
      feedbackPermissionGranted: 'Permiso concedido. Recarga Twitch si ya estaba abierto.',
      feedbackPermissionDenied: 'Permiso denegado.',
      feedbackAllowlisted: (ch) => `Bloqueo pausado en ${ch}.`,
      feedbackUnallowlisted: (ch) => `Bloqueo activado en ${ch}.`,
      feedbackReloaded: 'Reproductor recargado.',
      feedbackReloadTab: 'Recarga la pestaña de Twitch para aplicar.',
      ariaStatsGrid: 'Estadísticas de bloqueo',
      ariaLangSwitch: 'Idioma',
      ariaFooterLinks: 'Enlaces del proyecto',
      ariaLangEs: 'Español',
      ariaLangEn: 'Inglés'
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
      statusPermissionNeeded: 'Permission needed',
      statusOutside: 'Outside Twitch',
      statusAllowlisted: 'Allowed on channel',
      statusBlocking: (type) => (type ? `Blocking (${type})` : 'Blocking ad'),
      statusProtected: 'Protected',
      permissionText: 'Permission for twitch.tv is required to block ads.',
      btnGrantPermission: 'Grant permission',
      feedbackPermissionGranted: 'Permission granted. Reload Twitch if already open.',
      feedbackPermissionDenied: 'Permission denied.',
      feedbackAllowlisted: (ch) => `Blocking paused on ${ch}.`,
      feedbackUnallowlisted: (ch) => `Blocking enabled on ${ch}.`,
      feedbackReloaded: 'Player reloaded.',
      feedbackReloadTab: 'Reload the Twitch tab to apply.',
      ariaStatsGrid: 'Blocking statistics',
      ariaLangSwitch: 'Language',
      ariaFooterLinks: 'Project links',
      ariaLangEs: 'Spanish',
      ariaLangEn: 'English'
    }
  };

  const toggleEnabled = document.getElementById('toggleEnabled');
  const toggleBanner = document.getElementById('toggleBanner');
  const toggleDebug = document.getElementById('toggleDebug');
  const toggleAllowlist = document.getElementById('toggleAllowlist');
  const allowlistRow = document.getElementById('allowlistRow');
  const allowlistChannelDesc = document.getElementById('allowlistChannelDesc');
  const btnReload = document.getElementById('btnReload');
  const statusDot = document.getElementById('statusDot');
  const statusPill = document.getElementById('statusPill');
  const permissionBanner = document.getElementById('permissionBanner');
  const permissionText = document.getElementById('permissionText');
  const btnGrantPermission = document.getElementById('btnGrantPermission');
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
  const statsGrid = document.querySelector('.stats-grid');
  const langSwitch = document.querySelector('.lang-switch');
  const footerLinks = document.querySelector('.footer-links');

  let activeTabId = null;
  let isTwitchTab = false;
  let hasHostPermission = true;
  let currentChannel = null;
  let allowlist = [];
  let lastTabStatus = null;
  let feedbackTimer = null;
  let currentLang = 'es';

  function resolveLanguage(lang) {
    const uiLang = api.i18n?.getUILanguage?.();
    if (typeof shared.resolveLanguage === 'function') {
      return shared.resolveLanguage(lang, uiLang);
    }
    if (lang === 'es' || lang === 'en') return lang;
    const candidate = (uiLang || navigator.language || 'es').toLowerCase();
    return candidate.startsWith('es') ? 'es' : 'en';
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
    permissionText.textContent = strings.permissionText;
    btnGrantPermission.textContent = strings.btnGrantPermission;

    if (currentChannel) {
      allowlistChannelDesc.textContent = strings.allowlistDesc(currentChannel);
    }

    if (statsGrid) statsGrid.setAttribute('aria-label', strings.ariaStatsGrid);
    if (langSwitch) langSwitch.setAttribute('aria-label', strings.ariaLangSwitch);
    if (footerLinks) footerLinks.setAttribute('aria-label', strings.ariaFooterLinks);
    btnLangEs.setAttribute('aria-label', strings.ariaLangEs);
    btnLangEn.setAttribute('aria-label', strings.ariaLangEn);
    btnLangEs.setAttribute('aria-pressed', String(currentLang === 'es'));
    btnLangEn.setAttribute('aria-pressed', String(currentLang === 'en'));

    btnLangEs.classList.toggle('active', currentLang === 'es');
    btnLangEn.classList.toggle('active', currentLang === 'en');
    renderStatus(toggleEnabled.checked, lastTabStatus);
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

    if (!hasHostPermission) {
      statusDot.classList.add('warning');
      statusPill.classList.add('warning');
      statusPill.textContent = strings.statusPermissionNeeded;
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

  async function checkHostPermission() {
    if (!api.permissions?.contains) return true;
    try {
      return await api.permissions.contains({ origins: TWITCH_ORIGINS });
    } catch {
      return true;
    }
  }

  async function refreshTabState() {
    permissionBanner.hidden = hasHostPermission;

    if (!hasHostPermission) {
      isTwitchTab = false;
      currentChannel = null;
      lastTabStatus = null;
      btnReload.disabled = true;
      allowlistRow.hidden = true;
      statTabBlocked.textContent = '0';
      return;
    }

    const tabs = await api.tabs.query({ active: true, currentWindow: true });
    const currentTab = tabs && tabs[0];
    activeTabId = currentTab?.id ?? null;
    try {
      const url = new URL(currentTab?.url || '');
      isTwitchTab = isTwitchHostname(url.hostname);
      currentChannel = extractChannelFromUrl(currentTab?.url);
    } catch {
      isTwitchTab = false;
      currentChannel = null;
    }

    btnReload.disabled = !isTwitchTab;

    let tabStatus = null;
    if (isTwitchTab && activeTabId !== null) {
      try {
        const liveRes = await api.tabs.sendMessage(activeTabId, { type: 'REQUEST_STATUS' });
        tabStatus = liveRes?.status || null;
      } catch {
        tabStatus = null;
      }
      if (!tabStatus) {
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
    }

    lastTabStatus = tabStatus;
    if (!currentChannel && tabStatus?.channel) {
      currentChannel = String(tabStatus.channel).toLowerCase();
    }
    statTabBlocked.textContent = String(Number(tabStatus?.adsBlockedCount) || 0);

    if (isTwitchTab && currentChannel) {
      allowlistRow.hidden = false;
      toggleAllowlist.checked = allowlist.includes(currentChannel);
      allowlistChannelDesc.textContent = t().allowlistDesc(currentChannel);
    } else {
      allowlistRow.hidden = true;
    }
  }

  async function init() {
    versionText.textContent = `v${api.runtime.getManifest().version}`;

    const settings = await api.storage.local.get(getDefaultSettings());
    toggleEnabled.checked = Boolean(settings.enabled);
    toggleBanner.checked = Boolean(settings.showBanner);
    toggleDebug.checked = Boolean(settings.debugLogs);
    allowlist = normalizeAllowlist(settings.allowlist);
    statTotalBlocked.textContent = String(Number(settings.totalAdsBlocked) || 0);

    hasHostPermission = await checkHostPermission();
    await refreshTabState();
    applyLanguage(settings.language);
  }

  btnGrantPermission.addEventListener('click', async () => {
    if (!api.permissions?.request) return;
    try {
      const granted = await api.permissions.request({ origins: TWITCH_ORIGINS });
      if (granted) {
        hasHostPermission = true;
        await refreshTabState();
        renderStatus(toggleEnabled.checked, lastTabStatus);
        showFeedback(t().feedbackPermissionGranted);
      } else {
        showFeedback(t().feedbackPermissionDenied);
      }
    } catch {
      showFeedback(t().feedbackPermissionDenied);
    }
  });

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
