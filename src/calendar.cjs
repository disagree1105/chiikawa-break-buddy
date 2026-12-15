const fs = require('node:fs');
const path = require('node:path');
function validCalendar(data, year) {
  return data?.year === year && Array.isArray(data.days) && data.days.length > 0 && data.days.length <= 400 && data.days.every(d => /^\d{4}-\d{2}-\d{2}$/.test(d.date) && typeof d.isOffDay === 'boolean');
}
class CalendarStore {
  constructor(directory, bundledDirectory) {
    this.directory = directory; this.bundledDirectory = bundledDirectory; this.data = {}; this.error = null; this.updatedAt = null;
  }
  load(year) {
    for (const root of [this.directory, this.bundledDirectory]) {
      try {
        const data = JSON.parse(fs.readFileSync(path.join(root, `${year}.json`), 'utf8'));
        if (validCalendar(data, year)) { this.data[year] = data; return; }
      } catch { /* Missing/corrupt cache falls back to bundled data then weekdays. */ }
    }
  }
  async update(year) {
    const errors = [];
    for (const base of ['https://cdn.jsdelivr.net/gh/NateScarlet/holiday-cn@master/', 'https://raw.githubusercontent.com/NateScarlet/holiday-cn/master/']) {
      try {
        const r = await fetch(`${base}${year}.json`, { signal: AbortSignal.timeout(12000) });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const data = await r.json();
        if (!validCalendar(data, year)) throw new Error('日历格式不完整');
        fs.mkdirSync(this.directory, { recursive: true });
        const target = path.join(this.directory, `${year}.json`);
        fs.writeFileSync(`${target}.tmp`, JSON.stringify(data, null, 2)); fs.renameSync(`${target}.tmp`, target);
        this.data[year] = data; this.updatedAt = new Date().toISOString(); this.error = null;
        return true;
      } catch (e) { errors.push(e.message); }
    }
    this.error = `${year} 年日历更新失败，继续使用缓存；缺失年份暂按周一至周五。`;
    return false;
  }
}
module.exports = { CalendarStore, validCalendar };
