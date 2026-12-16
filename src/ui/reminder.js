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
let episode = 0, timerDueAt = null;
const soundEpisodes = { timer: 0, break: 0 };
function duration(seconds) { return seconds % 60 === 0 ? `${seconds / 60} 分钟` : `${seconds} 秒`; }
function update(state) {
  syncScale(state.settings.reminderScale);
  renderScale();
  sprite.setAppearance(state.settings.character, state.settings.skin);
  const character = state.appearance.characters.find(c => c.id === state.settings.character);
  const timer = state.countdownEpisode ? state.settings.countdown : null;
  timerDueAt = timer?.dueAt;
  const nextEpisode = state.countdownEpisode || state.reminderEpisode;
  const kind = timer ? 'timer' : 'break';
  document.querySelector('#reminder-character').textContent = character.name + (timer ? '的倒计时提醒' : '的休息小纸条');
  document.querySelector('.tap').textContent = timer ? '时间到啦' : '休息一下';
  document.querySelector('canvas').setAttribute('aria-label', character.name + (timer ? '提醒你时间到了' : '提醒你休息一下'));
  const a = state.activity;
  if (timer) {
    document.querySelector('#name').textContent = '时间到了！';
    document.querySelector('#text').textContent = timer.event;
    document.querySelector('#duration').textContent = new Date(timer.dueAt).toLocaleTimeString('zh-CN');
  } else if (a && nextEpisode !== episode) {
    document.querySelector('#name').textContent = a.name;
    document.querySelector('#text').textContent = a.text;
    document.querySelector('#duration').textContent = duration(a.seconds);
    document.querySelector('#name').scrollTop = document.querySelector('#text').scrollTop = 0;
  }
  document.querySelector('#preview-label').textContent = !timer && state.preview ? '预览' : '';
  if (nextEpisode !== episode) { episode = nextEpisode; document.querySelector('#text').scrollTop = 0; }
  sprite.set(state.settings.skin === 'sushi' ? 'idle' : state.animation === 'knock' ? 'knock' : 'wait');
  if (state.settings.sound && episode && episode !== soundEpisodes[kind] && !state.fullscreen && !state.locked) {
    soundEpisodes[kind] = episode;
    const ctx = new AudioContext();
    const gain = ctx.createGain(); gain.connect(ctx.destination); gain.gain.setValueAtTime(.035, ctx.currentTime); gain.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + .8);
    for (const [offset, note] of [[0, 659.25], [.16, 783.99]]) { const osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = note; osc.connect(gain); osc.start(ctx.currentTime + offset); osc.stop(ctx.currentTime + offset + .55); }
    setTimeout(() => ctx.close(), 1200);
  }
}
window.buddy.onState(update); window.buddy.getState().then(update);
document.querySelector('#ack').addEventListener('click', () => timerDueAt
  ? window.buddy.command('timer-clear', timerDueAt)
  : window.buddy.command('ack', episode));
