const appearance = require('./appearance.json');
const activities = [
  ['远眺一下', '把目光从屏幕移开，看看窗外远处的风景。', 60, '远眺'],
  ['伸个懒腰', '慢慢伸展双臂，给自己一个舒舒服服的懒腰。', 15, '舒展'],
  ['站起来吧', '离开椅子，站一小会儿，让身体换个姿势。', 60, '站立'],
  ['轻轻舒展', '放松双臂，按自己舒服的幅度轻轻舒展身体。', 30, '舒展'],
  ['去接杯水', '起身接杯水，顺便暂时离开屏幕。', 60, '走动'],
  ['慢慢走一走', '在房间里轻松走一小圈，不用着急回来。', 90, '走动'],
  ['放松肩膀', '放下双肩，轻轻耸肩再放松几次。', 20, '舒展'],
  ['让双手歇歇', '松开鼠标和键盘，放松手指，再轻轻张开。', 20, '放松'],
  ['看看窗外', '寻找窗外一处喜欢的颜色，让眼睛离开屏幕。', 60, '远眺'],
  ['换个姿势', '坐直再放松，调整一下椅子和双脚的位置。', 20, '放松'],
  ['整理小角落', '起身整理桌边的一件小物品，换换心情。', 60, '走动'],
  ['安静呼吸', '松开双手，按平常舒服的节奏安静呼吸一会儿。', 30, '放松']
].map(([name, text, seconds, category], i) => ({ id: `builtin-${i}`, name, text, seconds, category, enabled: true }));

function defaults() {
  return {
    version: 1, intervalMinutes: 45, character: 'chiikawa', skin: 'classic',
    periods: [{ start: '09:00', end: '12:00' }, { start: '13:30', end: '18:00' }],
    dayMode: 'legal', weekdays: [1, 2, 3, 4, 5], overrides: {},
    autoCalendar: true, sound: false, autostart: false, countdown: null,
    petVisible: true, alwaysOnTop: true, petSize: 180, position: null,
    reminderDisplay: 'pet', reminderScale: 100, pause: null, activities: structuredClone(activities)
  };
}

function createCountdown({ event, seconds } = {}, dueAt = Date.now() + seconds * 1000) {
  if (typeof event !== 'string' || !event.trim() || event.length > 60) throw new Error('请填写 1–60 个字的提醒事件。');
  if (!Number.isInteger(seconds) || seconds < 1 || seconds >= 360000) throw new Error('倒计时请设置为 1 秒至 99 小时 59 分 59 秒。');
  return { event: event.trim(), seconds, dueAt };
}

function validateSettings(input) {
  if (!appearance.characters.some(c => c.id === input.character) || !appearance.skins.some(s => s.id === input.skin)) throw new Error('请选择有效的角色和皮肤。');
  const n = Number(input.intervalMinutes);
  if (!Number.isFinite(n) || n < 1 || n > 1440) throw new Error('提醒间隔请填写 1–1440 分钟。');
  if (!Array.isArray(input.periods) || input.periods.length < 1 || input.periods.length > 8) throw new Error('请设置 1–8 个提醒时段。');
  const time = /^([01]\d|2[0-3]):[0-5]\d$/;
  const periods = input.periods.map(p => ({ start: p.start, end: p.end })).sort((a, b) => a.start.localeCompare(b.start));
  for (let i = 0; i < periods.length; i++) {
    const p = periods[i];
    if (!time.test(p.start) || !time.test(p.end) || p.start >= p.end) throw new Error('时段结束时间须晚于开始时间；跨午夜请拆成白天时段。');
    if (i && periods[i - 1].end > p.start) throw new Error('提醒时段不能重叠。');
  }
  if (!['legal', 'weekdays'].includes(input.dayMode)) throw new Error('请选择有效的提醒日期模式。');
  if (!Array.isArray(input.weekdays) || input.weekdays.some(d => !Number.isInteger(d) || d < 0 || d > 6)) throw new Error('星期设置无效。');
  if (!input.overrides || typeof input.overrides !== 'object' || Array.isArray(input.overrides)) throw new Error('日期覆盖无效。');
  for (const [key, value] of Object.entries(input.overrides)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || typeof value !== 'boolean') throw new Error('日期覆盖格式无效。');
  }
  if (!Array.isArray(input.activities) || !input.activities.some(a => a.enabled)) throw new Error('请至少启用一种休息活动。');
  const ids = new Set();
  for (const a of input.activities) {
    if (typeof a.id !== 'string' || !a.id || ids.has(a.id) || typeof a.enabled !== 'boolean' || typeof a.name !== 'string' || !a.name.trim() || a.name.length > 40 || typeof a.text !== 'string' || !a.text.trim() || a.text.length > 240 || !Number.isInteger(Number(a.seconds)) || Number(a.seconds) < 5 || Number(a.seconds) > 3600) throw new Error('活动请填写名称、文案和 5–3600 秒的建议时长，且活动不能重复。');
    ids.add(a.id);
  }
  if (!Number.isFinite(Number(input.petSize)) || input.petSize < 60 || input.petSize > 320) throw new Error('角色大小须为 60–320。');
  const reminderScale = input.reminderScale ?? 100;
  if (!Number.isInteger(reminderScale) || reminderScale < 75 || reminderScale > 150) throw new Error('提醒框大小须为 75%–150%。');
  let countdown = null;
  const saved = input.countdown;
  if (Number.isSafeInteger(saved?.dueAt) && saved.dueAt > 0 && saved.dueAt <= 8640000000000000) {
    try { countdown = createCountdown(saved, saved.dueAt); }
    catch { /* Ignore an invalid timer without resetting other settings. */ }
  }
  return { ...input, countdown, reminderScale, intervalMinutes: n, periods, petSize: Number(input.petSize), activities: input.activities.map(a => ({ ...a, seconds: Number(a.seconds) })) };
}
module.exports = { defaults, validateSettings, createCountdown };
