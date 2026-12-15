import { Sprite } from './sprite.js';
const canvas = document.querySelector('canvas'), sprite = new Sprite(canvas);
let dragging = null, wasInside = true;
function update(state) { sprite.setAppearance(state.settings.character, state.settings.skin); sprite.set(state.animation); const name = state.appearance.characters.find(c => c.id === state.settings.character).name; canvas.setAttribute('aria-label', `${name}桌宠，拖动移动，右键打开菜单`); document.querySelector('#whisper').textContent = `右键 · 和${name}聊聊`; }
window.buddy.onState(update);
window.buddy.getState().then(update);
window.addEventListener('pointermove', e => {
  if (dragging) { window.buddy.move(e.screenX - dragging.x, e.screenY - dragging.y); return; }
  const inside = sprite.hit(e.clientX, e.clientY);
  if (inside !== wasInside) { wasInside = inside; window.buddy.hit(inside); }
});
canvas.addEventListener('pointerdown', e => {
  if (e.button !== 0 || !sprite.hit(e.clientX, e.clientY)) return;
  dragging = { x: e.screenX - window.screenX, y: e.screenY - window.screenY };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointerup', () => { dragging = null; });
canvas.addEventListener('lostpointercapture', () => { dragging = null; });
canvas.addEventListener('contextmenu', e => { e.preventDefault(); window.buddy.command('menu'); });
canvas.addEventListener('dblclick', () => window.buddy.command('settings'));
