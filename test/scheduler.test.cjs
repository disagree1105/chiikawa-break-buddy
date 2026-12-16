const { test } = require('node:test');
const assert = require('node:assert/strict');
const { defaults, validateSettings } = require('../src/defaults.cjs');
const { Scheduler, workday, pickActivity } = require('../src/scheduler.cjs');
const { validCalendar } = require('../src/calendar.cjs');
const time = s => new Date(`2026-12-14T${s}:00`); // Monday in local time
const config = () => ({ ...defaults(), dayMode: 'weekdays' });

test('saving character or skin preserves elapsed time and pending reminders', () => {
  const s = new Scheduler(config(), {}, time('10:00'));
  for (const change of [{ character: 'usagi' }, { skin: 'devil' }]) {
    assert.equal(s.updateSettings({ ...s.settings, ...change }, time('10:20')), false);
    assert.equal(s.dueAt, +time('10:45'));
  }
  s.tick(time('10:46'));
  assert.equal(s.updateSettings({ ...s.settings, skin: 'classic' }, time('10:47')), false);
  assert.equal(s.pending, true);
  assert.equal(s.dueAt, +time('10:45'));
  assert.equal(s.updateSettings({ ...s.settings, intervalMinutes: 30 }, time('10:48')), true);
  assert.equal(s.pending, false);
  assert.equal(s.dueAt, +time('11:18'));
});

test('startup mid-period starts a complete interval, acknowledgement resets it', () => {
  const s = new Scheduler(config(), {}, time('10:00'));
  assert.equal(s.dueAt, +time('10:45'));
  assert.equal(s.tick(time('10:44')).pending, false);
  assert.equal(s.tick(time('10:45')).pending, true);
  assert.equal(s.tick(time('11:05')).pending, true);
  s.acknowledge(time('11:05'));
  assert.equal(s.dueAt, +time('11:50')); assert.equal(s.pending, false);
});
test('period start establishes a fresh interval and period end clears pending reminder', () => {
  const s = new Scheduler(config(), {}, time('08:55'));
  assert.equal(s.tick(time('09:00')).dueAt, +time('09:45'));
  assert.equal(s.tick(time('11:59')).pending, true);
  assert.equal(s.tick(time('12:00')).pending, false);
  assert.equal(s.tick(time('12:30')).active, false);
  assert.equal(s.tick(time('13:30')).dueAt, +time('14:15'));
});
test('wall time continues during lock, fullscreen or sleep, with only one pending reminder', () => {
  const s = new Scheduler(config(), {}, time('10:00'));
  assert.equal(s.tick(time('11:50')).pending, true);
  assert.equal(s.dueAt, +time('10:45'));
  assert.equal(s.tick(time('11:59')).pending, true);
});
test('sleep crossing lunch discards the old episode and uses the new period start', () => {
  const s = new Scheduler(config(), {}, time('11:00'));
  s.tick(time('11:50'));
  const state = s.tick(time('14:30'));
  assert.equal(state.dueAt, +time('14:15')); assert.equal(state.pending, true);
});
test('a running app asleep across the start counts from that start; restart does not backfill', () => {
  const s = new Scheduler(config(), {}, time('08:50'));
  assert.equal(s.tick(time('10:00')).pending, true);
  const restarted = new Scheduler(config(), {}, time('10:00'));
  assert.equal(restarted.pending, false); assert.equal(restarted.dueAt, +time('10:45'));
});
test('manual and timed pause suppress pending reminders and resume with a fresh interval', () => {
  const c = config(), s = new Scheduler(c, {}, time('10:00'));
  s.tick(time('10:50')); c.pause = { kind: 'manual' };
  assert.equal(s.tick(time('10:51')).pending, false);
  assert.equal(s.tick(time('10:51')).paused, true);
  c.pause = { kind: 'timed', until: +time('11:00') };
  assert.equal(s.tick(time('10:59')).active, false);
  c.pause = null;
  assert.equal(s.tick(time('11:00')).dueAt, +time('11:45'));
});
test('today pause expires on the next local date', () => {
  const c = config(); c.pause = { kind: 'today', date: '2026-12-14' };
  const s = new Scheduler(c, {}, time('10:00'));
  assert.equal(s.state().paused, true);
  const next = new Date('2026-12-15T09:00:00');
  assert.equal(s.tick(next).dueAt, +new Date('2026-12-15T09:45:00'));
});
test('legal calendar handles adjusted Saturdays, holidays, and date override priority', () => {
  const c = defaults(), sat = new Date('2026-12-19T10:00:00');
  const data = { 2026: { days: [{ date: '2026-12-19', isOffDay: false }, { date: '2026-12-14', isOffDay: true }] } };
  assert.equal(workday(sat, c, data), true);
  assert.equal(workday(time('10:00'), c, data), false);
  c.overrides['2026-12-19'] = false; c.overrides['2026-12-14'] = true;
  assert.equal(workday(sat, c, data), false); assert.equal(workday(time('10:00'), c, data), true);
});
test('missing calendar falls back to weekdays; next-year notice can override December', () => {
  const c = defaults();
  assert.equal(workday(time('10:00'), c, {}), true);
  assert.equal(workday(new Date('2026-12-19T10:00:00'), c, {}), false);
  assert.equal(workday(time('10:00'), c, { 2027: { days: [{ date: '2026-12-14', isOffDay: true }] } }), false);
});
test('startup schedules reminders immediately with new and unconfirmed legacy settings', () => {
  for (const settings of [defaults(), { ...defaults(), onboarded: false }]) {
    assert.equal(new Scheduler(settings, {}, time('10:00')).dueAt, +time('10:45'));
  }
});
test('random selection excludes the last activity when possible', () => {
  const activities = defaults().activities;
  for (const n of [0, .5, .999]) assert.notEqual(pickActivity(activities, 'builtin-0', () => n).id, 'builtin-0');
  activities.forEach(a => a.enabled = a.id === 'builtin-0');
  assert.equal(pickActivity(activities, 'builtin-0').id, 'builtin-0');
});
test('settings reject overlapping periods and empty activity pools', () => {
  const c = defaults();
  c.periods = [{ start: '09:00', end: '12:00' }, { start: '11:00', end: '18:00' }];
  assert.throws(() => validateSettings(c), /重叠/);
  c.periods = [{ start: '09:00', end: '18:00' }]; c.activities.forEach(a => a.enabled = false);
  assert.throws(() => validateSettings(c), /至少/);
});
test('malformed fetched calendar cannot replace a cached one', () => {
  assert.equal(validCalendar({ year: 2026, days: [{ date: '2026-01-01', isOffDay: true }] }, 2026), true);
  assert.equal(validCalendar({ year: 2026, days: [] }, 2026), false);
  assert.equal(validCalendar({ year: 2027, days: [{ date: '2027-01-01', isOffDay: true }] }, 2026), false);
});
test('old settings acquire the classic character defaults; invalid outfits are rejected', () => {
  const settings = defaults();
  assert.equal(validateSettings(settings).character, 'chiikawa');
  settings.character = 'usagi'; settings.skin = 'magical';
  assert.equal(validateSettings(settings).skin, 'magical');
  settings.skin = '../outside'; assert.throws(() => validateSettings(settings), /角色和皮肤/);
});
