const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
if (process.platform !== 'darwin') {
  console.error('Mac 安装包需要在 macOS 上构建（包含 Swift 全屏检测组件）。');
  process.exit(1);
}
const args = process.argv.slice(2);
if (args.some(arg => !['--dir', '--arm64', '--x64'].includes(arg))) {
  console.error('支持参数：--dir、--arm64、--x64');
  process.exit(1);
}
const arches = args.includes('--arm64') || args.includes('--x64')
  ? ['arm64', 'x64'].filter(arch => args.includes(`--${arch}`)) : ['arm64', 'x64'];
function run(file, args, env = process.env) {
  const result = spawnSync(file, args, { cwd: root, stdio: 'inherit', env });
  if (result.error) console.error(result.error.message);
  if (result.status !== 0) process.exit(result.status || 1);
}
for (const arch of arches) {
  const dir = path.join(root, 'native/bin', arch);
  fs.mkdirSync(dir, { recursive: true });
  run('/usr/bin/xcrun', ['swiftc', '-O', '-target', `${arch === 'x64' ? 'x86_64' : arch}-apple-macosx12.0`, path.join(root, 'native/foreground-mac.swift'), '-o', path.join(dir, 'foreground-mac')]);
}
const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE;
run(require('electron'), [path.join(root, 'scripts/make-icon.cjs')], env);
run(process.execPath, [path.join(root, 'node_modules/electron-builder/cli.js'), '--mac', '--publish', 'never', ...(args.includes('--dir') ? ['--dir'] : []), ...arches.map(arch => `--${arch}`)]);
