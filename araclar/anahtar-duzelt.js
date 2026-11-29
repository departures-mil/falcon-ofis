#!/usr/bin/env node
// Telefon imza anahtarını (depo sırrı TELEFON_OZEL_ANAHTAR) yapıştırma bozulmalarından arındırır ve doğrular.
//   node araclar/anahtar-duzelt.js <anahtar.pem>   → dosyayı düzgün PEM olarak yeniden yazar; olmazsa çıkış 1
// Onarılanlar: BOM, \r, tırnak, satır başı/sonu boşlukları, tek satıra birleşmiş PEM, başlıksız base64 gövde,
// base64 ile kodlanmış PEM dosyası. Ayrıca açık anahtarın update-pack.js'teki PUBLIC_KEY_B64 ile eşleştiği denetlenir.
// Anahtarın kendisi ASLA yazdırılmaz; yalnız biçim ipucu.
'use strict';
const fs = require('fs');
const crypto = require('crypto');
const path = require('path');

const file = process.argv[2];
const raw = fs.readFileSync(file, 'utf8');

function tryKey(pem) {
  try { return crypto.createPrivateKey(pem); } catch { return null; }
}
function wrap(type, body) {
  return `-----BEGIN ${type}-----\n${body.match(/.{1,64}/g).join('\n')}\n-----END ${type}-----\n`;
}
function candidates(text) {
  const out = [];
  let t = text.replace(/^\uFEFF/, '').replace(/\r/g, '').trim().replace(/^["']|["']$/g, '').trim();
  t = t.replace(/\\n/g, '\n');
  out.push(t + '\n');
  out.push(t.split('\n').map((l) => l.trim()).filter(Boolean).join('\n') + '\n');
  const m = t.match(/-----BEGIN ([A-Z ]+)-----([\s\S]*?)-----END \1-----/);
  if (m) out.push(wrap(m[1], m[2].replace(/[^A-Za-z0-9+/=]/g, '')));
  const bare = t.replace(/-----[A-Z ]+-----/g, '').replace(/[^A-Za-z0-9+/=]/g, '');
  if (bare.length > 40) {
    for (const ty of ['PRIVATE KEY', 'EC PRIVATE KEY', 'RSA PRIVATE KEY']) out.push(wrap(ty, bare));
    // base64 ile kodlanmış bütün PEM dosyası
    try {
      const dec = Buffer.from(bare, 'base64').toString('utf8');
      if (/-----BEGIN /.test(dec) && dec !== text) out.push(...candidates(dec));
    } catch { /* yok */ }
    // DER (pkcs8 / sec1)
    try {
      const der = Buffer.from(bare, 'base64');
      for (const type of ['pkcs8', 'sec1', 'pkcs1']) {
        try { out.push(crypto.createPrivateKey({ key: der, format: 'der', type }).export({ format: 'pem', type: 'pkcs8' })); } catch { /* yok */ }
      }
    } catch { /* yok */ }
  }
  return out;
}

let ok = null;
for (const c of candidates(raw)) { const k = tryKey(c); if (k) { ok = k; break; } }

if (!ok) {
  const t = raw.replace(/^\uFEFF/, '');
  const hdr = (t.match(/-----BEGIN ([A-Z ]+)-----/) || [])[1];
  console.error('::error::TELEFON_OZEL_ANAHTAR okunamadı. Biçim ipucu: uzunluk ' + t.length + ' karakter, '
    + (t.split(/\n/).length) + ' satır, başlık: ' + (hdr ? '«BEGIN ' + hdr + '»' : 'YOK')
    + (/PUBLIC KEY/.test(hdr || '') ? ' — bu AÇIK anahtar; ozel-anahtar.pem dosyasının içeriği gerekli' : '')
    + (/ENCRYPTED/.test(hdr || '') ? ' — şifreli anahtar desteklenmez' : ''));
  process.exit(1);
}

const pemOut = ok.export({ format: 'pem', type: 'pkcs8' });
// açık anahtar programdakiyle aynı mı?
const src = fs.readFileSync(path.join(__dirname, '..', 'electron', 'update-pack.js'), 'utf8');
const want = (src.match(/PUBLIC_KEY_B64\s*=\s*['"`]([A-Za-z0-9+/=]+)['"`]/) || [])[1];
const have = crypto.createPublicKey(ok).export({ format: 'der', type: 'spki' }).toString('base64');
if (want && want !== have) {
  console.error('::error::TELEFON_OZEL_ANAHTAR geçerli bir anahtar ama programın açık anahtarıyla EŞLEŞMİYOR (yanlış dosya). '
    + 'C:\\Claude Programlarım\\_Anahtarlar\\FalconOfis\\ozel-anahtar.pem içeriği gerekli.');
  process.exit(1);
}
fs.writeFileSync(file, pemOut, { mode: 0o600 });
console.log('anahtar tamam (' + ok.asymmetricKeyType + (want ? ', açık anahtar eşleşti' : '') + ')');
