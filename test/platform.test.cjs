const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loginSettings, probeCommand } = require('../src/platform.cjs');

test('Mac login items use the application service without Windows arguments', () => {
  assert.deepEqual(loginSettings('darwin', true, '/app/exe', '/source', true), { openAtLogin: true });
  assert.throws(() => loginSettings('darwin', true, '/exe', '/source', false), /安装/);
  assert.deepEqual(loginSettings('darwin', false, '/exe', '/source', false), { openAtLogin: false });
});
test('Windows development and packaged login arguments are preserved', () => {
  assert.deepEqual(loginSettings('win32', true, 'app.exe', 'source', false), { openAtLogin: true, path: 'app.exe', args: ['source', '--autostart'] });
  assert.deepEqual(loginSettings('win32', false, 'app.exe', 'source', true).args, ['--autostart']);
});
test('Mac selects bundled helper for release and Swift source for development', () => {
  assert.match(probeCommand('darwin', '/resources', true).file, /foreground-mac$/);
  assert.deepEqual(probeCommand('darwin', '/source', false).file, '/usr/bin/swift');
  assert.match(probeCommand('darwin', '/source', false).args[0], /foreground-mac\.swift$/);
  assert.equal(probeCommand('win32', '/source', false).file, 'powershell.exe');
  assert.equal(probeCommand('linux', '/source', false), null);
});
