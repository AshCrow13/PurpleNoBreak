import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function createStorageArea(initial = {}) {
  const data = { ...initial };
  return {
    data,
    async get(keys) {
      if (typeof keys === 'string') {
        return { [keys]: data[keys] };
      }
      if (Array.isArray(keys)) {
        const out = {};
        for (const k of keys) out[k] = data[k];
        return out;
      }
      if (keys && typeof keys === 'object') {
        const out = {};
        for (const [k, fallback] of Object.entries(keys)) {
          out[k] = data[k] !== undefined ? data[k] : fallback;
        }
        return out;
      }
      return { ...data };
    },
    async set(items) {
      Object.assign(data, items);
    },
    async remove(keys) {
      const list = Array.isArray(keys) ? keys : [keys];
      for (const k of list) delete data[k];
    }
  };
}

function loadBackgroundHarness(initialLocal = {}) {
  const local = createStorageArea(initialLocal);
  const session = createStorageArea();
  const badgeCalls = [];
  const installedListeners = [];
  const messageListeners = [];
  const removedListeners = [];

  const chrome = {
    storage: { local, session },
    action: {
      async setBadgeText(args) {
        badgeCalls.push({ fn: 'setBadgeText', ...args });
      },
      async setBadgeBackgroundColor(args) {
        badgeCalls.push({ fn: 'setBadgeBackgroundColor', ...args });
      }
    },
    runtime: {
      onInstalled: { addListener: (fn) => installedListeners.push(fn) },
      onMessage: { addListener: (fn) => messageListeners.push(fn) }
    },
    tabs: {
      onRemoved: { addListener: (fn) => removedListeners.push(fn) }
    }
  };

  const context = vm.createContext({ globalThis: null, chrome, Promise, Number, Object, Array });
  context.globalThis = context;

  vm.runInContext(fs.readFileSync(path.join(rootDir, 'src', 'shared.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(rootDir, 'src', 'background.js'), 'utf8'), context);

  async function sendMessage(message, sender = {}) {
    return new Promise((resolve) => {
      messageListeners[0](message, sender, resolve);
    });
  }

  return { local, session, badgeCalls, installedListeners, removedListeners, sendMessage };
}

function loadBridgeHarness(initialLocal = {}) {
  const local = createStorageArea(initialLocal);
  const storageChangedListeners = [];
  const runtimeMessageListeners = [];
  const runtimeSentMessages = [];
  const windowMessageListeners = [];
  const postedToMain = [];

  const windowObj = {
    location: { origin: 'https://www.twitch.tv' },
    addEventListener(type, fn) {
      if (type === 'message') windowMessageListeners.push(fn);
    },
    postMessage(msg, targetOrigin) {
      postedToMain.push({ msg, targetOrigin });
    }
  };
  windowObj.window = windowObj;

  const chrome = {
    storage: {
      local,
      onChanged: { addListener: (fn) => storageChangedListeners.push(fn) }
    },
    runtime: {
      onMessage: { addListener: (fn) => runtimeMessageListeners.push(fn) },
      async sendMessage(msg) {
        runtimeSentMessages.push(msg);
        return { ok: true };
      }
    }
  };

  const context = vm.createContext({
    globalThis: null,
    window: windowObj,
    chrome,
    Promise,
    Set,
    Array,
    Object,
    Boolean,
    String,
    setTimeout,
    clearTimeout
  });
  context.globalThis = context;

  vm.runInContext(fs.readFileSync(path.join(rootDir, 'src', 'shared.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(rootDir, 'src', 'bridge.js'), 'utf8'), context);

  return {
    windowObj,
    postedToMain,
    storageChangedListeners,
    runtimeMessageListeners,
    runtimeSentMessages,
    windowMessageListeners
  };
}

function toPlain(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

test('background onInstalled seeds missing defaults without overwriting existing keys', async () => {
  const harness = loadBackgroundHarness({ enabled: false, totalAdsBlocked: 5 });
  await harness.installedListeners[0]();

  assert.equal(harness.local.data.enabled, false);
  assert.equal(harness.local.data.totalAdsBlocked, 5);
  assert.equal(harness.local.data.showBanner, true);
  assert.deepEqual(toPlain(harness.local.data.allowlist), []);
  assert.equal(harness.local.data.language, 'auto');
});

test('background handles TAB_STATUS_UPDATE, GET_TAB_STATUS, badges, and tabs.onRemoved', async () => {
  const harness = loadBackgroundHarness({ totalAdsBlocked: 2 });

  const adRes = await harness.sendMessage(
    { type: 'TAB_STATUS_UPDATE', status: { enabled: true, hasAds: true, adBlockIncrement: true } },
    { tab: { id: 42 } }
  );
  assert.deepEqual(toPlain(adRes), { ok: true });
  assert.equal(harness.local.data.totalAdsBlocked, 3);
  assert.deepEqual(toPlain(harness.session.data.tabStatus_42), {
    enabled: true,
    hasAds: true,
    adBlockIncrement: true
  });
  assert.deepEqual(toPlain(harness.badgeCalls.slice(0, 2)), [
    { fn: 'setBadgeText', text: 'AD', tabId: 42 },
    { fn: 'setBadgeBackgroundColor', color: '#9146FF', tabId: 42 }
  ]);

  const offRes = await harness.sendMessage(
    { type: 'TAB_STATUS_UPDATE', status: { enabled: true, isChannelAllowlisted: true } },
    { tab: { id: 42 } }
  );
  assert.deepEqual(toPlain(offRes), { ok: true });
  assert.equal(harness.badgeCalls[2].text, 'OFF');

  const getRes = await harness.sendMessage({ type: 'GET_TAB_STATUS', tabId: 42 });
  assert.deepEqual(toPlain(getRes), { status: { enabled: true, isChannelAllowlisted: true } });

  const invalidGet = await harness.sendMessage({ type: 'GET_TAB_STATUS', tabId: 'bad' });
  assert.deepEqual(toPlain(invalidGet), { status: null });

  await harness.removedListeners[0](42);
  assert.equal(harness.session.data.tabStatus_42, undefined);
});

test('bridge syncs initial settings, forwards storage changes, and handles popup messages', async () => {
  const harness = loadBridgeHarness({
    enabled: true,
    showBanner: false,
    debugLogs: true,
    allowlist: ['ChannelOne'],
    language: 'en'
  });

  await new Promise((r) => setTimeout(r, 0));
  assert.equal(harness.postedToMain.length, 1);
  assert.equal(harness.postedToMain[0].msg.type, 'PNB_SET_SETTINGS');
  assert.deepEqual(toPlain(harness.postedToMain[0].msg.payload), {
    enabled: true,
    showBanner: false,
    debugLogs: true,
    allowlist: ['channelone'],
    language: 'en'
  });

  harness.storageChangedListeners[0](
    { allowlist: { newValue: ['StreamerA'] }, language: { newValue: 'invalid' } },
    'local'
  );
  assert.equal(harness.postedToMain.length, 2);
  assert.deepEqual(toPlain(harness.postedToMain[1].msg.payload), {
    allowlist: ['streamera'],
    language: 'auto'
  });

  const reloadRes = await new Promise((resolve) => {
    harness.runtimeMessageListeners[0]({ type: 'RELOAD_PLAYER' }, {}, resolve);
  });
  assert.deepEqual(toPlain(reloadRes), { ok: true });
  assert.equal(harness.postedToMain[2].msg.type, 'PNB_RELOAD_PLAYER');

  const statusPromise = new Promise((resolve) => {
    harness.runtimeMessageListeners[0]({ type: 'REQUEST_STATUS' }, {}, resolve);
  });
  assert.equal(harness.postedToMain[3].msg.type, 'PNB_GET_STATUS');

  harness.windowMessageListeners[0]({
    source: harness.windowObj,
    origin: 'https://www.twitch.tv',
    data: {
      source: 'pnb-main',
      type: 'PNB_STATUS_UPDATE',
      payload: { enabled: true, hasAds: false, tabAdsBlocked: 1 }
    }
  });

  const statusRes = await statusPromise;
  assert.deepEqual(toPlain(statusRes), {
    ok: true,
    status: { enabled: true, hasAds: false, tabAdsBlocked: 1 }
  });
  assert.deepEqual(toPlain(harness.runtimeSentMessages[0]), {
    type: 'TAB_STATUS_UPDATE',
    status: { enabled: true, hasAds: false, tabAdsBlocked: 1 }
  });
});
