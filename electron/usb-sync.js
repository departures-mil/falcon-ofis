'use strict';
const fs = require('fs');
const path = require('path');
const {promisify} = require('util');
const exec = promisify(require('child_process').execFile);

// -d selects one authorized physical USB device, excluding emulators and Wi-Fi ADB.
module.exports = async function prepareUsb(start) {
  const roots = [process.env.ANDROID_SDK_ROOT, process.env.ANDROID_HOME,
    path.join(process.env.LOCALAPPDATA || '', 'Android', 'Sdk')].filter(Boolean);
  const adb = roots.map(root => path.join(root, 'platform-tools', 'adb.exe')).find(p => fs.existsSync(p));
  if (!adb) return {ok:false, error:'Android SDK Platform-Tools bulunamadı.'};
  const run = args => exec(adb, ['-d', ...args], {windowsHide:true, timeout:10000});
  try {
    await run(['get-state']);
    const info = await start();
    if (!info.ok) return info;
    const endpoint = 'tcp:' + info.port;
    const list = (await run(['reverse', '--list'])).stdout.split(/\r?\n/);
    if (!list.some(line => line.trim().split(/\s+/).slice(-2).join(' ') === endpoint + ' ' + endpoint)) {
      await run(['reverse', '--no-rebind', endpoint, endpoint]);
    }
    return {ok:true};
  } catch {
    return {ok:false,error:'Tek bir telefonu veri kablosuyla bağlayın. Telefonda USB hata ayıklamayı açıp bu bilgisayara izin verin.'};
  }
};
