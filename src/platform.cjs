const path = require('node:path');

function loginSettings(platform, enabled, executable, root, packaged) {
  if (platform === 'darwin') {
    if (enabled && !packaged) throw new Error('请先安装 Mac 应用，再启用登录启动。');
    return { openAtLogin: enabled };
  }
  return { openAtLogin: enabled, path: executable, args: packaged ? ['--autostart'] : [root, '--autostart'] };
}

function probeCommand(platform, root, packaged) {
  if (platform === 'win32') return { file: 'powershell.exe', args: ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(root, 'native/foreground.ps1')] };
  if (platform === 'darwin') return packaged
    ? { file: path.join(root, 'native/foreground-mac'), args: [] }
    : { file: '/usr/bin/swift', args: [path.join(root, 'native/foreground-mac.swift')] };
  return null;
}

module.exports = { loginSettings, probeCommand };
