import { bindSizeSlider } from './size-slider.js';
import { Sprite } from './sprite.js';
const sprite = new Sprite(document.querySelector('canvas'), 'knock');
const slider = document.querySelector('#reminder-scale');
const value = document.querySelector('#scale-value');
const smaller = document.querySelector('#smaller'), larger = document.querySelector('#larger');
const syncScale = bindSizeSlider(slider, value, scale => window.buddy.command('reminder-scale', scale));
function renderScale() {
  value.textContent = slider.value + '%';
  smaller.disabled = slider.value === slider.min;
  larger.disabled = slider.value === slider.max;
}
function adjustScale(scale) {
  slider.value = scale;
  slider.dispatchEvent(new Event('input'));
}
smaller.onclick = () => adjustScale(slider.valueAsNumber - Number(slider.step));
larger.onclick = () => adjustScale(slider.valueAsNumber + Number(slider.step));
value.onclick = () => adjustScale(100);
slider.addEventListener('input', renderScale);
function fitReminder() {
  const scale = Math.min(innerWidth / 408, innerHeight / 372);
  document.querySelector('.reminder').style.transform = 'scale(' + scale + ')';
  // Keep slider coordinates stable while the window grows up and to the left.
  document.querySelector('.scale-controls').style.bottom = (44 * scale - 14) + 'px';
}
window.addEventListener('resize', fitReminder);
fitReminder();
let episode = 0, soundEpisode = 0;
function duration(seconds) { return seconds % 60 === 0 ? `${seconds / 60} 分钟` : `${seconds} 秒`; }
function update(state) {
  syncScale(state.settings.reminderScale);
  renderScale();
  sprite.setAppearance(state.settings.character, state.settings.skin);
  const character = state.appearance.characters.find(c => c.id === state.settings.character);
  document.querySelector('#reminder-character').textContent = `${character.name}的休息小纸条`;
  document.querySelector('canvas').setAttribute('aria-label', `${character.name}提醒你休息一下`);
  const a = state.activity;
  if (a && state.reminderEpisode !== episode) {
    document.querySelector('#name').textContent = a.name;
    document.querySelector('#text').textContent = a.text;
    document.querySelector('#duration').textContent = duration(a.seconds);
    document.querySelector('#name').scrollTop = document.querySelector('#text').scrollTop = 0;
  }
  document.querySelector('#preview-label').textContent = state.preview ? '预览' : '';
  if (state.reminderEpisode !== episode) { episode = state.reminderEpisode; sprite.set('knock'); }
  sprite.set(state.animation === 'knock' ? 'knock' : 'wait');
  if (state.settings.sound && episode && episode !== soundEpisode && !state.fullscreen && !state.locked) {
    soundEpisode = episode;
    const ctx = new AudioContext();
    const gain = ctx.createGain(); gain.connect(ctx.destination); gain.gain.setValueAtTime(.035, ctx.currentTime); gain.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + .8);
    for (const [offset, note] of [[0, 659.25], [.16, 783.99]]) { const osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = note; osc.connect(gain); osc.start(ctx.currentTime + offset); osc.stop(ctx.currentTime + offset + .55); }
    setTimeout(() => ctx.close(), 1200);
  }
}
window.buddy.onState(update); window.buddy.getState().then(update);
document.querySelector('#ack').addEventListener('click', () => window.buddy.command('ack'));
