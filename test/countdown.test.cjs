const { test } = require('node:test');
const assert = require('node:assert/strict');
const { defaults, validateSettings, createCountdown } = require('../src/defaults.cjs');

test('countdown stores a trimmed event and an absolute deadline', () => {
  const start = Date.now();
  const countdown = createCountdown({ event: '  去取快递  ', seconds: 1 });
  assert.equal(countdown.event, '去取快递');
  assert.ok(countdown.dueAt >= start + 1000 && countdown.dueAt <= Date.now() + 1000);
  const saved = JSON.parse(JSON.stringify({ ...defaults(), countdown }));
  assert.deepEqual(validateSettings(saved).countdown, countdown);
  saved.countdown.dueAt = start - 10000;
  assert.deepEqual(validateSettings(saved).countdown, saved.countdown);
});

test('invalid events and durations cannot start a countdown', () => {
  for (const event of ['', '  ', 'a'.repeat(61), null]) {
    assert.throws(() => createCountdown({ event, seconds: 60 }));
  }
  for (const seconds of [0, -1, 1.2, NaN, '60', 360000]) {
    assert.throws(() => createCountdown({ event: '取快递', seconds }));
  }
  assert.equal(createCountdown({ event: '取快递', seconds: 359999 }).seconds, 359999);
});

test('missing or damaged countdown data leaves other preferences intact', () => {
  const settings = { ...defaults(), intervalMinutes: 27 };
  delete settings.countdown;
  for (const countdown of [undefined, { dueAt: 1 }, { event: '取快递', seconds: 1, dueAt: 'bad' }]) {
    const restored = validateSettings({ ...settings, countdown });
    assert.equal(restored.countdown, null);
    assert.equal(restored.intervalMinutes, 27);
  }
});
