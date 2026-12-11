'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const pack = require('../electron/update-pack');

const [version, input, output, mode] = process.argv.slice(2);
assert.match(version, /^\d+\.\d+\.\d+$/);
const manifestFile = path.join(input, 'telefon.json');
const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
assert.equal(manifest.version, version);
assert.equal(manifest.apkVersion, version);
assert.equal(manifest.apkFile, `Falcon-Ofis-v${version}.apk`);
assert.equal(manifest.file, `telefon-${version}.fopk`);
assert.ok(Number.isSafeInteger(manifest.minShell) && manifest.minShell >= 8);
assert.ok(pack.verify('telefon', version, manifest.sha256, manifest.sig), 'Telefon paketi imzası');
assert.ok(pack.verify('telefon', version, manifest.raw.sha256, manifest.raw.sig), 'Ham telefon paketi imzası');
assert.ok(pack.verify('telefon-apk', version, manifest.apkSha256, manifest.apkSig), 'APK paket imzası');

const files = [
  [manifest.file, manifest.size, manifest.sha256],
  [manifest.apkFile, manifest.apkSize, manifest.apkSha256],
];
for (const [from, patch] of Object.entries(manifest.patches || {})) {
  assert.match(from, /^\d+\.\d+\.\d+$/);
  assert.equal(patch.file, `telefon-yama-${from}-${version}.fopk`);
  files.push([patch.file, patch.size, patch.sha256]);
}
for (const [file, size, sha256] of files) {
  const bytes = fs.readFileSync(path.join(input, file));
  assert.equal(bytes.length, size, file);
  assert.equal(pack.sha256(bytes), sha256, file);
}

fs.mkdirSync(output, { recursive: true });
if (mode === '--replace') {
  for (const file of fs.readdirSync(output)) {
    if (/^telefon-.*\.fopk$|^Falcon-Ofis-.*\.apk$/.test(file)) fs.unlinkSync(path.join(output, file));
  }
}
for (const [file] of files) fs.copyFileSync(path.join(input, file), path.join(output, file));
fs.copyFileSync(manifestFile, path.join(output, 'telefon.json'));
