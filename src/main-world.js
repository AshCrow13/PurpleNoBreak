/**
 * PurpleNoBreak — Motor principal (MAIN world)
 * Basado en la estrategia vaft de TwitchAdSolutions, modularizado para
 * ejecutarse como extensión independiente en Manifest V3.
 */
(function () {
  'use strict';

  const shared = window.PNB_SHARED || {};
  const cfg = window.PURPLE_NOBREAK_CONFIG || {};
  try { delete window.PNB_SHARED; } catch {}
  try { delete window.PURPLE_NOBREAK_CONFIG; } catch {}

  const isTwitchHostname = typeof shared.isTwitchHostname === 'function'
    ? shared.isTwitchHostname
    : (hostname) => /(^|\.)twitch\.tv$/.test(String(hostname || ''));

  if (!isTwitchHostname(document.location.hostname)) {
    return;
  }

  const ourVersion = cfg.version || 24;

  if (typeof window.twitchAdSolutionsVersion !== 'undefined' && window.twitchAdSolutionsVersion >= ourVersion) {
    console.log('[PurpleNoBreak] Se detectó otro bloqueador activo (v' + window.twitchAdSolutionsVersion + '). Omitiendo inicialización.');
    return;
  }
  window.twitchAdSolutionsVersion = ourVersion;

  const opts = {};

  function mainDebugLog() {
    if (opts.DebugLogs) {
      console.log.apply(console, ['[PurpleNoBreak]'].concat(Array.prototype.slice.call(arguments)));
    }
  }

  // Serializada dentro del Web Worker (debe leer self.DebugLogs)
  function debugLog() {
    if (self.DebugLogs) {
      console.log.apply(console, ['[PurpleNoBreak]'].concat(Array.prototype.slice.call(arguments)));
    }
  }

  // Serializada dentro del Web Worker (debe mantenerse pura y sin referencias externas)
  function declareOptions(scope, initialCfg) {
    const c = initialCfg || {};
    scope.AdSignifier = c.adSignifier || 'stitched';
    scope.ClientID = c.clientId || 'kimne78kx3ncx6brgo4mv6wki5h1ko';
    scope.PlaybackAccessTokenHash = c.playbackAccessTokenHash || 'ed230aa1e33e07eebb8928504583da78a5173989fadfb1ac94be06a04f3cdbe9';
    scope.BackupPlayerTypes = Array.isArray(c.backupPlayerTypes) ? c.backupPlayerTypes.slice() : ['embed', 'popout', 'autoplay', 'picture-by-picture-CACHED'];
    scope.FallbackPlayerType = c.fallbackPlayerType ?? 'embed';
    scope.ForceAccessTokenPlayerType = c.forceAccessTokenPlayerType ?? 'popout';
    scope.SkipPlayerReloadOnHevc = Boolean(c.skipPlayerReloadOnHevc);
    scope.AlwaysReloadPlayerOnAd = Boolean(c.alwaysReloadPlayerOnAd);
    scope.ReloadPlayerAfterAd = c.reloadPlayerAfterAd !== undefined ? Boolean(c.reloadPlayerAfterAd) : true;
    scope.PlayerReloadMinimalRequestsTime = c.playerReloadMinimalRequestsTime ?? 1500;
    scope.PlayerReloadMinimalRequestsPlayerIndex = c.playerReloadMinimalRequestsPlayerIndex ?? 2;
    scope.HasTriggeredPlayerReload = false;
    scope.StreamInfos = {};
    scope.StreamInfosByUrl = {};
    scope.GQLDeviceID = null;
    scope.ClientVersion = null;
    scope.ClientSession = null;
    scope.ClientIntegrityHeader = null;
    scope.AuthorizationHeader = undefined;
    scope.SimulatedAdsDepth = 0;
    scope.PlayerBufferingFix = c.playerBufferingFix !== undefined ? Boolean(c.playerBufferingFix) : true;
    scope.PlayerBufferingDelay = c.playerBufferingDelay ?? 600;
    scope.PlayerBufferingSameStateCount = c.playerBufferingSameStateCount ?? 3;
    scope.PlayerBufferingDangerZone = c.playerBufferingDangerZone ?? 1;
    scope.PlayerBufferingDoPlayerReload = Boolean(c.playerBufferingDoPlayerReload);
    scope.PlayerBufferingMinRepeatDelay = c.playerBufferingMinRepeatDelay ?? 8000;
    scope.PlayerBufferingPrerollCheckEnabled = Boolean(c.playerBufferingPrerollCheckEnabled);
    scope.PlayerBufferingPrerollCheckOffset = c.playerBufferingPrerollCheckOffset ?? 5;
    scope.V2API = false;
    scope.IsAdStrippingEnabled = c.isAdStrippingEnabled !== undefined ? Boolean(c.isAdStrippingEnabled) : true;
    scope.AdSegmentCache = new Map();
    scope.AllSegmentsAreAdSegments = false;

    // Opciones dinámicas controladas desde el popup
    scope.Enabled = c.enabled !== undefined ? Boolean(c.enabled) : true;
    scope.ShowBanner = c.showBanner !== undefined ? Boolean(c.showBanner) : true;
    scope.DebugLogs = Boolean(c.debugLogs);
    scope.Allowlist = Array.isArray(c.allowlist) ? c.allowlist.map((ch) => String(ch).toLowerCase()) : [];
  }

  const normalizeAllowlist = typeof shared.normalizeAllowlist === 'function'
    ? shared.normalizeAllowlist
    : (list) => (Array.isArray(list) ? list.map((ch) => String(ch).toLowerCase()) : []);

  const resolveLanguage = typeof shared.resolveLanguage === 'function'
    ? shared.resolveLanguage
    : (lang) => {
        if (lang === 'es' || lang === 'en') return lang;
        const navLang = (typeof navigator !== 'undefined' && navigator.language) ? navigator.language.toLowerCase() : 'es';
        return navLang.startsWith('es') ? 'es' : 'en';
      };

  let currentLanguage = resolveLanguage(cfg.language);

  function isMainChannelAllowed(channelName) {
    if (!channelName || !Array.isArray(opts.Allowlist) || opts.Allowlist.length === 0) {
      return false;
    }
    return opts.Allowlist.includes(String(channelName).toLowerCase());
  }

  // Serializada dentro del Web Worker (debe leer self.Allowlist)
  function isChannelAllowed(channelName) {
    if (!channelName || !Array.isArray(self.Allowlist) || self.Allowlist.length === 0) {
      return false;
    }
    return self.Allowlist.includes(String(channelName).toLowerCase());
  }

  const extractChannelFromUrl = typeof shared.extractChannelFromUrl === 'function'
    ? shared.extractChannelFromUrl
    : (urlStr) => {
        const reserved = new Set([
          'directory', 'downloads', 'jobs', 'p', 'payments', 'products', 'search',
          'settings', 'subscriptions', 'team', 'turbo', 'u', 'videos', 'wallet',
          'inventory', 'drops', 'friends', 'messages', 'following', 'schedule',
          'about', 'clips'
        ]);
        try {
          const url = new URL(urlStr || '');
          if (!isTwitchHostname(url.hostname)) return null;
          const segments = url.pathname.split('/').filter(Boolean);
          if (segments.length === 0) return null;
          let candidate = null;
          if ((segments[0] === 'popout' || segments[0] === 'moderator') && segments[1]) {
            candidate = segments[1];
          } else if (!reserved.has(segments[0].toLowerCase())) {
            candidate = segments[0];
          }
          if (candidate && /^[a-z0-9_]{1,25}$/i.test(candidate)) {
            return candidate.toLowerCase();
          }
        } catch {}
        return null;
      };

  function getCurrentChannel() {
    return extractChannelFromUrl(window.location.href);
  }

  let isActivelyStrippingAds = false;
  let localStorageHookFailed = false;
  let adsBlockedCount = 0;
  let wasShowingAd = false;
  let lastReportedChannel = null;
  let lastStatusSnapshot = {
    hasAds: false,
    isMidroll: false,
    isStrippingAdSegments: false,
    numStrippedAdSegments: 0,
    activeBackupPlayerType: null
  };

  const twitchWorkers = [];
  const workerBlobUrls = new WeakMap();
  const workerStringConflicts = ['twitch', 'isVariantA'];
  const workerStringAllow = [];
  const workerStringReinsert = ['isVariantA', 'besuper/', '${patch_url}'];

  function emitStatusUpdate(status, adBlockIncrement = false) {
    lastStatusSnapshot = {
      hasAds: Boolean(status.hasAds),
      isMidroll: Boolean(status.isMidroll),
      isStrippingAdSegments: Boolean(status.isStrippingAdSegments),
      numStrippedAdSegments: status.numStrippedAdSegments || 0,
      activeBackupPlayerType: status.activeBackupPlayerType || null
    };
    const channel = getCurrentChannel();
    lastReportedChannel = channel;
    const isChannelAllowlisted = isMainChannelAllowed(channel);
    window.postMessage({
      source: 'pnb-main',
      type: 'PNB_STATUS_UPDATE',
      payload: {
        ...lastStatusSnapshot,
        enabled: Boolean(opts.Enabled),
        channel,
        isChannelAllowlisted,
        adsBlockedCount,
        adBlockIncrement: Boolean(adBlockIncrement)
      }
    }, window.location.origin);
  }

  function getCleanWorker(worker) {
    let root = null;
    let parent = null;
    let proto = worker;
    while (proto) {
      const workerString = proto.toString();
      if (workerStringConflicts.some((x) => workerString.includes(x)) && !workerStringAllow.some((x) => workerString.includes(x))) {
        if (parent !== null) {
          Object.setPrototypeOf(parent, Object.getPrototypeOf(proto));
        }
      } else {
        if (root === null) {
          root = proto;
        }
        parent = proto;
      }
      proto = Object.getPrototypeOf(proto);
    }
    return root;
  }

  function getWorkersForReinsert(worker) {
    const result = [];
    let proto = worker;
    while (proto) {
      const workerString = proto.toString();
      if (workerStringReinsert.some((x) => workerString.includes(x))) {
        result.push(proto);
      }
      proto = Object.getPrototypeOf(proto);
    }
    return result;
  }

  function reinsertWorkers(worker, reinsert) {
    let parent = worker;
    for (let i = 0; i < reinsert.length; i++) {
      Object.setPrototypeOf(reinsert[i], parent);
      parent = reinsert[i];
    }
    return parent;
  }

  function isValidWorker(worker) {
    const workerString = worker.toString();
    return !workerStringConflicts.some((x) => workerString.includes(x))
      || workerStringAllow.some((x) => workerString.includes(x))
      || workerStringReinsert.some((x) => workerString.includes(x));
  }

  function buildWorkerConfigSnapshot() {
    return {
      adSignifier: opts.AdSignifier,
      clientId: opts.ClientID,
      playbackAccessTokenHash: opts.PlaybackAccessTokenHash,
      backupPlayerTypes: opts.BackupPlayerTypes,
      fallbackPlayerType: opts.FallbackPlayerType,
      forceAccessTokenPlayerType: opts.ForceAccessTokenPlayerType,
      skipPlayerReloadOnHevc: opts.SkipPlayerReloadOnHevc,
      alwaysReloadPlayerOnAd: opts.AlwaysReloadPlayerOnAd,
      reloadPlayerAfterAd: opts.ReloadPlayerAfterAd,
      playerReloadMinimalRequestsTime: opts.PlayerReloadMinimalRequestsTime,
      playerReloadMinimalRequestsPlayerIndex: opts.PlayerReloadMinimalRequestsPlayerIndex,
      playerBufferingFix: opts.PlayerBufferingFix,
      playerBufferingDelay: opts.PlayerBufferingDelay,
      playerBufferingSameStateCount: opts.PlayerBufferingSameStateCount,
      playerBufferingDangerZone: opts.PlayerBufferingDangerZone,
      playerBufferingDoPlayerReload: opts.PlayerBufferingDoPlayerReload,
      playerBufferingMinRepeatDelay: opts.PlayerBufferingMinRepeatDelay,
      playerBufferingPrerollCheckEnabled: opts.PlayerBufferingPrerollCheckEnabled,
      playerBufferingPrerollCheckOffset: opts.PlayerBufferingPrerollCheckOffset,
      isAdStrippingEnabled: opts.IsAdStrippingEnabled,
      enabled: opts.Enabled,
      showBanner: opts.ShowBanner,
      debugLogs: opts.DebugLogs,
      allowlist: opts.Allowlist
    };
  }

  function hookWindowWorker() {
    const reinsert = getWorkersForReinsert(window.Worker);
    const newWorker = class Worker extends getCleanWorker(window.Worker) {
      constructor(twitchBlobUrl, options) {
        let isTwitchWorker = false;
        try {
          isTwitchWorker = new URL(twitchBlobUrl).origin.endsWith('.twitch.tv');
        } catch {}
        if (!isTwitchWorker) {
          super(twitchBlobUrl, options);
          return;
        }

        const workerCfgJson = JSON.stringify(buildWorkerConfigSnapshot());
        const newBlobStr = `
          const pendingFetchRequests = new Map();
          ${debugLog.toString()}
          ${isChannelAllowed.toString()}
          ${findNonLiveExtinf.toString()}
          ${stripAdSegments.toString()}
          ${getStreamUrlForResolution.toString()}
          ${processM3U8.toString()}
          ${hookWorkerFetch.toString()}
          ${declareOptions.toString()}
          ${getAccessToken.toString()}
          ${gqlRequest.toString()}
          ${parseAttributes.toString()}
          ${getWasmWorkerJs.toString()}
          ${getServerTimeFromM3u8.toString()}
          ${replaceServerTimeInM3u8.toString()}
          const workerString = getWasmWorkerJs(${JSON.stringify(String(twitchBlobUrl))});
          declareOptions(self, ${workerCfgJson});
          GQLDeviceID = ${JSON.stringify(opts.GQLDeviceID || null)};
          AuthorizationHeader = ${opts.AuthorizationHeader === undefined ? 'undefined' : JSON.stringify(opts.AuthorizationHeader)};
          ClientIntegrityHeader = ${JSON.stringify(opts.ClientIntegrityHeader || null)};
          ClientVersion = ${JSON.stringify(opts.ClientVersion || null)};
          ClientSession = ${JSON.stringify(opts.ClientSession || null)};
          self.addEventListener('message', function(e) {
            if (e.data.key == 'UpdateClientVersion') {
              ClientVersion = e.data.value;
            } else if (e.data.key == 'UpdateClientSession') {
              ClientSession = e.data.value;
            } else if (e.data.key == 'UpdateClientId') {
              ClientID = e.data.value;
            } else if (e.data.key == 'UpdateDeviceId') {
              GQLDeviceID = e.data.value;
            } else if (e.data.key == 'UpdateClientIntegrityHeader') {
              ClientIntegrityHeader = e.data.value;
            } else if (e.data.key == 'UpdateAuthorizationHeader') {
              AuthorizationHeader = e.data.value;
            } else if (e.data.key == 'UpdateSettings') {
              const s = e.data.value || {};
              if (typeof s.enabled === 'boolean') self.Enabled = s.enabled;
              if (typeof s.showBanner === 'boolean') self.ShowBanner = s.showBanner;
              if (typeof s.debugLogs === 'boolean') self.DebugLogs = s.debugLogs;
              if (Array.isArray(s.allowlist)) self.Allowlist = s.allowlist.map((ch) => String(ch).toLowerCase());
              debugLog('Worker settings updated:', s);
            } else if (e.data.key == 'FetchResponse') {
              const responseData = e.data.value;
              if (pendingFetchRequests.has(responseData.id)) {
                const { resolve, reject } = pendingFetchRequests.get(responseData.id);
                pendingFetchRequests.delete(responseData.id);
                if (responseData.error) {
                  reject(new Error(responseData.error));
                } else {
                  const response = new Response(responseData.body, {
                    status: responseData.status,
                    statusText: responseData.statusText,
                    headers: responseData.headers
                  });
                  resolve(response);
                }
              }
            } else if (e.data.key == 'TriggeredPlayerReload') {
              HasTriggeredPlayerReload = true;
            } else if (e.data.key == 'SimulateAds') {
              SimulatedAdsDepth = e.data.value;
              debugLog('SimulatedAdsDepth:', SimulatedAdsDepth);
            } else if (e.data.key == 'AllSegmentsAreAdSegments') {
              AllSegmentsAreAdSegments = !AllSegmentsAreAdSegments;
              debugLog('AllSegmentsAreAdSegments:', AllSegmentsAreAdSegments);
            }
          });
          hookWorkerFetch();
          eval(workerString);
        `;
        const wrappedBlobUrl = URL.createObjectURL(new Blob([newBlobStr]));
        super(wrappedBlobUrl, options);
        workerBlobUrls.set(this, wrappedBlobUrl);
        twitchWorkers.push(this);
        this.addEventListener('message', (e) => {
          if (e.data.key == 'UpdateAdBlockBanner') {
            updateAdblockBanner(e.data);
          } else if (e.data.key == 'PauseResumePlayer') {
            doTwitchPlayerTask(true, false);
          } else if (e.data.key == 'ReloadPlayer') {
            doTwitchPlayerTask(false, true);
          }
        });
        this.addEventListener('message', async (event) => {
          if (event.data.key == 'FetchRequest') {
            const fetchRequest = event.data.value;
            const responseData = await handleWorkerFetchRequest(fetchRequest);
            this.postMessage({
              key: 'FetchResponse',
              value: responseData
            });
          }
        });
      }

      terminate() {
        const idx = twitchWorkers.indexOf(this);
        if (idx !== -1) {
          twitchWorkers.splice(idx, 1);
        }
        const blobUrl = workerBlobUrls.get(this);
        if (blobUrl) {
          URL.revokeObjectURL(blobUrl);
          workerBlobUrls.delete(this);
        }
        return super.terminate();
      }
    };

    let workerInstance = reinsertWorkers(newWorker, reinsert);
    Object.defineProperty(window, 'Worker', {
      get: function () {
        return workerInstance;
      },
      set: function (value) {
        if (isValidWorker(value)) {
          workerInstance = value;
        } else {
          mainDebugLog('Attempt to set twitch worker denied');
        }
      }
    });
  }

  function getWasmWorkerJs(twitchBlobUrl) {
    const req = new XMLHttpRequest();
    req.open('GET', twitchBlobUrl, false);
    req.overrideMimeType('text/javascript');
    req.send();
    return req.responseText;
  }

  function hookWorkerFetch() {
    debugLog('hookWorkerFetch inicializado');
    const realFetch = fetch;
    fetch = async function (url, options) {
      if (self.Enabled && typeof url === 'string') {
        if (AdSegmentCache.has(url)) {
          return new Promise(function (resolve, reject) {
            const send = function () {
              return realFetch('data:video/mp4;base64,AAAAKGZ0eXBtcDQyAAAAAWlzb21tcDQyZGFzaGF2YzFpc282aGxzZgAABEltb292AAAAbG12aGQAAAAAAAAAAAAAAAAAAYagAAAAAAABAAABAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADAAABqHRyYWsAAABcdGtoZAAAAAMAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAQAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAURtZGlhAAAAIG1kaGQAAAAAAAAAAAAAAAAAALuAAAAAAFXEAAAAAAAtaGRscgAAAAAAAAAAc291bgAAAAAAAAAAAAAAAFNvdW5kSGFuZGxlcgAAAADvbWluZgAAABBzbWhkAAAAAAAAAAAAAAAkZGluZgAAABxkcmVmAAAAAAAAAAEAAAAMdXJsIAAAAAEAAACzc3RibAAAAGdzdHNkAAAAAAAAAAEAAABXbXA0YQAAAAAAAAABAAAAAAAAAAAAAgAQAAAAALuAAAAAAAAzZXNkcwAAAAADgICAIgABAASAgIAUQBUAAAAAAAAAAAAAAAWAgIACEZAGgICAAQIAAAAQc3R0cwAAAAAAAAAAAAAAEHN0c2MAAAAAAAAAAAAAABRzdHN6AAAAAAAAAAAAAAAAAAAAEHN0Y28AAAAAAAAAAAAAAeV0cmFrAAAAXHRraGQAAAADAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAoAAAAFoAAAAAAGBbWRpYQAAACBtZGhkAAAAAAAAAAAAAAAAAA9CQAAAAABVxAAAAAAALWhkbHIAAAAAAAAAAHZpZGUAAAAAAAAAAAAAAABWaWRlb0hhbmRsZXIAAAABLG1pbmYAAAAUdm1oZAAAAAEAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAAAOxzdGJsAAAAoHN0c2QAAAAAAAAAAQAAAJBhdmMxAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAoABaABIAAAASAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGP//AAAAOmF2Y0MBTUAe/+EAI2dNQB6WUoFAX/LgLUBAQFAAAD6AAA6mDgAAHoQAA9CW7y4KAQAEaOuPIAAAABBzdHRzAAAAAAAAAAAAAAAQc3RzYwAAAAAAAAAAAAAAFHN0c3oAAAAAAAAAAAAAAAAAAAAQc3RjbwAAAAAAAAAAAAAASG12ZXgAAAAgdHJleAAAAAAAAAABAAAAAQAAAC4AAAAAAoAAAAAAACB0cmV4AAAAAAAAAAIAAAABAACCNQAAAAACQAAA', options).then(function (response) {
                resolve(response);
              })['catch'](function (err) {
                reject(err);
              });
            };
            send();
          });
        }
        url = url.trimEnd();
        if (url.endsWith('m3u8')) {
          return new Promise(function (resolve, reject) {
            const processAfter = async function (response) {
              if (response.status === 200) {
                resolve(new Response(await processM3U8(url, await response.text(), realFetch)));
              } else {
                resolve(response);
              }
            };
            const send = function () {
              return realFetch(url, options).then(function (response) {
                return processAfter(response);
              })['catch'](function (err) {
                reject(err);
              });
            };
            send();
          });
        } else if (url.includes('/channel/hls/') && !url.includes('picture-by-picture')) {
          const channelMatch = (new URL(url)).pathname.match(/([^\/]+)(?=\.\w+$)/);
          const channelName = channelMatch ? channelMatch[0] : null;
          if (!channelName || isChannelAllowed(channelName)) {
            return realFetch.apply(this, arguments);
          }
          V2API = url.includes('/api/v2/');
          if (ForceAccessTokenPlayerType) {
            const tempUrl = new URL(url);
            tempUrl.searchParams.delete('parent_domains');
            url = tempUrl.toString();
          }
          return new Promise(function (resolve, reject) {
            const processAfter = async function (response) {
              if (response.status == 200) {
                const encodingsM3u8 = await response.text();
                const serverTime = getServerTimeFromM3u8(encodingsM3u8);
                let streamInfo = StreamInfos[channelName];
                const backupUrlMatch = streamInfo?.EncodingsM3U8?.match(/^https:.*\.m3u8$/m);
                if (streamInfo != null && streamInfo.EncodingsM3U8 != null && (!backupUrlMatch || (await realFetch(backupUrlMatch[0])).status !== 200)) {
                  streamInfo = null;
                }
                if (streamInfo == null || streamInfo.EncodingsM3U8 == null) {
                  StreamInfos[channelName] = streamInfo = {
                    ChannelName: channelName,
                    IsShowingAd: false,
                    LastPlayerReload: 0,
                    EncodingsM3U8: encodingsM3u8,
                    ModifiedM3U8: null,
                    IsUsingModifiedM3U8: false,
                    UsherParams: (new URL(url)).search,
                    RequestedAds: new Set(),
                    Urls: {},
                    ResolutionList: [],
                    BackupEncodingsM3U8Cache: {},
                    ActiveBackupPlayerType: null,
                    IsMidroll: false,
                    IsStrippingAdSegments: false,
                    NumStrippedAdSegments: 0
                  };
                  const lines = encodingsM3u8.replaceAll('\r', '').split('\n');
                  for (let i = 0; i < lines.length - 1; i++) {
                    if (lines[i].startsWith('#EXT-X-STREAM-INF') && lines[i + 1].includes('.m3u8')) {
                      const attributes = parseAttributes(lines[i]);
                      const resolution = attributes['RESOLUTION'];
                      if (resolution) {
                        const resolutionInfo = {
                          Resolution: resolution,
                          FrameRate: attributes['FRAME-RATE'],
                          Codecs: attributes['CODECS'],
                          Url: lines[i + 1]
                        };
                        streamInfo.Urls[lines[i + 1]] = resolutionInfo;
                        streamInfo.ResolutionList.push(resolutionInfo);
                      }
                      StreamInfosByUrl[lines[i + 1]] = streamInfo;
                    }
                  }
                  const nonHevcResolutionList = streamInfo.ResolutionList.filter((element) => element.Codecs && (element.Codecs.startsWith('avc') || element.Codecs.startsWith('av0')));
                  if (AlwaysReloadPlayerOnAd || (nonHevcResolutionList.length > 0 && streamInfo.ResolutionList.some((element) => element.Codecs && (element.Codecs.startsWith('hev') || element.Codecs.startsWith('hvc'))) && !SkipPlayerReloadOnHevc)) {
                    if (nonHevcResolutionList.length > 0) {
                      for (let i = 0; i < lines.length - 1; i++) {
                        if (lines[i].startsWith('#EXT-X-STREAM-INF')) {
                          const resSettings = parseAttributes(lines[i].substring(lines[i].indexOf(':') + 1));
                          const codecsKey = 'CODECS';
                          if (resSettings[codecsKey] && (resSettings[codecsKey].startsWith('hev') || resSettings[codecsKey].startsWith('hvc'))) {
                            const oldResolution = resSettings['RESOLUTION'];
                            if (oldResolution) {
                              const [targetWidth, targetHeight] = oldResolution.split('x').map(Number);
                              const newResolutionInfo = nonHevcResolutionList.sort((a, b) => {
                                const [streamWidthA, streamHeightA] = a.Resolution.split('x').map(Number);
                                const [streamWidthB, streamHeightB] = b.Resolution.split('x').map(Number);
                                return Math.abs((streamWidthA * streamHeightA) - (targetWidth * targetHeight)) - Math.abs((streamWidthB * streamHeightB) - (targetWidth * targetHeight));
                              })[0];
                              debugLog('ModifiedM3U8 swap', resSettings[codecsKey], '->', newResolutionInfo.Codecs);
                              lines[i] = lines[i].replace(/CODECS="[^"]+"/, `CODECS="${newResolutionInfo.Codecs}"`);
                              lines[i + 1] = newResolutionInfo.Url + ' '.repeat(i + 1);
                            }
                          }
                        }
                      }
                    }
                    if (nonHevcResolutionList.length > 0 || AlwaysReloadPlayerOnAd) {
                      streamInfo.ModifiedM3U8 = lines.join('\n');
                    }
                  }
                }
                streamInfo.LastPlayerReload = Date.now();
                resolve(new Response(replaceServerTimeInM3u8(streamInfo.IsUsingModifiedM3U8 ? streamInfo.ModifiedM3U8 : streamInfo.EncodingsM3U8, serverTime)));
              } else {
                resolve(response);
              }
            };
            const send = function () {
              return realFetch(url, options).then(function (response) {
                return processAfter(response);
              })['catch'](function (err) {
                reject(err);
              });
            };
            send();
          });
        }
      }
      return realFetch.apply(this, arguments);
    };
  }

  function getServerTimeFromM3u8(encodingsM3u8) {
    if (V2API) {
      const matches = encodingsM3u8.match(/#EXT-X-SESSION-DATA:DATA-ID="SERVER-TIME",VALUE="([^"]+)"/);
      return matches && matches.length > 1 ? matches[1] : null;
    }
    const matches = encodingsM3u8.match('SERVER-TIME="([0-9.]+)"');
    return matches && matches.length > 1 ? matches[1] : null;
  }

  function replaceServerTimeInM3u8(encodingsM3u8, newServerTime) {
    if (V2API) {
      return newServerTime ? encodingsM3u8.replace(/(#EXT-X-SESSION-DATA:DATA-ID="SERVER-TIME",VALUE=")[^"]+(")/, `$1${newServerTime}$2`) : encodingsM3u8;
    }
    return newServerTime ? encodingsM3u8.replace(new RegExp('(SERVER-TIME=")[0-9.]+"'), `SERVER-TIME="${newServerTime}"`) : encodingsM3u8;
  }

  // Serializada dentro del Web Worker (debe mantenerse pura y sin referencias externas)
  function findNonLiveExtinf(textStr) {
    const lines = textStr.replaceAll('\r', '').split('\n');
    for (let i = 0; i < lines.length - 1; i++) {
      if (lines[i].startsWith('#EXTINF') && !lines[i].includes(',live')) {
        return lines[i];
      }
    }
    return null;
  }

  function stripAdSegments(textStr, stripAllSegments, streamInfo) {
    let hasStrippedAdSegments = false;
    const lines = textStr.replaceAll('\r', '').split('\n');
    const newAdUrl = 'https://twitch.tv';
    for (let i = 0; i < lines.length; i++) {
      let line = lines[i];
      line = line
        .replaceAll(/(X-TV-TWITCH-AD-URL=")(?:[^"]*)(")/g, `$1${newAdUrl}$2`)
        .replaceAll(/(X-TV-TWITCH-AD-CLICK-TRACKING-URL=")(?:[^"]*)(")/g, `$1${newAdUrl}$2`);
      lines[i] = line;
      if (i < lines.length - 1 && line.startsWith('#EXTINF') && (!line.includes(',live') || stripAllSegments || AllSegmentsAreAdSegments)) {
        const segmentUrl = lines[i + 1];
        if (!AdSegmentCache.has(segmentUrl)) {
          streamInfo.NumStrippedAdSegments++;
        }
        AdSegmentCache.set(segmentUrl, Date.now());
        hasStrippedAdSegments = true;
      }
      if (line.includes(AdSignifier)) {
        hasStrippedAdSegments = true;
      }
    }
    if (hasStrippedAdSegments) {
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].startsWith('#EXT-X-TWITCH-PREFETCH:')) {
          lines[i] = '';
        }
      }
    } else {
      streamInfo.NumStrippedAdSegments = 0;
    }
    streamInfo.IsStrippingAdSegments = hasStrippedAdSegments;
    AdSegmentCache.forEach((value, key, map) => {
      if (value < Date.now() - 120000) {
        map.delete(key);
      }
    });
    return lines.join('\n');
  }

  function getStreamUrlForResolution(encodingsM3u8, resolutionInfo) {
    const encodingsLines = encodingsM3u8.replaceAll('\r', '').split('\n');
    const [targetWidth, targetHeight] = resolutionInfo.Resolution.split('x').map(Number);
    let matchedResolutionUrl = null;
    let matchedFrameRate = false;
    let closestResolutionUrl = null;
    let closestResolutionDifference = Infinity;
    for (let i = 0; i < encodingsLines.length - 1; i++) {
      if (encodingsLines[i].startsWith('#EXT-X-STREAM-INF') && encodingsLines[i + 1].includes('.m3u8')) {
        const attributes = parseAttributes(encodingsLines[i]);
        const resolution = attributes['RESOLUTION'];
        const frameRate = attributes['FRAME-RATE'];
        if (resolution) {
          if (resolution == resolutionInfo.Resolution && (!matchedResolutionUrl || (!matchedFrameRate && frameRate == resolutionInfo.FrameRate))) {
            matchedResolutionUrl = encodingsLines[i + 1];
            matchedFrameRate = frameRate == resolutionInfo.FrameRate;
            if (matchedFrameRate) {
              return matchedResolutionUrl;
            }
          }
          const [width, height] = resolution.split('x').map(Number);
          const difference = Math.abs((width * height) - (targetWidth * targetHeight));
          if (difference < closestResolutionDifference) {
            closestResolutionUrl = encodingsLines[i + 1];
            closestResolutionDifference = difference;
          }
        }
      }
    }
    return closestResolutionUrl;
  }

  async function processM3U8(url, textStr, realFetch) {
    if (!self.Enabled) {
      return textStr;
    }
    const streamInfo = StreamInfosByUrl[url];
    if (!streamInfo || isChannelAllowed(streamInfo.ChannelName)) {
      return textStr;
    }
    if (HasTriggeredPlayerReload) {
      HasTriggeredPlayerReload = false;
      streamInfo.LastPlayerReload = Date.now();
    }
    const haveAdTags = textStr.includes(AdSignifier) || SimulatedAdsDepth > 0;
    if (haveAdTags) {
      streamInfo.IsMidroll = textStr.includes('"MIDROLL"') || textStr.includes('"midroll"');
      if (!streamInfo.IsShowingAd) {
        streamInfo.IsShowingAd = true;
        postMessage({
          key: 'UpdateAdBlockBanner',
          isMidroll: streamInfo.IsMidroll,
          hasAds: streamInfo.IsShowingAd,
          isStrippingAdSegments: false,
          numStrippedAdSegments: 0,
          activeBackupPlayerType: streamInfo.ActiveBackupPlayerType
        });
      }
      if (!streamInfo.IsMidroll) {
        const lines = textStr.replaceAll('\r', '').split('\n');
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (line.startsWith('#EXTINF') && lines.length > i + 1) {
            if (!line.includes(',live') && !streamInfo.RequestedAds.has(lines[i + 1])) {
              streamInfo.RequestedAds.add(lines[i + 1]);
              fetch(lines[i + 1]).then((response) => { response.blob(); }).catch(() => {});
              break;
            }
          }
        }
      }
      const currentResolution = streamInfo.Urls[url];
      if (!currentResolution) {
        debugLog('Ads will leak due to missing resolution info for', url);
        return textStr;
      }
      const isHevc = currentResolution.Codecs && (currentResolution.Codecs.startsWith('hev') || currentResolution.Codecs.startsWith('hvc'));
      if (((isHevc && !SkipPlayerReloadOnHevc) || AlwaysReloadPlayerOnAd) && streamInfo.ModifiedM3U8 && !streamInfo.IsUsingModifiedM3U8) {
        streamInfo.IsUsingModifiedM3U8 = true;
        streamInfo.LastPlayerReload = Date.now();
        postMessage({ key: 'ReloadPlayer' });
      }
      let backupPlayerType = null;
      let backupM3u8 = null;
      let fallbackM3u8 = null;
      let startIndex = 0;
      let isDoingMinimalRequests = false;
      if (streamInfo.LastPlayerReload > Date.now() - PlayerReloadMinimalRequestsTime) {
        startIndex = PlayerReloadMinimalRequestsPlayerIndex;
        isDoingMinimalRequests = true;
      }
      for (let playerTypeIndex = startIndex; !backupM3u8 && playerTypeIndex < BackupPlayerTypes.length; playerTypeIndex++) {
        const playerType = BackupPlayerTypes[playerTypeIndex];
        const realPlayerType = playerType.replace('-CACHED', '');
        const isFullyCachedPlayerType = playerType != realPlayerType;
        for (let i = 0; i < 2; i++) {
          let isFreshM3u8 = false;
          let encodingsM3u8 = streamInfo.BackupEncodingsM3U8Cache[playerType];
          if (!encodingsM3u8) {
            isFreshM3u8 = true;
            try {
              const accessTokenResponse = await getAccessToken(streamInfo.ChannelName, realPlayerType);
              if (accessTokenResponse.status === 200) {
                const accessToken = await accessTokenResponse.json();
                const tokenData = accessToken?.data?.streamPlaybackAccessToken;
                if (!tokenData) {
                  debugLog(playerType, '-> GQL sin streamPlaybackAccessToken', accessToken?.errors || '');
                } else {
                  const urlInfo = new URL('https://usher.ttvnw.net/api/' + (V2API ? 'v2/' : '') + 'channel/hls/' + streamInfo.ChannelName + '.m3u8' + streamInfo.UsherParams);
                  urlInfo.searchParams.delete('parent_domains');
                  urlInfo.searchParams.set('sig', tokenData.signature);
                  urlInfo.searchParams.set('token', tokenData.value);
                  const encodingsM3u8Response = await realFetch(urlInfo.href);
                  if (encodingsM3u8Response.status === 200) {
                    encodingsM3u8 = streamInfo.BackupEncodingsM3U8Cache[playerType] = await encodingsM3u8Response.text();
                  } else {
                    debugLog(playerType, '-> Usher error HTTP:', encodingsM3u8Response.status);
                  }
                }
              } else {
                debugLog(playerType, '-> GQL error HTTP:', accessTokenResponse.status);
              }
            } catch (err) {
              debugLog('Error fetching backup token/m3u8 for', playerType, err);
            }
          }
          if (encodingsM3u8) {
            try {
              const streamM3u8Url = getStreamUrlForResolution(encodingsM3u8, currentResolution);
              const streamM3u8Response = await realFetch(streamM3u8Url);
              if (streamM3u8Response.status == 200) {
                const m3u8Text = await streamM3u8Response.text();
                if (m3u8Text) {
                  if (playerType == FallbackPlayerType) {
                    fallbackM3u8 = m3u8Text;
                  }
                  const hasAdTag = m3u8Text.includes(AdSignifier) || m3u8Text.includes('X-TV-TWITCH-AD-');
                  const nonLiveExtinf = findNonLiveExtinf(m3u8Text);
                  const hasAdInBackup = hasAdTag || Boolean(nonLiveExtinf);
                  if ((!hasAdInBackup && (SimulatedAdsDepth == 0 || playerTypeIndex >= SimulatedAdsDepth - 1)) || (!fallbackM3u8 && playerTypeIndex >= BackupPlayerTypes.length - 1)) {
                    if (!hasAdInBackup) {
                      debugLog(playerType, '-> LIMPIO ✓');
                    } else {
                      debugLog(playerType, '-> último respaldo con ' + AdSignifier);
                    }
                    backupPlayerType = playerType;
                    backupM3u8 = m3u8Text;
                    break;
                  }
                  if (hasAdInBackup) {
                    if (hasAdTag) {
                      debugLog(playerType, '-> descartado (contiene ' + AdSignifier + ')');
                    } else {
                      debugLog(playerType, '-> descartado (segmento sin ,live:', nonLiveExtinf + ')');
                    }
                  }
                  if (isFullyCachedPlayerType) {
                    break;
                  }
                  if (isDoingMinimalRequests) {
                    backupPlayerType = playerType;
                    backupM3u8 = m3u8Text;
                    break;
                  }
                }
              } else {
                debugLog(playerType, '-> Playlist error HTTP:', streamM3u8Response.status);
              }
            } catch (err) {
              debugLog('Error fetching backup stream playlist for', playerType, err);
            }
          }
          streamInfo.BackupEncodingsM3U8Cache[playerType] = null;
          if (isFreshM3u8) {
            break;
          }
        }
      }
      if (!backupM3u8 && fallbackM3u8) {
        backupPlayerType = FallbackPlayerType;
        backupM3u8 = fallbackM3u8;
        debugLog('Ningún playerType vino limpio; aplicando fallback/filtrado de segmentos');
      } else if (!backupM3u8) {
        debugLog('Ningún playerType vino limpio; aplicando fallback/filtrado de segmentos');
      }
      if (backupM3u8) {
        textStr = backupM3u8;
        if (streamInfo.ActiveBackupPlayerType != backupPlayerType) {
          streamInfo.ActiveBackupPlayerType = backupPlayerType;
          debugLog('Bloqueando anuncio' + (streamInfo.IsMidroll ? ' (midroll)' : '') + ' usando:', backupPlayerType);
        }
      }
      const stripHevc = isHevc && streamInfo.ModifiedM3U8;
      const wasStrippingAdSegments = streamInfo.IsStrippingAdSegments;
      if (IsAdStrippingEnabled || stripHevc) {
        textStr = stripAdSegments(textStr, stripHevc, streamInfo);
      }
      if (wasStrippingAdSegments && !streamInfo.IsStrippingAdSegments) {
        debugLog('Recuperado desde filtrado de segmentos a stream limpio; reanudando reproductor');
        postMessage({ key: 'PauseResumePlayer' });
      }
    } else if (streamInfo.IsShowingAd) {
      debugLog('Anuncio finalizado, volviendo al stream principal');
      streamInfo.IsShowingAd = false;
      streamInfo.IsStrippingAdSegments = false;
      streamInfo.NumStrippedAdSegments = 0;
      streamInfo.ActiveBackupPlayerType = null;
      if (streamInfo.IsUsingModifiedM3U8 || ReloadPlayerAfterAd) {
        streamInfo.IsUsingModifiedM3U8 = false;
        streamInfo.LastPlayerReload = Date.now();
        postMessage({ key: 'ReloadPlayer' });
      } else {
        postMessage({ key: 'PauseResumePlayer' });
      }
    }

    postMessage({
      key: 'UpdateAdBlockBanner',
      isMidroll: streamInfo.IsMidroll,
      hasAds: streamInfo.IsShowingAd,
      isStrippingAdSegments: streamInfo.IsStrippingAdSegments,
      numStrippedAdSegments: streamInfo.NumStrippedAdSegments,
      activeBackupPlayerType: streamInfo.ActiveBackupPlayerType
    });
    return textStr;
  }

  function parseAttributes(str) {
    return Object.fromEntries(
      str.split(/(?:^|,)((?:[^=]*)=(?:"[^"]*"|[^,]*))/)
        .filter(Boolean)
        .map((x) => {
          const idx = x.indexOf('=');
          const key = x.substring(0, idx);
          const value = x.substring(idx + 1);
          const num = Number(value);
          return [key, Number.isNaN(num) ? (value.startsWith('"') ? JSON.parse(value) : value) : num];
        })
    );
  }

  function getAccessToken(channelName, playerType) {
    const body = {
      operationName: 'PlaybackAccessToken',
      variables: {
        isLive: true,
        login: channelName,
        isVod: false,
        vodID: '',
        playerType: playerType,
        platform: playerType == 'autoplay' ? 'android' : 'web'
      },
      extensions: {
        persistedQuery: {
          version: 1,
          sha256Hash: PlaybackAccessTokenHash
        }
      }
    };
    return gqlRequest(body, playerType);
  }

  function gqlRequest(body) {
    if (!GQLDeviceID) {
      GQLDeviceID = '';
      const dcharacters = 'abcdefghijklmnopqrstuvwxyz0123456789';
      const dcharactersLength = dcharacters.length;
      for (let i = 0; i < 32; i++) {
        GQLDeviceID += dcharacters.charAt(Math.floor(Math.random() * dcharactersLength));
      }
    }
    const headers = {
      'Client-ID': ClientID,
      'X-Device-Id': GQLDeviceID,
      ...(AuthorizationHeader && { 'Authorization': AuthorizationHeader }),
      ...(ClientIntegrityHeader && { 'Client-Integrity': ClientIntegrityHeader }),
      ...(ClientVersion && { 'Client-Version': ClientVersion }),
      ...(ClientSession && { 'Client-Session-Id': ClientSession })
    };
    return new Promise((resolve, reject) => {
      const requestId = Math.random().toString(36).substring(2, 15);
      const fetchRequest = {
        id: requestId,
        url: 'https://gql.twitch.tv/gql',
        options: {
          method: 'POST',
          body: JSON.stringify(body),
          headers
        }
      };
      pendingFetchRequests.set(requestId, { resolve, reject });
      postMessage({
        key: 'FetchRequest',
        value: fetchRequest
      });
    });
  }

  let playerForMonitoringBuffering = null;
  const playerBufferState = {
    channelName: null,
    hasStreamStarted: false,
    position: 0,
    bufferedPosition: 0,
    bufferDuration: 0,
    numSame: 0,
    lastFixTime: 0,
    isLive: true
  };

  function monitorPlayerState() {
    if (playerForMonitoringBuffering && !playerForMonitoringBuffering.player?.core) {
      playerForMonitoringBuffering = null;
    }
    if (opts.PlayerBufferingFix && opts.Enabled && playerForMonitoringBuffering) {
      try {
        const player = playerForMonitoringBuffering.player;
        const state = playerForMonitoringBuffering.state;
        if (
          state.props?.content?.type === 'live' &&
          !player.isPaused() &&
          !player.getHTMLVideoElement()?.ended &&
          playerBufferState.lastFixTime <= Date.now() - opts.PlayerBufferingMinRepeatDelay &&
          !isActivelyStrippingAds
        ) {
          const m3u8Url = player.core?.state?.path;
          if (m3u8Url) {
            const fileName = new URL(m3u8Url).pathname.split('/').pop();
            if (fileName?.endsWith('.m3u8')) {
              const channelName = fileName.slice(0, -5);
              if (playerBufferState.channelName != channelName) {
                playerBufferState.channelName = channelName;
                playerBufferState.hasStreamStarted = false;
                playerBufferState.numSame = 0;
              }
            }
          }
          if (player.getState() === 'Playing') {
            playerBufferState.hasStreamStarted = true;
          }
          const position = player.core?.state?.position;
          const bufferedPosition = player.core?.state?.bufferedPosition;
          const bufferDuration = player.getBufferDuration();
          if (position !== undefined && bufferedPosition !== undefined) {
            if (
              playerBufferState.hasStreamStarted &&
              (!opts.PlayerBufferingPrerollCheckEnabled || position > opts.PlayerBufferingPrerollCheckOffset) &&
              (playerBufferState.position == position || bufferDuration < opts.PlayerBufferingDangerZone) &&
              playerBufferState.bufferedPosition == bufferedPosition &&
              playerBufferState.bufferDuration >= bufferDuration &&
              (position != 0 || bufferedPosition != 0 || bufferDuration != 0)
            ) {
              playerBufferState.numSame++;
              if (playerBufferState.numSame == opts.PlayerBufferingSameStateCount) {
                mainDebugLog('Mitigando buffering atascado:', playerBufferState.position, playerBufferState.bufferedPosition, playerBufferState.bufferDuration);
                const isPausePlay = !opts.PlayerBufferingDoPlayerReload;
                const isReload = opts.PlayerBufferingDoPlayerReload;
                doTwitchPlayerTask(isPausePlay, isReload);
                playerBufferState.lastFixTime = Date.now();
                playerBufferState.numSame = 0;
              }
            } else {
              playerBufferState.numSame = 0;
            }
            playerBufferState.position = position;
            playerBufferState.bufferedPosition = bufferedPosition;
            playerBufferState.bufferDuration = bufferDuration;
          } else {
            playerBufferState.numSame = 0;
          }
        }
      } catch (err) {
        mainDebugLog('Error monitoreando buffering:', err);
        playerForMonitoringBuffering = null;
      }
    }
    if (!playerForMonitoringBuffering) {
      const playerAndState = getPlayerAndState();
      if (playerAndState && playerAndState.player && playerAndState.state) {
        playerForMonitoringBuffering = {
          player: playerAndState.player,
          state: playerAndState.state
        };
      }
    }
    const isLive = playerForMonitoringBuffering?.state?.props?.content?.type === 'live';
    if (playerBufferState.isLive && !isLive) {
      updateAdblockBanner({ hasAds: false });
    }
    playerBufferState.isLive = isLive;
    const currentChannel = getCurrentChannel();
    if (currentChannel !== lastReportedChannel) {
      lastReportedChannel = currentChannel;
      if (lastStatusSnapshot.hasAds || isActivelyStrippingAds || wasShowingAd) {
        updateAdblockBanner({
          hasAds: false,
          isMidroll: false,
          isStrippingAdSegments: false,
          numStrippedAdSegments: 0,
          activeBackupPlayerType: null
        });
      } else {
        emitStatusUpdate(lastStatusSnapshot);
      }
    }
    setTimeout(monitorPlayerState, opts.PlayerBufferingDelay || 600);
  }

  function updateAdblockBanner(data) {
    isActivelyStrippingAds = Boolean(data.isStrippingAdSegments);
    const hasAds = Boolean(data.hasAds);
    const incremented = !wasShowingAd && hasAds;
    if (incremented) {
      adsBlockedCount++;
    }
    wasShowingAd = hasAds;
    emitStatusUpdate(data, incremented);

    const playerRootDiv = document.querySelector('.video-player');
    if (playerRootDiv != null) {
      let adBlockDiv = playerRootDiv.querySelector('.pnb-adblock-overlay');
      if (adBlockDiv == null) {
        adBlockDiv = document.createElement('div');
        adBlockDiv.className = 'pnb-adblock-overlay';
        adBlockDiv.style.display = 'none';

        const noticeDiv = document.createElement('div');
        noticeDiv.className = 'pnb-adblock-notice';
        Object.assign(noticeDiv.style, {
          color: '#fff',
          background: 'rgba(24, 24, 27, 0.85)',
          borderLeft: '3px solid #9146FF',
          borderRadius: '4px',
          fontFamily: 'Inter, system-ui, sans-serif',
          fontSize: '12px',
          position: 'absolute',
          top: '10px',
          left: '10px',
          padding: '5px 9px',
          zIndex: '9999',
          pointerEvents: 'none'
        });

        const p = document.createElement('p');
        p.style.margin = '0';
        noticeDiv.appendChild(p);
        adBlockDiv.appendChild(noticeDiv);
        adBlockDiv.P = p;
        playerRootDiv.appendChild(adBlockDiv);
      }
      if (adBlockDiv != null) {
        const isEn = currentLanguage === 'en';
        const label = isEn
          ? 'PurpleNoBreak: Blocking ad'
            + (data.isMidroll ? ' (midroll)' : '')
            + (data.isStrippingAdSegments ? ' (stripping segments)' : '')
          : 'PurpleNoBreak: Bloqueando anuncio'
            + (data.isMidroll ? ' (midroll)' : '')
            + (data.isStrippingAdSegments ? ' (filtrando segmentos)' : '');
        adBlockDiv.P.textContent = label;
        const shouldShow = Boolean(
          opts.Enabled
          && opts.ShowBanner
          && hasAds
          && playerBufferState.isLive
          && !isMainChannelAllowed(getCurrentChannel())
        );
        adBlockDiv.style.display = shouldShow ? 'block' : 'none';
      }
    }
  }

  function getPlayerAndState() {
    function findReactNode(root, constraint) {
      if (root.stateNode && constraint(root.stateNode)) {
        return root.stateNode;
      }
      let node = root.child;
      while (node) {
        const result = findReactNode(node, constraint);
        if (result) {
          return result;
        }
        node = node.sibling;
      }
      return null;
    }

    function findReactRootNode() {
      let reactRootNode = null;
      const rootNode = document.querySelector('#root');
      if (rootNode && rootNode._reactRootContainer && rootNode._reactRootContainer._internalRoot && rootNode._reactRootContainer._internalRoot.current) {
        reactRootNode = rootNode._reactRootContainer._internalRoot.current;
      }
      if (reactRootNode == null && rootNode != null) {
        const containerName = Object.keys(rootNode).find((x) => x.startsWith('__reactContainer'));
        if (containerName != null) {
          reactRootNode = rootNode[containerName];
        }
      }
      return reactRootNode;
    }

    const reactRootNode = findReactRootNode();
    if (!reactRootNode) {
      return null;
    }
    let player = findReactNode(reactRootNode, (node) => node.setPlayerActive && node.props && node.props.mediaPlayerInstance);
    player = player && player.props && player.props.mediaPlayerInstance ? player.props.mediaPlayerInstance : null;
    if (player?.playerInstance) {
      player = player.playerInstance;
    }
    const playerState = findReactNode(reactRootNode, (node) => node.setSrc && node.setInitialPlaybackSettings);
    return {
      player: player,
      state: playerState
    };
  }

  function doTwitchPlayerTask(isPausePlay, isReload) {
    const playerAndState = getPlayerAndState();
    if (!playerAndState) {
      mainDebugLog('No se encontró el nodo raíz de React');
      return;
    }
    const player = playerAndState.player;
    const playerState = playerAndState.state;
    if (!player || !playerState) {
      mainDebugLog('No se encontró la instancia del reproductor');
      return;
    }
    if (player.isPaused() || player.core?.paused) {
      return;
    }
    playerBufferState.lastFixTime = Date.now();
    playerBufferState.numSame = 0;

    if (isPausePlay) {
      player.pause();
      player.play();
      return;
    }

    if (isReload) {
      const lsKeyQuality = 'video-quality';
      const lsKeyMuted = 'video-muted';
      const lsKeyVolume = 'volume';
      let currentQualityLS = null;
      let currentMutedLS = null;
      let currentVolumeLS = null;
      try {
        currentQualityLS = localStorage.getItem(lsKeyQuality);
        currentMutedLS = localStorage.getItem(lsKeyMuted);
        currentVolumeLS = localStorage.getItem(lsKeyVolume);
        if (localStorageHookFailed && player?.core?.state) {
          localStorage.setItem(lsKeyMuted, JSON.stringify({ default: player.core.state.muted }));
          localStorage.setItem(lsKeyVolume, player.core.state.volume);
        }
        if (localStorageHookFailed && player?.core?.state?.quality?.group) {
          localStorage.setItem(lsKeyQuality, JSON.stringify({ default: player.core.state.quality.group }));
        }
      } catch {}

      mainDebugLog('Recargando reproductor de Twitch');
      playerState.setSrc({ isNewMediaPlayerInstance: true, refreshAccessToken: true });
      postTwitchWorkerMessage('TriggeredPlayerReload');
      player.play();

      if (localStorageHookFailed && (currentQualityLS || currentMutedLS || currentVolumeLS)) {
        setTimeout(() => {
          try {
            if (currentQualityLS) localStorage.setItem(lsKeyQuality, currentQualityLS);
            if (currentMutedLS) localStorage.setItem(lsKeyMuted, currentMutedLS);
            if (currentVolumeLS) localStorage.setItem(lsKeyVolume, currentVolumeLS);
          } catch {}
        }, 3000);
      }
    }
  }

  function postTwitchWorkerMessage(key, value) {
    for (let i = twitchWorkers.length - 1; i >= 0; i--) {
      const worker = twitchWorkers[i];
      try {
        worker.postMessage({ key: key, value: value });
      } catch {
        twitchWorkers.splice(i, 1);
        const blobUrl = workerBlobUrls.get(worker);
        if (blobUrl) {
          URL.revokeObjectURL(blobUrl);
          workerBlobUrls.delete(worker);
        }
      }
    }
  }

  let realWindowFetch = window.fetch;

  async function handleWorkerFetchRequest(fetchRequest) {
    try {
      const response = await realWindowFetch(fetchRequest.url, fetchRequest.options);
      const responseBody = await response.text();
      return {
        id: fetchRequest.id,
        status: response.status,
        statusText: response.statusText,
        headers: Object.fromEntries(response.headers.entries()),
        body: responseBody
      };
    } catch (error) {
      return {
        id: fetchRequest.id,
        error: error.message
      };
    }
  }

  function hookFetch() {
    const realFetch = window.fetch;
    realWindowFetch = realFetch;
    window.fetch = function (url, init) {
      if (typeof url === 'string' && url.includes('gql') && init && init.headers) {
        const getHeader = (name) => (
          init.headers instanceof Headers
            ? init.headers.get(name)
            : init.headers[name]
        );
        let deviceId = getHeader('X-Device-Id');
        if (typeof deviceId !== 'string') {
          deviceId = getHeader('Device-ID');
        }
        if (typeof deviceId === 'string' && opts.GQLDeviceID != deviceId) {
          opts.GQLDeviceID = deviceId;
          postTwitchWorkerMessage('UpdateDeviceId', opts.GQLDeviceID);
        }
        const clientVersion = getHeader('Client-Version');
        if (typeof clientVersion === 'string' && clientVersion !== opts.ClientVersion) {
          postTwitchWorkerMessage('UpdateClientVersion', opts.ClientVersion = clientVersion);
        }
        const clientSession = getHeader('Client-Session-Id');
        if (typeof clientSession === 'string' && clientSession !== opts.ClientSession) {
          postTwitchWorkerMessage('UpdateClientSession', opts.ClientSession = clientSession);
        }
        const clientIntegrity = getHeader('Client-Integrity');
        if (typeof clientIntegrity === 'string' && clientIntegrity !== opts.ClientIntegrityHeader) {
          postTwitchWorkerMessage('UpdateClientIntegrityHeader', opts.ClientIntegrityHeader = clientIntegrity);
        }
        const authorization = getHeader('Authorization');
        if (typeof authorization === 'string' && authorization !== opts.AuthorizationHeader) {
          postTwitchWorkerMessage('UpdateAuthorizationHeader', opts.AuthorizationHeader = authorization);
        }

        if (opts.Enabled && !isMainChannelAllowed(getCurrentChannel())) {
          if (typeof init.body === 'string' && init.body.includes('PlaybackAccessToken') && init.body.includes('picture-by-picture')) {
            init.body = '';
          }
          if (opts.ForceAccessTokenPlayerType && typeof init.body === 'string' && init.body.includes('PlaybackAccessToken')) {
            try {
              let replacedPlayerType = '';
              const newBody = JSON.parse(init.body);
              if (Array.isArray(newBody)) {
                for (let i = 0; i < newBody.length; i++) {
                  if (newBody[i]?.variables?.playerType && newBody[i]?.variables?.playerType !== opts.ForceAccessTokenPlayerType) {
                    replacedPlayerType = newBody[i].variables.playerType;
                    newBody[i].variables.playerType = opts.ForceAccessTokenPlayerType;
                  }
                }
              } else {
                if (newBody?.variables?.playerType && newBody?.variables?.playerType !== opts.ForceAccessTokenPlayerType) {
                  replacedPlayerType = newBody.variables.playerType;
                  newBody.variables.playerType = opts.ForceAccessTokenPlayerType;
                }
              }
              if (replacedPlayerType) {
                mainDebugLog(`playerType '${replacedPlayerType}' -> '${opts.ForceAccessTokenPlayerType}'`);
                init.body = JSON.stringify(newBody);
              }
            } catch {}
          }
        }
      }
      return realFetch.apply(this, arguments);
    };
  }

  function onContentLoaded() {
    try {
      Object.defineProperty(document, 'visibilityState', {
        get() { return 'visible'; }
      });
    } catch {}
    const hidden = document.__lookupGetter__('hidden');
    const webkitHidden = document.__lookupGetter__('webkitHidden');
    try {
      Object.defineProperty(document, 'hidden', {
        get() { return false; }
      });
    } catch {}

    const block = (e) => {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
    };
    let wasVideoPlaying = true;
    const visibilityChange = (e) => {
      const isChrome = typeof chrome !== 'undefined';
      const videos = document.getElementsByTagName('video');
      if (videos.length > 0) {
        if ((hidden && hidden.apply(document) === true) || (webkitHidden && webkitHidden.apply(document) === true)) {
          wasVideoPlaying = !videos[0].paused && !videos[0].ended;
        } else {
          if (!playerBufferState.hasStreamStarted) {
            playerBufferState.hasStreamStarted = true;
          }
          if (isChrome && wasVideoPlaying && !videos[0].ended && videos[0].paused && videos[0].muted) {
            Promise.resolve(videos[0].play()).catch(() => {});
          }
        }
      }
      block(e);
    };
    document.addEventListener('visibilitychange', visibilityChange, true);
    document.addEventListener('webkitvisibilitychange', visibilityChange, true);
    document.addEventListener('mozvisibilitychange', visibilityChange, true);
    document.addEventListener('hasFocus', block, true);

    try {
      if (/Firefox/.test(navigator.userAgent)) {
        Object.defineProperty(document, 'mozHidden', {
          get() { return false; }
        });
      } else {
        Object.defineProperty(document, 'webkitHidden', {
          get() { return false; }
        });
      }
    } catch {}

    try {
      const keysToCache = ['video-quality', 'video-muted', 'volume', 'lowLatencyModeEnabled', 'persistenceEnabled'];
      const cachedValues = new Map();
      for (let i = 0; i < keysToCache.length; i++) {
        cachedValues.set(keysToCache[i], localStorage.getItem(keysToCache[i]));
      }
      const realSetItem = localStorage.setItem;
      localStorage.setItem = function (key, value) {
        if (cachedValues.has(key)) {
          cachedValues.set(key, value);
        }
        realSetItem.apply(this, arguments);
      };
      const realGetItem = localStorage.getItem;
      localStorage.getItem = function (key) {
        if (cachedValues.has(key)) {
          return cachedValues.get(key);
        }
        return realGetItem.apply(this, arguments);
      };
      if (!localStorage.getItem.toString().includes(Object.keys({ cachedValues })[0])) {
        localStorageHookFailed = true;
      }
    } catch (err) {
      mainDebugLog('localStorageHooks failed:', err);
      localStorageHookFailed = true;
    }
  }

  function syncDebugHelpers() {
    if (opts.DebugLogs) {
      window.reloadTwitchPlayer = () => {
        doTwitchPlayerTask(false, true);
      };
      window.simulateAds = (depth) => {
        if (depth === undefined || depth < 0) {
          console.log('[PurpleNoBreak] Se requiere un parámetro numérico (0 = desactivar, 1+ = simular anuncio)');
          return;
        }
        postTwitchWorkerMessage('SimulateAds', depth);
      };
      window.allSegmentsAreAdSegments = () => {
        postTwitchWorkerMessage('AllSegmentsAreAdSegments');
      };
    } else {
      try {
        delete window.reloadTwitchPlayer;
        delete window.simulateAds;
        delete window.allSegmentsAreAdSegments;
      } catch {}
    }
  }

  // Comunicación con bridge.js (ISOLATED world)
  window.addEventListener('message', (event) => {
    if (event.source !== window || event.origin !== window.location.origin || !event.data || event.data.source !== 'pnb-bridge') {
      return;
    }
    const { type, payload } = event.data;
    if (type === 'PNB_SET_SETTINGS' && payload) {
      if (typeof payload.enabled === 'boolean') opts.Enabled = payload.enabled;
      if (typeof payload.showBanner === 'boolean') opts.ShowBanner = payload.showBanner;
      if (typeof payload.debugLogs === 'boolean') opts.DebugLogs = payload.debugLogs;
      if (Array.isArray(payload.allowlist)) {
        opts.Allowlist = normalizeAllowlist(payload.allowlist);
      }
      if (typeof payload.language === 'string') {
        currentLanguage = resolveLanguage(payload.language);
      }
      syncDebugHelpers();
      postTwitchWorkerMessage('UpdateSettings', {
        enabled: opts.Enabled,
        showBanner: opts.ShowBanner,
        debugLogs: opts.DebugLogs,
        allowlist: opts.Allowlist
      });
      if (!opts.Enabled || isMainChannelAllowed(getCurrentChannel())) {
        updateAdblockBanner({ hasAds: false, isMidroll: false, isStrippingAdSegments: false, numStrippedAdSegments: 0 });
      } else if (lastStatusSnapshot.hasAds) {
        updateAdblockBanner(lastStatusSnapshot);
      } else {
        emitStatusUpdate(lastStatusSnapshot);
      }
      mainDebugLog('Ajustes aplicados:', {
        enabled: opts.Enabled,
        showBanner: opts.ShowBanner,
        debugLogs: opts.DebugLogs,
        allowlist: opts.Allowlist
      });
    } else if (type === 'PNB_RELOAD_PLAYER') {
      doTwitchPlayerTask(false, true);
    } else if (type === 'PNB_GET_STATUS') {
      emitStatusUpdate(lastStatusSnapshot);
    }
  });

  declareOptions(opts, cfg);
  syncDebugHelpers();
  hookWindowWorker();
  hookFetch();
  monitorPlayerState();
  if (document.readyState === 'complete' || document.readyState === 'loaded' || document.readyState === 'interactive') {
    onContentLoaded();
  } else {
    window.addEventListener('DOMContentLoaded', onContentLoaded);
  }

  emitStatusUpdate(lastStatusSnapshot);
})();
