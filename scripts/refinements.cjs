const { _electron: electron } = require('playwright');
const path = require('node:path');
const assert = require('node:assert/strict');
const fs = require('node:fs');
async function run() {
  const root = path.join(__dirname, '..'), env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE;
  const app = await electron.launch({ args: [root, '--smoke', `--smoke-profile=${Date.now()}`, '--settings'], env });
  const errors = []; app.on('window', page => page.on('pageerror', error => errors.push(error.message)));
  try {
    let panel;
    for (let i = 0; i < 100 && !panel; i++) { panel = app.windows().find(w => w.url().endsWith('settings.html')); if (!panel) await new Promise(r => setTimeout(r, 100)); }
    assert.ok(panel); await panel.waitForSelector('#hero-character[data-frame]');
    await app.evaluate(({ Menu }) => {
      const original = Menu.buildFromTemplate.bind(Menu);
      Menu.buildFromTemplate = template => {
        const menu = original(template);
        const size = menu.items.find(i => i.label.startsWith('角色大小'));
        if (size) globalThis.buddySizeMenu = { label: size.label, items: size.submenu.items.map(i => ({ label: i.label, checked: i.checked, visible: i.visible, type: i.type })) };
        return menu;
      };
    });
    await panel.evaluate(() => window.buddy.command('size', 80));
    let menu = await app.evaluate(() => globalThis.buddySizeMenu);
    assert.ok(menu.items.some(i => i.label.includes('80') && i.checked && i.type === 'radio'));
    await panel.evaluate(() => window.buddy.command('size', 95));
    menu = await app.evaluate(() => globalThis.buddySizeMenu);
    assert.ok(menu.items.some(i => i.label.includes('95') && i.checked && i.visible));
    await panel.evaluate(() => window.buddy.command('size-panel'));
    let popup;
    for (let i = 0; i < 50 && !popup; i++) { popup = app.windows().find(w => w.url().endsWith('size.html')); if (!popup) await new Promise(r => setTimeout(r, 100)); }
    await popup.waitForSelector('#size');
    await popup.locator('#size').fill('60');
    for (let i = 0; i < 50; i++) { if ((await panel.evaluate(() => window.buddy.getState())).settings.petSize === 60) break; await new Promise(r => setTimeout(r, 100)); }
    assert.equal((await panel.evaluate(() => window.buddy.getState())).settings.petSize, 60);
    await popup.screenshot({ path: path.join(root, 'artifacts/12-size-slider.png') });
    await panel.evaluate(() => window.buddy.command('size-close'));
    const visiblePet = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find(w => w.getTitle() === '吉伊 · 桌面陪伴').isVisible());
    assert.equal(await visiblePet(), true);
    await panel.evaluate(() => window.buddy.command('preview'));
    assert.equal(await visiblePet(), false, 'reminder must not leave a second pet on the desktop');
    const reminder = app.windows().find(w => w.url().endsWith('reminder.html'));
    const scale = reminder.locator('#reminder-scale');
    const bounds = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()
      .find(w => w.webContents.getURL().endsWith('reminder.html')).getBounds());
    const original = await bounds();
    const episode = (await panel.evaluate(() => window.buddy.getState())).reminderEpisode;
    const drag = await scale.boundingBox();
    await reminder.mouse.move(drag.x + drag.width / 3, drag.y + drag.height / 2);
    await reminder.mouse.down();
    await reminder.mouse.move(drag.x, drag.y + drag.height / 2, { steps: 5 });
    await reminder.waitForFunction(() => innerWidth === 306);
    await reminder.mouse.up();
    await reminder.screenshot({ path: path.join(root, 'artifacts/reminder-small.png') });
    await reminder.click('#larger');
    await reminder.waitForFunction(() => innerWidth === 326);
    await reminder.click('#smaller');
    await reminder.waitForFunction(() => innerWidth === 306);
    await reminder.click('#scale-value');
    await reminder.waitForFunction(() => innerWidth === 408);
    await scale.fill('150');
    await reminder.waitForFunction(() => innerWidth === 612);
    const big = await bounds();
    assert.equal(big.x + big.width, original.x + original.width);
    assert.equal(big.y + big.height, original.y + original.height);
    assert.equal((await panel.evaluate(() => window.buddy.getState())).reminderEpisode, episode);
    await reminder.screenshot({ path: path.join(root, 'artifacts/reminder-large.png') });
    await reminder.click('#ack');
    await panel.evaluate(() => window.buddy.command('preview'));
    assert.deepEqual(await bounds(), big);
    assert.equal((await panel.evaluate(() => window.buddy.getState())).settings.petVisible, true, 'temporary hiding preserves preference');
    await panel.evaluate(() => window.buddy.command('ack'));
    assert.equal(await visiblePet(), true, 'acknowledgement restores pet');
    await panel.evaluate(() => window.buddy.command('visibility'));
    await panel.evaluate(() => window.buddy.command('preview'));
    await panel.evaluate(() => window.buddy.command('ack'));
    assert.equal(await visiblePet(), false, 'manual hiding remains respected');
    await panel.evaluate(() => window.buddy.command('visibility'));
    await panel.evaluate(() => window.buddy.command('size', 120));
    await panel.locator('[data-page=preferences]').click();
    assert.equal(await panel.locator('#pet-size').getAttribute('min'), '60');
    assert.equal(await panel.locator('#pet-size').inputValue(), '120');
    const pet = app.windows().find(w => w.url().endsWith('pet.html'));
    await panel.selectOption('#preferences-character', 'hachiware');
    await pet.waitForFunction(() => document.querySelector('#whisper').textContent.includes('小八'));
    const slider = panel.locator('#pet-size');
    const box = await slider.boundingBox();
    await panel.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await panel.mouse.down();
    await pet.waitForFunction(() => document.querySelector('canvas').clientWidth > 120);
    await panel.mouse.move(box.x, box.y + box.height / 2, { steps: 12 });
    await pet.waitForFunction(() => document.querySelector('canvas').clientWidth === 60);
    await panel.mouse.up();
    assert.equal(await slider.inputValue(), '60');
    assert.ok(await panel.locator('.toggle-row small').first().evaluate(el => parseFloat(getComputedStyle(el).fontSize)) >= 13);
    await panel.screenshot({ path: path.join(root, 'artifacts/13-larger-text.png') });
    await panel.locator('[data-page=home]').click();
    assert.equal(await panel.inputValue('#home-character'), 'hachiware');
    await panel.selectOption('#home-character', 'usagi');
    await pet.waitForFunction(() => document.querySelector('#whisper').textContent.includes('乌萨奇'));
    assert.equal(await panel.inputValue('#preferences-character'), 'usagi');
    assert.ok(await pet.evaluate(() => {
      const hint = document.querySelector('#whisper').getBoundingClientRect();
      const sprite = document.querySelector('canvas').getBoundingClientRect();
      return hint.left >= 0 && hint.right <= innerWidth && hint.bottom <= innerHeight &&
        hint.top >= sprite.bottom && sprite.width === 60 && sprite.height === 60;
    }), 'the longest hint fits below the smallest pet');
    await panel.evaluate(() => window.buddy.command('animation', 'office'));
    const canvas = panel.locator('#hero-character');
    await panel.waitForFunction(() => document.querySelector('#hero-character').dataset.animation === 'office');
    const frame = await canvas.getAttribute('data-frame');
    await new Promise(r => setTimeout(r, 350));
    assert.equal(await canvas.getAttribute('data-frame'), frame, 'office frame lasts longer than the original 320ms');
    await panel.screenshot({ path: path.join(root, 'artifacts/14-refined-home.png') });
    assert.deepEqual(errors, []);
    console.log('Refinements passed: checked native size menu, custom size, live slider down to 60, single reminder character, visibility restoration, larger type, slower animation.');
  } finally { await app.close(); }
}
run().catch(e => { console.error(e); process.exitCode = 1; });
