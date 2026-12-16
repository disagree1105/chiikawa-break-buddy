const { spawnSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const root = path.join(__dirname, '..');
const iconEnv = { ...process.env }; delete iconEnv.ELECTRON_RUN_AS_NODE;
const icon = spawnSync(require('electron'), [path.join(root, 'scripts/make-icon.cjs')], { cwd: root, stdio: 'inherit', windowsHide: true, env: iconEnv });
if (icon.status !== 0) process.exit(icon.status || 1);
const r = spawnSync(process.execPath, [path.join(root, 'node_modules/electron-builder/cli.js'), '--win', 'dir', '--x64'], { cwd: root, stdio: 'inherit' });
if (r.status !== 0) process.exit(r.status || 1);
fs.writeFileSync(path.join(root, 'release/win-unpacked/使用说明.txt'), '\uFEFF请先全部解压到固定文件夹，再双击 Chiikawa Break Buddy.exe。请保留同目录的所有文件。\r\n右键桌宠或任务栏托盘图标可打开设置或退出。关闭设置窗口后仍会继续运行。\r\n');
const zip = path.join(root, `release/Chiikawa-Break-Buddy-${require('../package.json').version}-win-x64.zip`);
const source = path.join(root, 'release/win-unpacked');
const temp = zip + '.' + process.pid + '.partial';
// Publish only after .NET has closed the ZIP and written its central directory.
const cmd = [
  "$ErrorActionPreference = 'Stop'",
  'Add-Type -AssemblyName System.IO.Compression.FileSystem',
  '[System.IO.Compression.ZipFile]::CreateFromDirectory($env:BUDDY_PACKAGE_SOURCE, $env:BUDDY_PACKAGE_ZIP, [System.IO.Compression.CompressionLevel]::Optimal, $false, [System.Text.Encoding]::UTF8)'
].join('; ');
const z = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', cmd], { windowsHide: true, stdio: 'inherit', env: { ...process.env, BUDDY_PACKAGE_SOURCE: source, BUDDY_PACKAGE_ZIP: temp } });
if (z.status !== 0) process.exit(z.status || 1);
fs.renameSync(temp, zip);
