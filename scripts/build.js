/**
 * PurpleNoBreak — Multi-browser build & packaging script (Firefox MV3 + Chrome MV3)
 * Zero external dependencies: uses built-in fs, path, and zlib.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.resolve(__dirname, '..');
const DIST_ROOT = path.join(ROOT, 'dist');
const ARTIFACTS_ROOT = path.join(ROOT, 'web-ext-artifacts');

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function toDosTimeDate(date) {
  const year = Math.max(1980, date.getFullYear());
  const dosTime =
    ((date.getHours() & 0x1f) << 11) |
    ((date.getMinutes() & 0x3f) << 5) |
    ((date.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((year - 1980) & 0x7f) << 9) |
    (((date.getMonth() + 1) & 0x0f) << 5) |
    (date.getDate() & 0x1f);
  return { dosTime, dosDate };
}

function walkFiles(dirPath, baseDir = dirPath) {
  const results = [];
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const absPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(absPath, baseDir));
    } else if (entry.isFile()) {
      const relPosix = path.relative(baseDir, absPath).split(path.sep).join('/');
      results.push({ absPath, relPosix });
    }
  }
  return results;
}

function createZipBuffer(sourceDir) {
  const files = walkFiles(sourceDir);
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const file of files) {
    const raw = fs.readFileSync(file.absPath);
    const stat = fs.statSync(file.absPath);
    const { dosTime, dosDate } = toDosTimeDate(stat.mtime);
    const crc = crc32(raw);
    const deflated = zlib.deflateRawSync(raw);
    const useDeflate = deflated.length < raw.length;
    const payload = useDeflate ? deflated : raw;
    const method = useDeflate ? 8 : 0;
    const nameBuf = Buffer.from(file.relPosix, 'utf8');

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6);
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(payload.length, 18);
    localHeader.writeUInt32LE(raw.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, payload);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(payload.length, 20);
    centralHeader.writeUInt32LE(raw.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + payload.length;
  }

  const centralDirSize = centralParts.reduce((sum, buf) => sum + buf.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralDirSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, ...centralParts, eocd]);
}

function copyTreeFiltered(srcDir, destDir, shouldInclude) {
  fs.mkdirSync(destDir, { recursive: true });
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    const relPosix = path.relative(ROOT, srcPath).split(path.sep).join('/');
    if (!shouldInclude(relPosix, entry)) {
      continue;
    }
    if (entry.isDirectory()) {
      copyTreeFiltered(srcPath, destPath, shouldInclude);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, relPath), 'utf8'));
}

function parseTargetArg(argv) {
  const idx = argv.indexOf('--target');
  const raw = idx !== -1 ? argv[idx + 1] : 'all';
  if (raw !== 'firefox' && raw !== 'chrome' && raw !== 'all') {
    throw new Error(`Invalid --target "${raw}". Expected firefox, chrome, or all.`);
  }
  return raw;
}

function buildTarget(target, version) {
  const outDir = path.join(DIST_ROOT, target);
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  const manifestSrc = target === 'chrome'
    ? path.join(ROOT, 'manifests', 'chrome.json')
    : path.join(ROOT, 'manifest.json');
  fs.copyFileSync(manifestSrc, path.join(outDir, 'manifest.json'));

  copyTreeFiltered(path.join(ROOT, 'icons'), path.join(outDir, 'icons'), () => true);
  copyTreeFiltered(path.join(ROOT, 'src'), path.join(outDir, 'src'), (relPosix) => {
    if (target === 'firefox' && relPosix === 'src/service-worker.js') {
      return false;
    }
    return true;
  });

  fs.mkdirSync(ARTIFACTS_ROOT, { recursive: true });
  const zipName = `purplenobreak-${version}-${target}.zip`;
  const zipPath = path.join(ARTIFACTS_ROOT, zipName);
  const zipBuffer = createZipBuffer(outDir);
  fs.writeFileSync(zipPath, zipBuffer);

  const kb = (zipBuffer.length / 1024).toFixed(1);
  console.log(`[build:${target}] dist/${target}/ + web-ext-artifacts/${zipName} (${kb} KB)`);
}

function main() {
  const targetArg = parseTargetArg(process.argv.slice(2));
  const pkg = readJson('package.json');
  const firefoxManifest = readJson('manifest.json');
  const chromeManifest = readJson('manifests/chrome.json');

  if (pkg.version !== firefoxManifest.version || pkg.version !== chromeManifest.version) {
    throw new Error(
      `Version mismatch: package.json=${pkg.version}, manifest.json=${firefoxManifest.version}, manifests/chrome.json=${chromeManifest.version}`
    );
  }

  const targets = targetArg === 'all' ? ['firefox', 'chrome'] : [targetArg];
  for (const target of targets) {
    buildTarget(target, pkg.version);
  }
}

main();
