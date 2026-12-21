'use strict';
// v1.80.0: telefon güncellemesinin bilgisayardaki kopyası. Program arka planda (tepside de) açık olduğundan yeni telefon
// sürümünü kendisi indirir; aynı Wi‑Fi'deki eşleşmiş telefon güncellemeyi internete çıkmadan buradan alır
// (lan-server `/lan/telefon`, `/lan/telefon/parca`). Paket imzası ve SHA-256 denetlenmeden sunulmaz.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const pack = require('./update-pack');

const RAW = 'https://raw.githubusercontent.com/departures-mil/falcon-ofis/main/guncelleme/';
const PACK_RE = /^telefon-(yama-)?[0-9.]+(-[0-9.]+)?\.fopk$/;
const APK_RE = /^Falcon-Ofis-v\d+\.\d+\.\d+\.apk$/;
const NAME_RE = /^(?:telefon-(?:yama-)?[0-9.]+(?:-[0-9.]+)?\.fopk|Falcon-Ofis-v\d+\.\d+\.\d+\.apk)$/;
let dir = null;
let busy = false;
let state = { version: '', files: {} };

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');

function load() {
  try { state = JSON.parse(fs.readFileSync(path.join(dir, 'durum.json'), 'utf8')) || state; } catch (e) { /* ilk açılış */ }
  // kayıtlı ama diskte olmayan / boyutu tutmayan dosyalar sunulmaz
  const files = {};
  for (const [n, s] of Object.entries(state.files || {})) {
    if (!NAME_RE.test(n)) continue;
    try { if (fs.statSync(path.join(dir, n)).size === s) files[n] = s; } catch (e) { /* */ }
  }
  state.files = files;
}

async function get(url, ms) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal, cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return Buffer.from(await r.arrayBuffer());
  } finally { clearTimeout(t); }
}

async function cacheFile([name, size, hash], urls) {
  const file = path.join(dir, name);
  try {
    if (fs.statSync(file).size === size && sha(fs.readFileSync(file)) === hash) return;
  } catch { /* henüz yok */ }
  for (const url of urls) {
    try {
      const bytes = await get(url, 60000);
      if (bytes.length !== size || sha(bytes) !== hash) continue;
      fs.writeFileSync(file + '.tmp', bytes);
      fs.renameSync(file + '.tmp', file);
      return;
    } catch { /* sonraki kaynak */ }
  }
  throw new Error('telefon paketi: ' + name);
}

/** telefon.json'u okur; yeni sürüm varsa tam paketi ve yamaları indirir, doğrular, eskileri siler. */
async function refresh() {
  if (!dir || busy) return state;
  busy = true;
  try {
    const m = JSON.parse((await get(RAW + 'telefon.json?t=' + Date.now(), 20000)).toString('utf8'));
    if (!m || !m.version || !PACK_RE.test(m.file) || !m.sha256) return state;
    const want = [[m.file, Number(m.size), m.sha256]];
    for (const p of Object.values(m.patches || {})) if (p && PACK_RE.test(p.file)) want.push([p.file, Number(p.size), p.sha256]);
    const apk = APK_RE.test(m.apkFile) && m.apkFile === `Falcon-Ofis-v${m.apkVersion}.apk` &&
      Number(m.apkSize) > 0 && pack.verify('telefon-apk', m.apkVersion, m.apkSha256, m.apkSig)
      ? [m.apkFile, Number(m.apkSize), m.apkSha256] : null;
    if (state.manifest && state.version === m.version && want.every(([n, s]) => state.files[n] === s) &&
        (!apk || state.files[apk[0]] === apk[1])) return state;
    if (!pack.verify('telefon', m.version, m.sha256, m.sig)) throw new Error('imza');
    fs.mkdirSync(dir, { recursive: true });
    const files = {};
    for (const [n, s, h] of want) {
      await cacheFile([n, s, h], [RAW + n]);
      files[n] = s;
    }
    if (apk) {
      const [name, size] = apk;
      const release = `https://github.com/departures-mil/falcon-ofis/releases/download/v${m.apkVersion}/${name}`;
      try {
        await cacheFile(apk, [RAW + name, release]);
        files[name] = size;
      } catch { /* arayüz paketi sunulabilir, APK sonraki yenilemede yeniden denenir */ }
    }
    for (const f of fs.readdirSync(dir)) if (NAME_RE.test(f) && !files[f]) try { fs.rmSync(path.join(dir, f)); } catch (e) { /* */ }
    state = { version: m.version, files, manifest: m, at: new Date().toISOString() };
    fs.writeFileSync(path.join(dir, 'durum.json'), JSON.stringify(state));
    return state;
  } catch (e) {
    return state;
  } finally { busy = false; }
}

/** Doğrulanan tam dosya hazırsa eşleşmiş telefona sürüm bilgisi de verilir. */
function info() {
  const cached = state.manifest;
  const manifest = cached && state.files[cached.file] === Number(cached.size) ? cached : undefined;
  return { ok: !!state.version, version: state.version, files: state.files, manifest };
}

/** Bir dosyanın parçası (base64). En çok 4 MB. */
function part(name, start, len) {
  if (!NAME_RE.test(String(name)) || !(name in state.files)) return null;
  start = Math.max(0, Math.floor(Number(start) || 0));
  len = Math.min(4 * 1048576, Math.max(0, Math.floor(Number(len) || 0)));
  if (!len || start >= state.files[name]) return null;
  const fd = fs.openSync(path.join(dir, name), 'r');
  try {
    const b = Buffer.alloc(Math.min(len, state.files[name] - start));
    fs.readSync(fd, b, 0, b.length, start);
    return b.toString('base64');
  } finally { fs.closeSync(fd); }
}

/** Açılıştan 90 sn sonra, sonra 30 dakikada bir (internet yoksa sessizce geçer). */
function setup(d) {
  dir = d;
  load();
  setTimeout(() => refresh().catch(() => {}), 90000);
  setInterval(() => refresh().catch(() => {}), 30 * 60000);
}

module.exports = { setup, refresh, info, part, NAME_RE };
