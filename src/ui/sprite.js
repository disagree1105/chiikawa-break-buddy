// The original transparent atlas stays intact. Frames are clipped at runtime.
export function drawFrame(ctx, image, skin, frame) {
  const columns = skin === 'sushi' ? 2 : 4;
  const w = image.naturalWidth / columns, h = image.naturalHeight / (skin === 'sushi' ? 1 : 4);
  const side = ctx.canvas.width, scale = side / Math.max(w, h);
  ctx.clearRect(0, 0, side, side);
  ctx.drawImage(image, frame % columns * w, Math.floor(frame / columns) * h, w, h,
    (side - w * scale) / 2, (side - h * scale) / 2, w * scale, h * scale);
}

export class Sprite {
  constructor(canvas, mode = 'idle') {
    this.canvas = canvas; this.ctx = canvas.getContext('2d', { willReadFrequently: true });
    canvas.width = 512; canvas.height = 512;
    this.index = 0; this.mode = mode; this.timer = null;
    this.setAppearance('chiikawa', 'classic');
  }
  setAppearance(character, skin) {
    const key = `${character}/${skin}`;
    if (this.appearanceKey === key) return;
    this.appearanceKey = key; clearTimeout(this.timer); this.index = 0;
    this.ctx.clearRect(0, 0, 512, 512);
    const image = new Image(); this.image = image;
    image.onload = () => { if (this.image === image) { this.canvas.dataset.character = character; this.canvas.dataset.skin = skin; this.step(); } };
    image.onerror = () => { if (this.image === image) this.canvas.dataset.error = `无法加载 ${key}`; };
    delete this.canvas.dataset.error;
    image.src = `../../assets/${character}/${skin}-atlas.png`;
  }
  set(mode) { if (mode === this.mode) return; this.mode = mode; this.index = 0; clearTimeout(this.timer); if (this.image.complete && this.image.naturalWidth) this.step(); }
  step() {
    const sequences = {
      idle: [[0, 6000], [1, 130], [0, 7500], [1, 160]],
      eat: [[2, 650], [3, 480], [2, 500], [3, 600]],
      sleep: [[4, 1400], [5, 1500]],
      office: [[6, 320], [7, 260], [6, 240], [7, 400]],
      play: [[8, 500], [9, 700], [8, 400], [9, 550]],
      knock: [[10, 500], [11, 180], [12, 420], [13, 180], [10, 700], [11, 200]],
      wait: [[14, 6000], [15, 160], [14, 7500], [15, 180]]
    };
    const sequence = sequences[this.mode] || sequences.idle;
    const [frame, ms] = sequence[this.index++ % sequence.length];
    drawFrame(this.ctx, this.image, this.canvas.dataset.skin, frame);
    this.canvas.dataset.frame = frame; this.canvas.dataset.animation = this.mode;
    const delay = ['eat', 'sleep', 'office', 'play'].includes(this.mode) ? Math.round(ms * 1.8) : ms;
    this.timer = setTimeout(() => this.step(), delay);
  }
  hit(x, y) {
    const r = this.canvas.getBoundingClientRect();
    const px = Math.floor((x - r.left) / r.width * 512), py = Math.floor((y - r.top) / r.height * 512);
    return px >= 0 && py >= 0 && px < 512 && py < 512 && this.ctx.getImageData(px, py, 1, 1).data[3] > 40;
  }
}
