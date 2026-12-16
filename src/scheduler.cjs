function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
function workday(date, settings, calendars = {}) {
  const key = dateKey(date);
  if (Object.hasOwn(settings.overrides, key)) return settings.overrides[key];
  if (settings.dayMode === 'weekdays') return settings.weekdays.includes(date.getDay());
  // Next year's notice may also include dates in the current December.
  for (const year of [date.getFullYear() + 1, date.getFullYear()]) {
    const day = calendars[year]?.days.find(d => d.date === key);
    if (day) return !day.isOffDay;
  }
  return date.getDay() >= 1 && date.getDay() <= 5;
}
function activePeriod(now, settings, calendars) {
  if (!workday(now, settings, calendars)) return null;
  for (const p of settings.periods) {
    const [sh, sm] = p.start.split(':').map(Number);
    const [eh, em] = p.end.split(':').map(Number);
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), sh, sm);
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), eh, em);
    if (now >= start && now < end) return { key: `${dateKey(now)}@${p.start}`, start: +start, end: +end };
  }
  return null;
}
function pauseActive(pause, now) {
  return pause && (pause.kind === 'manual' || (pause.kind === 'today' ? pause.date === dateKey(now) : now.getTime() < pause.until));
}
class Scheduler {
  constructor(settings, calendars = {}, now = new Date()) {
    this.settings = settings; this.calendars = calendars;
    this.period = null; this.dueAt = null; this.pending = false; this.paused = false;
    this.lastTick = +now;
    this.tick(now);
  }
  tick(now = new Date()) {
    const previousTick = this.lastTick;
    this.lastTick = +now;
    const p = activePeriod(now, this.settings, this.calendars);
    const paused = !!pauseActive(this.settings.pause, now);
    if (!p || paused) {
      this.period = null; this.pending = false; this.dueAt = null; this.paused = paused;
      return this.state(now);
    }
    if (!this.period || this.period.key !== p.key) {
      this.period = p; this.pending = false;
      // If a running app slept across a period start, elapsed wall time still counts.
      // Constructor/startup and explicit resets start a complete interval at "now".
      const origin = previousTick < p.start ? p.start : +now;
      this.dueAt = origin + this.settings.intervalMinutes * 60000;
    }
    this.paused = false;
    if (+now >= this.dueAt) this.pending = true;
    return this.state(now);
  }
  acknowledge(now = new Date()) {
    this.pending = false;
    this.dueAt = +now + this.settings.intervalMinutes * 60000;
    return this.tick(now);
  }
  reset(settings = this.settings, now = new Date()) {
    this.settings = settings; this.period = null; this.dueAt = null; this.pending = false; this.lastTick = +now;
    return this.tick(now);
  }
  updateSettings(settings, now = new Date()) {
    const keys = ['intervalMinutes', 'periods', 'dayMode', 'weekdays', 'overrides', 'pause'];
    const changed = keys.some(key => JSON.stringify(this.settings[key]) !== JSON.stringify(settings[key]));
    if (changed) this.reset(settings, now);
    else { this.settings = settings; this.tick(now); }
    return changed;
  }
  state(now = new Date()) {
    return { active: !!this.period, pending: this.pending, paused: this.paused, dueAt: this.dueAt, periodEnd: this.period?.end ?? null, remainingSeconds: this.dueAt ? Math.max(0, Math.ceil((this.dueAt - now) / 1000)) : null };
  }
}
function pickActivity(activities, previous, random = Math.random) {
  const enabled = activities.filter(a => a.enabled);
  const pool = enabled.length > 1 ? enabled.filter(a => a.id !== previous) : enabled;
  return pool[Math.floor(random() * pool.length)] ?? null;
}
module.exports = { Scheduler, activePeriod, workday, dateKey, pauseActive, pickActivity };
