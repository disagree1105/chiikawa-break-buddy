const { _electron: electron } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const catalog = require('../src/appearance.json');
const root = path.join(__dirname, '..');
async function until(check, timeout = 12000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) { if (await check()) return; await new Promise(r => setTimeout(r, 80)); }
  throw new Error('Wardrobe condition timed out');
}
async function main() {
  for (const c of catalog.characters) for (const s of catalog.skins) assert.ok(fs.existsSync(path.join(root, `assets/${c.id}/${s.id}-atlas.png`)), `missing ${c.id}/${s.id}`);
  const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE;
  const profile = Date.now();
  let app = await electron.launch({ args: [root, '--smoke', `--smoke-profile=${profile}`, '--settings'], env });
  const errors = [];
  const contact = [];
  app.on('window', page => page.on('pageerror', e => errors.push(e.message)));
  try {
    let panel;
    await until(() => { panel = app.windows().find(p => p.url().endsWith('settings.html')); return !!panel; });
    await panel.waitForSelector('#hero-character[data-frame]');
    await panel.evaluate(async () => {
      const { settings } = await window.buddy.getState(), now = new Date();
      const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      await window.buddy.save({ ...settings, periods: [{ start: '00:00', end: '23:59' }], overrides: { [day]: true } });
    });
    const dueAt = (await panel.evaluate(() => window.buddy.getState())).status.dueAt;
    await panel.locator('[data-page=wardrobe]').click();
    assert.equal(await panel.locator('.character-choice').count(), 3);
    const pet = app.windows().find(p => p.url().endsWith('pet.html'));
    for (const character of catalog.characters) {
      await panel.locator(`.character-choice[data-character=${character.id}]`).click();
      await until(() => panel.locator('#skin-grid canvas[data-loaded=true]').count().then(n => n === catalog.skins.length));
      assert.equal(await panel.locator('#skin-grid canvas[data-error]').count(), 0);
      assert.equal(await panel.locator('.skin-card').count(), 11);
      contact.push(...await panel.locator('.skin-card').evaluateAll(cards => cards.map(card => ({ name: card.querySelector('.skin-info b').textContent, image: card.querySelector('canvas').toDataURL() }))));
      for (const skin of catalog.skins) {
        await panel.locator(`.skin-card[data-skin=${skin.id}]`).click();
        await panel.waitForFunction(([c, s]) => { const el = document.querySelector('#hero-character'); return el.dataset.character === c && el.dataset.skin === s && !el.dataset.error; }, [character.id, skin.id]);
        await pet.waitForFunction(([c, s]) => { const el = document.querySelector('canvas'); return el.dataset.character === c && el.dataset.skin === s && !el.dataset.error; }, [character.id, skin.id]);
        assert.equal(await panel.locator(`.skin-card[data-skin=${skin.id}]`).getAttribute('aria-pressed'), 'true');
      }
      await panel.locator('#main').evaluate(el => el.scrollTop = 0);
      await panel.screenshot({ path: path.join(root, `artifacts/wardrobe-${character.id}.png`) });
    }
    assert.equal((await panel.evaluate(() => window.buddy.getState())).status.dueAt, dueAt, 'changing appearances does not reset the break interval');
    await panel.locator('[data-filter=职业]').click();
    assert.equal(await panel.locator('.skin-card').count(), 4);
    await panel.locator('[data-filter=全部]').click();
    await panel.evaluate(() => window.buddy.command('appearance', { character: 'usagi', skin: 'devil' }));
    await panel.evaluate(() => window.buddy.command('preview'));
    const reminder = app.windows().find(p => p.url().endsWith('reminder.html'));
    await reminder.waitForFunction(() => document.querySelector('canvas').dataset.character === 'usagi' && document.querySelector('canvas').dataset.skin === 'devil');
    assert.equal(await reminder.locator('.tap').textContent(), '休息一下');
    assert.ok((await reminder.locator('#reminder-character').textContent()).includes('乌萨奇'));
    await reminder.screenshot({ path: path.join(root, 'artifacts/wardrobe-reminder.png') });
    await reminder.locator('#ack').click({ force: true });
    const file = await app.evaluate(({ app }) => app.getPath('userData'));
    const saved = JSON.parse(fs.readFileSync(path.join(file, 'settings.json'), 'utf8'));
    assert.equal(saved.character, 'usagi'); assert.equal(saved.skin, 'devil');
    assert.deepEqual(errors, []);
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find(w => w.getTitle().includes('陪伴手帐')).setSize(1450, 980));
    await panel.evaluate(items => {
      for (const child of document.body.children) child.style.display = 'none';
      document.body.style.cssText = 'display:block;overflow:auto;background:#faf7f1;padding:24px;height:auto;font-family:Microsoft YaHei,sans-serif';
      const heading = document.createElement('h1'); heading.textContent = '三位桌面伙伴 · 十一套外观'; document.body.append(heading);
      for (let row = 0; row < 3; row++) {
        const title = document.createElement('h2'); title.textContent = ['吉伊', '小八', '乌萨奇'][row]; title.style.margin = '18px 0 8px'; document.body.append(title);
        const grid = document.createElement('div'); grid.style.cssText = 'display:grid;grid-template-columns:repeat(11,1fr);gap:8px';
        for (const item of items.slice(row * 11, (row + 1) * 11)) {
          const cell = document.createElement('div'); cell.style.cssText = 'background:#fffdf8;border:1px solid #e6decd;border-radius:10px;text-align:center;padding:6px';
          const image = document.createElement('img'); image.src = item.image; image.style.cssText = 'width:100%;aspect-ratio:1;object-fit:contain';
          const label = document.createElement('div'); label.textContent = item.name; label.style.cssText = 'font-size:11px;margin:5px 0'; cell.append(image, label); grid.append(cell);
        }
        document.body.append(grid);
      }
    }, contact);
    await panel.screenshot({ path: path.join(root, 'artifacts/all-characters-and-skins.png'), fullPage: true });
    await app.close();
    app = await electron.launch({ args: [root, '--smoke', `--smoke-profile=${profile}`, '--settings'], env });
    let restored;
    await until(() => { restored = app.windows().find(p => p.url().endsWith('settings.html')); return !!restored; });
    await restored.waitForSelector('#hero-character[data-character=usagi][data-skin=devil]');
    console.log('Wardrobe passed: 3 characters × 11 distinct animated outfits, actual preview thumbnails, live switch, reminder matching, unchanged timer and restart persistence.');
  } finally { await app.close(); }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
