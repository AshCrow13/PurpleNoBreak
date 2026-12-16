import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

test('build script produces firefox and chrome distributions and zip artifacts', () => {
  execFileSync(process.execPath, [path.join(rootDir, 'scripts', 'build.js'), '--target', 'all'], {
    cwd: rootDir,
    stdio: 'pipe'
  });

  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
  const chromeManifest = JSON.parse(fs.readFileSync(path.join(rootDir, 'dist', 'chrome', 'manifest.json'), 'utf8'));
  const firefoxManifest = JSON.parse(fs.readFileSync(path.join(rootDir, 'dist', 'firefox', 'manifest.json'), 'utf8'));

  assert.equal(chromeManifest.version, pkg.version);
  assert.equal(firefoxManifest.version, pkg.version);
  assert.equal(fs.existsSync(path.join(rootDir, 'dist', 'chrome', 'src', 'service-worker.js')), true);
  assert.equal(fs.existsSync(path.join(rootDir, 'dist', 'firefox', 'src', 'service-worker.js')), false);

  const chromeZip = path.join(rootDir, 'web-ext-artifacts', `purplenobreak-${pkg.version}-chrome.zip`);
  const firefoxZip = path.join(rootDir, 'web-ext-artifacts', `purplenobreak-${pkg.version}-firefox.zip`);
  assert.equal(fs.existsSync(chromeZip), true);
  assert.equal(fs.existsSync(firefoxZip), true);
  assert.ok(fs.statSync(chromeZip).size > 0);
  assert.ok(fs.statSync(firefoxZip).size > 0);
});
