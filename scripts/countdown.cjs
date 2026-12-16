const { _electron: electron } = require('playwright');
const path = require('node:path');
const assert = require('node:assert/strict');
async function waitState(page, predicate, timeout = 15000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    const state = await page.evaluate(() => window.buddy.getState());
    if (predicate(state)) return state;
    await new Promise(resolve => setTimeout(resolve, 150));
  }
  throw new Error(`State condition not met after ${timeout} ms`);
}
async function main() {
  const root = path.join(__dirname, '..');
  const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE;
  const app = await electron.launch({ args: [root, '--smoke', `--smoke-profile=${Date.now()}`, '--settings'], env });
  const errors = [];
  app.on('window', page => { page.on('pageerror', e => errors.push(e.message)); });
  try {
    const isPanel = p => p.url().endsWith('settings.html');
    const settings = app.windows().find(isPanel) || await app.waitForEvent('window', { predicate: isPanel });
    assert.ok(settings, 'settings window opens');
    await settings.waitForSelector('#hero-character[data-frame]');
    const reminder = app.windows().find(p => p.url().endsWith('reminder.html'));
    await settings.evaluate(() => window.buddy.command('pause', 'manual'));
    await settings.locator('[data-page=timer]').click();
    await settings.fill('#timer-event', '取衣服 <测试>');
    await settings.fill('#timer-minutes', '0');
    await settings.fill('#timer-seconds', '10');
    await settings.click('#timer-form button');
    await settings.waitForSelector('#timer-running');
    await settings.click('#timer-clear');
    await waitState(settings, s => !s.settings.countdown);
    await settings.fill('#timer-seconds', '2');
    await settings.click('#timer-form button');
    await settings.waitForSelector('#timer-running');
    await settings.evaluate(() => window.buddy.command('preview'));
    const original = await waitState(settings, s => s.preview && s.reminderEpisode);
    await waitState(settings, s => s.countdownEpisode);
    await reminder.waitForFunction(() => document.querySelector('#text').textContent === '取衣服 <测试>');
    await reminder.click('#ack', { force: true });
    const restored = await waitState(settings, s => s.preview && !s.settings.countdown);
    assert.equal(restored.reminderEpisode, original.reminderEpisode);
    await reminder.waitForFunction(name => document.querySelector('#name').textContent === name, original.activity.name);
    await reminder.click('#ack', { force: true });
    await waitState(settings, s => !s.preview);
    await settings.click('#timer-form button');
    await settings.waitForSelector('#timer-running');
    await settings.click('#close');
    await waitState(settings, s => s.countdownEpisode && s.status.paused);
    await reminder.waitForFunction(() => document.querySelector('#name').textContent === '时间到了！');
    assert.ok(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find(w => w.webContents.getURL().endsWith('reminder.html')).isVisible()));
    await reminder.click('#ack', { force: true });
    await waitState(settings, s => !s.settings.countdown && s.status.paused);
    assert.deepEqual(errors, []);
    console.log('Countdown desktop tests passed');
  } finally { await app.close(); }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
