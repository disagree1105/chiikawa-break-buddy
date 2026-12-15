// Export frame zero; macOS icon conversion needs at least 512 pixels.
const { app, nativeImage } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
app.whenReady().then(() => {
  const root = path.join(__dirname, '..');
  const atlas = nativeImage.createFromPath(path.join(root, 'assets/chiikawa/classic-atlas.png'));
  const { width, height } = atlas.getSize();
  const frame = atlas.crop({ x: 0, y: 0, width: Math.floor(width / 4), height: Math.floor(height / 4) }).resize({ width: 1024, height: 1024 });
  fs.writeFileSync(path.join(root, 'assets/app-icon.png'), frame.toPNG());
  app.quit();
});
