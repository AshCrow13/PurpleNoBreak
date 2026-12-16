import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

require(path.resolve(__dirname, '../src/shared.js'));
const shared = globalThis.PNB_SHARED;

test('isTwitchHostname validates twitch.tv and subdomains', () => {
  assert.equal(shared.isTwitchHostname('twitch.tv'), true);
  assert.equal(shared.isTwitchHostname('www.twitch.tv'), true);
  assert.equal(shared.isTwitchHostname('m.twitch.tv'), true);
  assert.equal(shared.isTwitchHostname('notwitch.tv'), false);
  assert.equal(shared.isTwitchHostname('twitch.tv.evil.com'), false);
  assert.equal(shared.isTwitchHostname(''), false);
});

test('extractChannelFromUrl extracts channel names and ignores reserved paths', () => {
  assert.equal(shared.extractChannelFromUrl('https://www.twitch.tv/Shroud'), 'shroud');
  assert.equal(shared.extractChannelFromUrl('https://www.twitch.tv/popout/ibai/chat'), 'ibai');
  assert.equal(shared.extractChannelFromUrl('https://www.twitch.tv/moderator/rubius'), 'rubius');
  assert.equal(shared.extractChannelFromUrl('https://www.twitch.tv/directory/following'), null);
  assert.equal(shared.extractChannelFromUrl('https://www.twitch.tv/settings/profile'), null);
  assert.equal(shared.extractChannelFromUrl('https://example.com/shroud'), null);
  assert.equal(shared.extractChannelFromUrl('not-a-url'), null);
});

test('resolveLanguage resolves explicit and auto languages', () => {
  assert.equal(shared.resolveLanguage('es', 'en-US'), 'es');
  assert.equal(shared.resolveLanguage('en', 'es-ES'), 'en');
  assert.equal(shared.resolveLanguage('auto', 'es-MX'), 'es');
  assert.equal(shared.resolveLanguage('auto', 'en-US'), 'en');
  assert.equal(shared.resolveLanguage('unknown', 'fr-FR'), 'en');
});

test('normalizeAllowlist lowercases entries and handles non-arrays', () => {
  assert.deepEqual(shared.normalizeAllowlist(['Shroud', 'IBAI', 'Test_1']), ['shroud', 'ibai', 'test_1']);
  assert.deepEqual(shared.normalizeAllowlist(null), []);
  assert.deepEqual(shared.normalizeAllowlist('shroud'), []);
});

test('createDefaultSettings returns fresh mutable allowlist', () => {
  const a = shared.createDefaultSettings();
  const b = shared.createDefaultSettings();
  a.allowlist.push('test');
  assert.deepEqual(b.allowlist, []);
  assert.equal(a.enabled, true);
});
