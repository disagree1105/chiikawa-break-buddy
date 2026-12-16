const { nativeImage } = require('electron');
const path = require('node:path');

// Face center, width and chin in a 128-unit idle frame. Some costumes shift the head.
const portraits = {
  chiikawa: {
    classic: [64, 100, 91], ana: [64, 102, 94], angel: [64, 96, 91],
    cafe: [64, 94, 92], devil: [64, 100, 89], festival: [64, 102, 89],
    kfc: [64, 105, 95], magical: [64, 98, 88], mcdonalds: [64, 101, 95],
    pajamas: [64, 100, 94], sheep: [64, 110, 90]
  },
  hachiware: {
    classic: [64, 106, 95], ana: [64, 98, 92], angel: [64, 96, 92],
    cafe: [64, 94, 92], devil: [66, 95, 90], festival: [64, 102, 94],
    kfc: [65, 100, 95], magical: [63, 98, 88], mcdonalds: [64, 100, 90],
    pajamas: [62, 98, 95], sheep: [64, 110, 90]
  },
  usagi: {
    classic: [64, 80, 97], ana: [70, 81, 97], angel: [64, 76, 96],
    cafe: [64, 81, 97], devil: [65, 80, 92], festival: [64, 77, 96],
    kfc: [64, 78, 100], magical: [64, 80, 93], mcdonalds: [64, 88, 104],
    pajamas: [64, 77, 96], sheep: [66, 88, 98]
  }
};

function trayIcon(character, skin) {
  const atlas = nativeImage.createFromPath(path.join(__dirname, '..', 'assets', character, skin + '-atlas.png'));
  if (['sanrio', 'sushi', 'baby'].includes(skin)) {
    const { width, height } = atlas.getSize();
    const frame = atlas.crop({ x: 0, y: 0, width: Math.floor(width / (skin === 'sushi' ? 2 : 4)),
      height: skin === 'sushi' ? height : Math.floor(height / 4) });
    return frame.resize({ width: process.platform === 'darwin' ? 22 : 32, quality: 'best' });
  }
  const scale = atlas.getSize().width / (4 * 128);
  const [cx, width, chin] = portraits[character][skin] ?? portraits[character].classic;
  const side = Math.round(width * scale);
  const y = Math.max(0, Math.round((chin - width) * scale));
  const face = atlas.crop({ x: Math.round(cx * scale - side / 2), y, width: side, height: side });
  const pixels = face.toBitmap();
  // Round off the long ears where they meet the top of the square.
  if (character === 'usagi') {
    const radius = Math.round(side * 0.08);
    const faceAlpha = Buffer.from(pixels.subarray(0, radius * side * 4));
    for (let row = 0; row < radius; row++) {
      const start = row * side * 4;
      const inset = Math.round(radius - Math.sqrt(radius ** 2 - (radius - row) ** 2));
      for (let x = 0; x < side; x++) {
        const offset = start + x * 4;
        if (pixels[offset + 3] < 32) continue;
        const left = Math.max(start, offset - inset * 4);
        const right = Math.min(start + (side - 1) * 4, offset + inset * 4);
        if (faceAlpha[left + 3] < 32 || faceAlpha[right + 3] < 32) pixels.writeUInt32LE(0, offset);
      }
    }
  }
  // Round the lower outline to exclude shoulders, collars and wings.
  for (let x = 0; x < side; x++) {
    const dx = (2 * x + 1) / side - 1;
    const bottom = Math.round(chin * scale - y - side * 0.32 * (1 - Math.sqrt(1 - dx * dx)));
    for (let row = bottom; row < side; row++) pixels.writeUInt32LE(0, (row * side + x) * 4);
  }
  return nativeImage.createFromBitmap(pixels, { width: side, height: side })
    .resize({ width: process.platform === 'darwin' ? 22 : 32, height: process.platform === 'darwin' ? 22 : 32, quality: 'best' });
}

module.exports = { trayIcon };
