const { app, nativeImage } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { trayIcon } = require('../src/tray-icon.cjs');
const { characters, skins } = require('../src/appearance.json');

app.whenReady().then(() => {
  const width = 40 * skins.length, height = 64 * characters.length;
  const sheet = Buffer.alloc(width * height * 4);
  characters.forEach(({ id: character }, row) => skins.forEach(({ id: skin }, col) => {
    const icon = trayIcon(character, skin);
    assert.deepEqual(icon.getSize(), { width: 32, height: 32 });
    for (const size of [32, 16]) {
      const pixels = icon.resize({ width: size, height: size }).toBitmap();
      assert.ok(pixels[(size * size / 2 + size / 2) * 4 + 3] > 200);
      for (let y = 0; y < size; y++) {
        const dest = (row * 64 + (size === 32 ? 4 : 42) + y) * width + col * 40 + (40 - size) / 2;
        pixels.copy(sheet, dest * 4, y * size * 4, (y + 1) * size * 4);
      }
    }
  }));
  const out = path.join(__dirname, '../artifacts');
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'tray-preview.png'), nativeImage.createFromBitmap(sheet, { width, height }).toPNG());
  app.quit();
}).catch(error => { console.error(error); app.exit(1); });
