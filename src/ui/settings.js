import { bindSizeSlider } from './size-slider.js';
import { Sprite } from './sprite.js';
import { Wardrobe } from './wardrobe.js';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const hero = new Sprite($('#hero-character'));
const wardrobe = new Wardrobe(command, toast);
let state, draft, dirty = false, toastTimer, firstRender = true;
const syncSize = bindSizeSlider($('#pet-size'), $('#size-value'), size => command('size', size));
const names = { idle: '发会儿呆', eat: '吃点东西', sleep: '打个小盹', office: '认真办公', play: '玩一小会儿', knock: '敲敲屏幕', wait: '等你休息' };
function toast(text) { $('#toast').textContent = text; $('#toast').classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('#toast').classList.remove('show'), 3800); }
function markDirty() { dirty = true; $('#save-status').textContent = '有新调整，记得保存哦。'; }
async function command(name, value) { try { return await window.buddy.command(name, value); } catch (e) { toast(e.message.replace(/^Error invoking remote method '[^']+': Error: /, '')); } }
function navigate(page) { $$('.page').forEach(el => el.classList.toggle('active', el.id === `page-${page}`)); $$('.nav-item').forEach(el => el.classList.toggle('active', el.dataset.page === page)); $('#breadcrumb').textContent = $(`.nav-item[data-page=${page}]`).textContent.slice(1).trim(); $('#main').scrollTop = 0; }
function escape(value) { return String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); }
function updateTimer(timer) {
  $('#timer-form').hidden = !!timer;
  $('#timer-running').hidden = !timer;
  if (!timer) return;
  const left = Math.max(0, Math.ceil((timer.dueAt - Date.now()) / 1000));
  $('#timer-name').textContent = timer.event;
  $('#timer-left').textContent = [Math.floor(left / 3600), Math.floor(left / 60) % 60, left % 60]
    .map(n => String(n).padStart(2, '0')).join(' : ');
  $('#timer-end').textContent = left ? '将在 ' + new Date(timer.dueAt).toLocaleString('zh-CN') + ' 提醒你' : '时间到了！';
  $('#timer-clear').textContent = left ? '取消倒计时' : '知道了';
}
$('#timer-form').onsubmit = e => {
  e.preventDefault();
  const seconds = Number($('#timer-hours').value) * 3600 + Number($('#timer-minutes').value) * 60 + Number($('#timer-seconds').value);
  command('timer-start', { event: $('#timer-event').value, seconds });
};
$('#timer-clear').onclick = () => command('timer-clear', state.settings.countdown?.dueAt);
function update(stateIn) {
  const maximize = $('#maximize');
  maximize.classList.toggle('is-maximized', stateIn.panelMaximized);
  maximize.title = stateIn.panelMaximized ? '还原' : '最大化';
  maximize.setAttribute('aria-label', maximize.title);
  updateTimer(stateIn.settings.countdown);
  syncSize(stateIn.settings.petSize);
  const previousLook = `${state?.settings.character}/${state?.settings.skin}`;
  state = stateIn; hero.set(state.animation);
  hero.setAppearance(state.settings.character, state.settings.skin);
  const character = state.appearance.characters.find(c => c.id === state.settings.character), skin = state.appearance.skins.find(s => s.id === state.settings.skin);
  wardrobe.update(state);
  for (const select of $$('.character-switch')) {
    if (firstRender) {
      for (const c of state.appearance.characters) select.add(new Option(c.name, c.id));
      select.onchange = () => wardrobe.choose(select.value, state.settings.skin);
    }
    select.value = character.id;
  }
  $('#hero-character').setAttribute('aria-label', character.name + skin.name + '动画预览');
  $('#companion-heading').textContent = `今天，也有${character.name}陪着你`;
  $('#companion-name').textContent = character.name; $('#companion-english').textContent = character.english;
  $('#companion-description').textContent = character.description;
  $('#open-wardrobe').textContent = `${skin.name} · 换装 ↗`;
  const idleOnly = skin.id === 'sushi';
  const cooking = skin.officeLabels?.[character.id];
  $('#action-heading').textContent = idleOnly ? '寿司只会躺着眨眨眼' : `让${character.name}做点什么？`;
  $('.action-section .section-title span').hidden = idleOnly;
  $('.action-section .actions').style.display = idleOnly ? 'none' : '';
  $('#auto-action').hidden = idleOnly;
  $('[data-action="office"] b').textContent = cooking || names.office;
  $('[data-action="office"] small').textContent = cooking ? '寿司师傅的拿手活' : '和你一起努力';
  if (draft && previousLook !== `${state.settings.character}/${state.settings.skin}`) { draft.character = state.settings.character; draft.skin = state.settings.skin; }
  $('.version').textContent = `v${state.version}`;

  $('#animation-label').textContent = cooking && state.animation === 'office' ? cooking : names[state.animation] || '自在陪伴';
  const messages = { idle: '有好好照顾自己吗？', eat: '一起吃点好吃的吧！', office: '我也在认真努力喔。', sleep: '嘘……做个软软的梦。', play: '快乐也需要补充一点。', knock: '休息一下', wait: '不着急，我等你。' };
  $('#speech').textContent = cooking && state.animation === 'office' ? '寿司店开张啦！' : messages[state.animation] || messages.idle;
  $$('[data-action]').forEach(el => el.classList.toggle('selected', el.dataset.action === state.animation));
  $('#today').textContent = new Date().toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' });
  $('#toggle-pet').textContent = state.settings.petVisible ? '隐藏桌宠' : '显示桌宠';
  $('#interval-summary').textContent = `每 ${state.settings.intervalMinutes} 分钟`;
  $('#day-summary').textContent = state.settings.dayMode === 'legal' ? '中国大陆法定工作日' : '自选星期';
  $('#period-summary').innerHTML = state.settings.periods.map(p => `${escape(p.start)}–${escape(p.end)}`).join('<br>');
  const remaining = state.status.remainingSeconds ?? Math.round(state.settings.intervalMinutes * 60);
  $('#countdown').innerHTML = state.status.paused ? '暂停中' : state.status.pending ? '休息啦' : `${String(Math.floor(remaining / 60)).padStart(2, '0')}<span> : </span>${String(remaining % 60).padStart(2, '0')}`;
  $('#status-text').textContent = state.status.paused ? '按你的节奏，随时可以恢复' : state.status.pending ? state.fullscreen || state.locked ? '等你回来，再轻轻提醒' : `${character.name}正在等你歇一会儿` : state.status.active ? '离下一张休息小纸条还有' : '在下一个提醒时段见';
  $('#progress-fill').style.width = `${state.status.active ? Math.max(0, Math.min(100, 100 - remaining / (state.settings.intervalMinutes * 60) * 100)) : 0}%`;
  $('#resume-button').hidden = !state.settings.pause; $('#pause-button').hidden = !!state.settings.pause; $('#quick-pause').hidden = !!state.settings.pause;
  $('#calendar-status').textContent = state.calendar.available ? `已保存 ${state.calendar.years.join('、')} 年日历，离线也能识别调休。${state.calendar.error || ''}` : `当前年份日历尚未获取，暂按周一至周五判断。${state.calendar.error || ''}`;
  $('#probe-status').textContent = state.probeHealthy ? '全屏检测已就绪。' : '全屏检测暂不可用；全屏时的自动隐藏可能无法生效。';
  if (firstRender) { draft = structuredClone(state.settings); renderForm(); firstRender = false; }
  else if (!dirty) {
    draft = structuredClone(state.settings);
    $('#always-top').checked = draft.alwaysOnTop;
  }
}
function renderForm() {
  $('#interval').value = draft.intervalMinutes; updatePresets();
  $$('input[name=daymode]').forEach(el => el.checked = el.value === draft.dayMode);
  $('#auto-calendar').checked = draft.autoCalendar; $('#always-top').checked = draft.alwaysOnTop;
  $('#sound').checked = draft.sound; $('#autostart').checked = draft.autostart;
  $('#reminder-display').innerHTML = '<option value="pet">跟随桌宠所在屏幕</option>' + state.displays.map(d => `<option value="${escape(d.id)}">${escape(d.name)}</option>`).join('');
  $('#reminder-display').value = state.displays.some(d => d.id === draft.reminderDisplay) ? draft.reminderDisplay : 'pet';
  renderPeriods(); renderWeekdays(); renderActivities(); renderOverrides();
}
function updatePresets() { $$('[data-minutes]').forEach(el => el.classList.toggle('selected', Number(el.dataset.minutes) === Number($('#interval').value))); }
function renderPeriods() {
  $('#periods').innerHTML = draft.periods.map((p, i) => `<div class="period-row"><span>时段 ${i + 1}</span><input aria-label="时段 ${i + 1} 开始" type="time" value="${escape(p.start)}" data-period="${i}" data-field="start"><span>—</span><input aria-label="时段 ${i + 1} 结束" type="time" value="${escape(p.end)}" data-period="${i}" data-field="end"><button data-remove-period="${i}" aria-label="删除时段 ${i + 1}">×</button></div>`).join('');
}
function renderWeekdays() {
  $('#weekdays').innerHTML = ['日', '一', '二', '三', '四', '五', '六'].map((name, i) => `<button data-weekday="${i}" class="${draft.weekdays.includes(i) ? 'selected' : ''}">周${name}</button>`).join('');
  $('#weekdays').classList.toggle('disabled', draft.dayMode !== 'weekdays');
}
function renderActivities() {
  $('#activity-list').innerHTML = draft.activities.map((a, i) => `<article class="activity-item ${a.enabled ? '' : 'disabled'}"><input aria-label="启用 ${escape(a.name)}" type="checkbox" data-activity="${i}" data-field="enabled" ${a.enabled ? 'checked' : ''}><div class="activity-fields"><input type="text" maxlength="40" aria-label="活动名称" data-activity="${i}" data-field="name" value="${escape(a.name)}"><textarea maxlength="240" aria-label="活动提示" data-activity="${i}" data-field="text">${escape(a.text)}</textarea></div><label class="activity-time"><input aria-label="建议时长（秒）" type="number" min="5" max="3600" data-activity="${i}" data-field="seconds" value="${a.seconds}"><br>秒 · 建议时长</label><button class="activity-delete" data-remove-activity="${i}" aria-label="删除活动">×</button></article>`).join('');
}
function renderOverrides() {
  $('#overrides').innerHTML = Object.entries(draft.overrides).sort(([a], [b]) => a.localeCompare(b)).map(([day, enabled]) => `<div class="override-row"><b>${escape(day)}</b><span>${enabled ? '这天提醒' : '这天不提醒'}</span><button data-remove-override="${escape(day)}" aria-label="移除日期覆盖">×</button></div>`).join('') || '<p class="hint">还没有特别安排，跟着日历轻松走。</p>';
}
async function save() {
  draft.petSize = Number($('#pet-size').value);
  draft.intervalMinutes = Number($('#interval').value);
  $('#save').disabled = true;
  try {
    const result = await window.buddy.save(draft);
    dirty = false; draft = structuredClone(result.settings); update(result); renderForm();
    $('#save-status').textContent = '已保存，吉伊记住啦。';
    toast('设置已保存，提醒从完整间隔重新计时。');
  } catch (e) { toast(e.message.replace(/^Error invoking remote method '[^']+': Error: /, '')); }
  finally { $('#save').disabled = false; }
}
$$('.nav-item').forEach(el => el.addEventListener('click', () => navigate(el.dataset.page)));
$('#close').onclick = () => command('close'); $('#minimize').onclick = () => command('minimize');
$('#maximize').onclick = () => command('maximize');
$('#open-wardrobe').onclick = () => navigate('wardrobe');
$('#preview').onclick = () => command('preview'); $('#toggle-pet').onclick = () => command('visibility');
$('#pause-button').onclick = () => command('pause', $('#quick-pause').value); $('#resume-button').onclick = () => command('pause', 'resume');
$$('[data-action]').forEach(el => el.onclick = () => command('animation', el.dataset.action)); $('#auto-action').onclick = () => command('animation', 'auto');
$$('[data-minutes]').forEach(el => el.onclick = () => { $('#interval').value = el.dataset.minutes; draft.intervalMinutes = Number(el.dataset.minutes); updatePresets(); markDirty(); });
$('#interval').oninput = () => { draft.intervalMinutes = Number($('#interval').value); updatePresets(); markDirty(); };
$('#add-period').onclick = () => { if (draft.periods.length >= 8) return toast('最多可设置 8 个提醒时段。'); draft.periods.push({ start: '18:30', end: '20:00' }); renderPeriods(); markDirty(); };
$('#periods').addEventListener('change', e => { const el = e.target; if (el.dataset.period !== undefined) { draft.periods[Number(el.dataset.period)][el.dataset.field] = el.value; markDirty(); } });
$('#periods').addEventListener('click', e => { const el = e.target.closest('[data-remove-period]'); if (el) { draft.periods.splice(Number(el.dataset.removePeriod), 1); renderPeriods(); markDirty(); } });
$$('input[name=daymode]').forEach(el => el.onchange = () => { draft.dayMode = el.value; renderWeekdays(); markDirty(); });
$('#weekdays').addEventListener('click', e => { const el = e.target.closest('[data-weekday]'); if (el) { const day = Number(el.dataset.weekday); draft.weekdays = draft.weekdays.includes(day) ? draft.weekdays.filter(d => d !== day) : [...draft.weekdays, day]; renderWeekdays(); markDirty(); } });
for (const [id, key] of [['auto-calendar', 'autoCalendar'], ['always-top', 'alwaysOnTop'], ['sound', 'sound'], ['autostart', 'autostart']]) $(`#${id}`).onchange = e => { draft[key] = e.target.checked; markDirty(); };

$('#reminder-display').onchange = e => { draft.reminderDisplay = e.target.value; markDirty(); };
$('#add-activity').onclick = () => { draft.activities.push({ id: `custom-${crypto.randomUUID()}`, name: '新的休息小事', text: '给自己一点放松时间。', seconds: 30, category: '自定义', enabled: true }); renderActivities(); markDirty(); $('#activity-list').lastElementChild.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
$('#activity-list').addEventListener('input', e => { const el = e.target; if (el.dataset.activity === undefined) return; const a = draft.activities[Number(el.dataset.activity)]; a[el.dataset.field] = el.type === 'checkbox' ? el.checked : el.dataset.field === 'seconds' ? Number(el.value) : el.value; el.closest('.activity-item').classList.toggle('disabled', !a.enabled); markDirty(); });
$('#activity-list').addEventListener('click', e => { const el = e.target.closest('[data-remove-activity]'); if (el) { draft.activities.splice(Number(el.dataset.removeActivity), 1); renderActivities(); markDirty(); } });
$('#add-override').onclick = () => { const date = $('#override-date').value; if (!date) return toast('先选择一个日期吧。'); draft.overrides[date] = $('#override-value').value === 'true'; renderOverrides(); markDirty(); };
$('#overrides').addEventListener('click', e => { const el = e.target.closest('[data-remove-override]'); if (el) { delete draft.overrides[el.dataset.removeOverride]; renderOverrides(); markDirty(); } });
$('#update-calendar').onclick = async () => { $('#update-calendar').disabled = true; $('#update-calendar').textContent = '更新中…'; await command('calendar'); $('#update-calendar').disabled = false; $('#update-calendar').textContent = '更新日历 ↻'; toast(state.calendar.error || '日历已更新并保存在本地。'); };
$('#open-data').onclick = () => command('data'); $('#quit').onclick = () => command('quit'); $('#save').onclick = () => save();
window.buddy.onState(update); window.buddy.getState().then(update);
window.buddy.onAnimation(message => { if (['wardrobe', 'timer'].includes(message?.page)) navigate(message.page); });
