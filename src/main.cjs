const { app, BrowserWindow, ipcMain, Menu, Tray, screen, powerMonitor, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { defaults, validateSettings, createCountdown } = require('./defaults.cjs');
const { Scheduler, dateKey, pauseActive, pickActivity } = require('./scheduler.cjs');
const { CalendarStore } = require('./calendar.cjs');
const { trayIcon } = require('./tray-icon.cjs');
const appearance = require('./appearance.json');
const { loginSettings, probeCommand } = require('./platform.cjs');

const ROOT = path.join(__dirname, '..');
const smoke = process.argv.includes('--smoke');
if (smoke) {
  const suffix = process.argv.find(a => /^--smoke-profile=\d+$/.test(a))?.split('=')[1] || 'default';
  const testRoot = app.isPackaged ? (process.env.BUDDY_TEST_ROOT || app.getPath('temp')) : ROOT;
  app.setPath('userData', path.join(testRoot, `.test-profile-${suffix}`));
}
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
const singleInstance = app.requestSingleInstanceLock();
if (!singleInstance) app.quit();
let settings, calendar, scheduler, pet, reminder, panel, sizePanel, tray, probe, timer;
let fullscreen = false, locked = false, suspended = false, probeHealthy = false;
let currentActivity = null, lastActivityId = null, preview = false, animationOverride = null, animationUntil = 0, saveTimer, shuttingDown = false;
let reminderEpisode = 0, countdownEpisode = 0, currentAnimation = 'idle';
const settingsPath = () => path.join(app.getPath('userData'), 'settings.json');

function persist() {
  fs.mkdirSync(app.getPath('userData'), { recursive: true });
  fs.writeFileSync(`${settingsPath()}.tmp`, JSON.stringify(settings, null, 2));
  fs.renameSync(`${settingsPath()}.tmp`, settingsPath());
}
function readSettings() {
  const base = defaults();
  try { return validateSettings({ ...base, ...JSON.parse(fs.readFileSync(settingsPath(), 'utf8')) }); }
  catch (error) {
    if (fs.existsSync(settingsPath())) {
      fs.copyFileSync(settingsPath(), `${settingsPath()}.invalid-${Date.now()}`);
      console.error('Settings recovered:', error.message);
    }
    return base;
  }
}
function createWindow(page, opts) {
  const win = new BrowserWindow({
    show: false, backgroundColor: '#00000000', icon: path.join(ROOT, 'assets/app-icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), nodeIntegration: false, contextIsolation: true, sandbox: true, backgroundThrottling: true, devTools: !app.isPackaged }, ...opts
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.loadFile(path.join(__dirname, 'ui', `${page}.html`));
  win.webContents.on('did-finish-load', () => broadcast());
  return win;
}
// Leave space for the full hover hint even at the smallest sprite size.
function petWidth(size) { return Math.max(144, size); }
function clampPosition(position, size) {
  const width = petWidth(size);
  const displays = screen.getAllDisplays();
  const target = position && Number.isFinite(position.x) && Number.isFinite(position.y) ? screen.getDisplayNearestPoint(position) : screen.getPrimaryDisplay();
  const r = target.workArea;
  return { x: Math.round(Math.max(r.x, Math.min(position?.x ?? r.x + r.width - width - 36, r.x + r.width - width))), y: Math.round(Math.max(r.y, Math.min(position?.y ?? r.y + r.height - size - 36, r.y + r.height - size - 22))) };
}
function placePet() {
  const size = settings.petSize, pos = clampPosition(settings.position, size);
  pet.setBounds({ x: pos.x, y: pos.y, width: petWidth(size), height: size + 22 });
  pet.setAlwaysOnTop(settings.alwaysOnTop, 'floating');
}
function reminderScreen() {
  return screen.getAllDisplays().find(d => String(d.id) === settings.reminderDisplay)
    ?? screen.getDisplayMatching(pet.getBounds());
}
function placeReminder() {
  const r = reminderScreen().workArea;
  const scale = Math.min(settings.reminderScale / 100, (r.width - 24) / 408, (r.height - 24) / 372);
  const width = Math.round(408 * scale), height = Math.round(372 * scale);
  reminder.setBounds({ x: r.x + r.width - width - 18, y: r.y + r.height - height - 18, width, height });
}
function showPanel() {
  if (!panel || panel.isDestroyed()) {
    panel = createWindow('settings', { width: 1120, height: 790, minWidth: 930, minHeight: 660, frame: false, title: '歇一会儿 · 吉伊的陪伴手帐', backgroundColor: '#f9f7f2', autoHideMenuBar: true });
    panel.on('close', event => { if (!shuttingDown) { event.preventDefault(); panel.hide(); } });
    panel.on('maximize', broadcast);
    panel.on('unmaximize', broadcast);
    panel.once('ready-to-show', () => panel.show());
  } else { panel.show(); panel.focus(); broadcast(); }
}
function showSizePanel() {
  if (!sizePanel || sizePanel.isDestroyed()) {
    sizePanel = createWindow('size', { width: 310, height: 160, frame: false, resizable: false, skipTaskbar: true, alwaysOnTop: true, title: '吉伊 · 调整大小', backgroundColor: '#fffdf8' });
    sizePanel.on('blur', () => sizePanel.hide());
    sizePanel.once('ready-to-show', () => sizePanel.show());
  }
  const cursor = screen.getCursorScreenPoint(), r = screen.getDisplayNearestPoint(cursor).workArea;
  sizePanel.setPosition(Math.max(r.x, Math.min(cursor.x - 155, r.x + r.width - 310)), Math.max(r.y, Math.min(cursor.y - 180, r.y + r.height - 160)));
  if (!sizePanel.webContents.isLoading()) { sizePanel.show(); sizePanel.focus(); broadcast(); }
}
function showPage(page) {
  showPanel();
  const open = () => panel.webContents.send('buddy:animation', { page });
  if (panel.webContents.isLoading()) panel.webContents.once('did-finish-load', open); else open();
}
function desiredAnimation() {
  if (settings.skin === 'sushi') return 'idle';
  if (reminder.isVisible()) return Date.now() - (countdownEpisode || reminderEpisode) < 3200 ? 'knock' : 'wait';
  if (animationOverride && Date.now() < animationUntil) return animationOverride;
  animationOverride = null;
  return currentAnimation;
}
function autoAnimation() {
  const hour = new Date().getHours();
  const pool = hour >= 21 || hour < 7 ? ['sleep', 'sleep', 'idle', 'play'] : hour >= 11 && hour < 14 ? ['eat', 'eat', 'idle', 'play'] : ['office', 'office', 'idle', 'eat', 'play'];
  currentAnimation = pool[Math.floor(Math.random() * pool.length)];
}
function snapshot() {
  const now = new Date(), status = scheduler.state(now);
  return {
    settings, status, animation: desiredAnimation(), fullscreen, locked, preview,
    activity: currentActivity, reminderEpisode, countdownEpisode,
    version: app.getVersion(), appearance, platform: process.platform,
    calendar: { available: !!calendar.data[now.getFullYear()], years: Object.keys(calendar.data), error: calendar.error, updatedAt: calendar.updatedAt, source: 'NateScarlet/holiday-cn' },
    probeHealthy, panelMaximized: !!panel && !panel.isDestroyed() && panel.isMaximized(),
    displays: screen.getAllDisplays().map((d, i) => ({ id: String(d.id), name: d.label || `显示器 ${i + 1}` }))
  };
}
function broadcast() {
  if (!scheduler) return;
  const state = snapshot();
  for (const win of [pet, reminder, panel, sizePanel]) if (win && !win.isDestroyed() && !win.webContents.isLoading()) win.webContents.send('buddy:state', state);
}
function updateTray() {
  if (!tray) return;
  const state = scheduler.state();
  const character = appearance.characters.find(c => c.id === settings.character);
  tray.setToolTip(`歇一会儿 · ${character.name}${state.paused ? '（提醒已暂停）' : state.pending ? '在等你休息一下' : '陪伴中'}`);
  const look = settings.character + '/' + settings.skin;
  if (tray.appearanceKey !== look) {
    tray.setImage(trayIcon(settings.character, settings.skin));
    tray.appearanceKey = look;
  }
  tray.setContextMenu(buildMenu());
}
function hideReminder() { if (reminder?.isVisible()) reminder.hide(); }
let countdownTimeout;
function scheduleCountdown() {
  clearTimeout(countdownTimeout);
  const remaining = settings.countdown?.dueAt - Date.now();
  // The regular tick also checks the deadline after sleep or clock changes.
  if (remaining > 0 && remaining < 360000000) countdownTimeout = setTimeout(tick, remaining);
}
function tick() {
  const now = new Date();
  if (settings.pause && !pauseActive(settings.pause, now)) { settings.pause = null; persist(); }
  const state = scheduler.tick(now);
  const blocked = fullscreen || locked || suspended;
  const due = settings.countdown && +now >= settings.countdown.dueAt;
  if (!due) countdownEpisode = 0;
  else if (!blocked && !countdownEpisode) countdownEpisode = +now;
  if (!state.pending && !preview) { currentActivity = null; reminderEpisode = 0; }
  const shouldShow = (due || preview || state.pending) && !blocked;
  // The reminder portrait temporarily takes the desktop pet's place.
  // Keep the user's visibility preference intact so dismissal restores it.
  if (settings.petVisible && !blocked && !shouldShow) { if (!pet.isVisible()) pet.showInactive(); } else pet.hide();
  if (shouldShow && !due) {
    if (!currentActivity) { currentActivity = pickActivity(settings.activities, lastActivityId); lastActivityId = currentActivity?.id; }
    if (!reminderEpisode) reminderEpisode = Date.now();
  }
  if (shouldShow && !reminder.isVisible()) {
    placeReminder(); reminder.showInactive();
    // Play the one-shot sound in the reminder renderer after it receives the episode.
  } else if (!shouldShow) {
    hideReminder();
  }
  broadcast();
}
function setPause(kind) {
  const now = new Date();
  settings.pause = kind === 'resume' ? null : kind === 'manual' ? { kind: 'manual' } : kind === 'today' ? { kind: 'today', date: dateKey(now) } : { kind: 'timed', until: +now + Number(kind) * 60000 };
  preview = false; currentActivity = null; hideReminder();
  scheduler.reset(settings); persist(); tick(); updateTray();
}
function playAnimation(name) {
  if (settings.skin === 'sushi') return;
  if (!['idle', 'eat', 'sleep', 'office', 'play', 'knock', 'auto'].includes(name)) return;
  if (name === 'auto') animationOverride = null;
  else { animationOverride = name; animationUntil = Date.now() + (name === 'knock' ? 3200 : 8000); }
  broadcast();
}
function buildMenu() {
  return Menu.buildFromTemplate([
    { label: `歇一会儿 · ${appearance.characters.find(c => c.id === settings.character).name}`, enabled: false },
    { label: '切换角色', submenu: appearance.characters.map(c => ({ label: c.name, type: 'radio', checked: c.id === settings.character, click: () => runCommand('appearance', { character: c.id, skin: settings.skin }) })) },
    { label: '更换皮肤（图片预览）…', click: () => showPage('wardrobe') },
    { label: '事件倒计时…', click: () => showPage('timer') },
    { label: settings.petVisible ? '隐藏桌宠' : '显示桌宠', click: () => runCommand('visibility') },
    { label: '总在最前面', type: 'checkbox', checked: settings.alwaysOnTop, click: () => runCommand('top') },
    { type: 'separator' },
    { label: '做点什么', visible: settings.skin !== 'sushi', submenu: [
      ['自动陪伴', 'auto'], ['发会儿呆', 'idle'], ['吃饭时间', 'eat'], ['打个小盹', 'sleep'],
      [appearance.skins.find(s => s.id === settings.skin)?.officeLabels?.[settings.character] || '认真办公', 'office'],
      ['玩一小会儿', 'play'], ['敲敲屏幕', 'knock']
    ].map(([label, name]) => ({ label, click: () => playAnimation(name) })) },
    { label: `角色大小（${settings.petSize}）`, submenu: [
      ...[['迷你', 80], ['小', 120], ['中', 180], ['大', 240]].map(([label, value]) => ({ label: `${label} · ${value}`, type: 'radio', checked: settings.petSize === value, click: () => runCommand('size', value) })),
      { label: `自定义 · ${settings.petSize}`, type: 'radio', checked: ![80, 120, 180, 240].includes(settings.petSize), visible: ![80, 120, 180, 240].includes(settings.petSize), click: showSizePanel },
      { type: 'separator' }, { label: '滑动调节…', click: showSizePanel }
    ] },
    { label: '暂停提醒', submenu: [['30 分钟', '30'], ['1 小时', '60'], ['今天不再提醒', 'today'], ['直到手动恢复', 'manual']].map(([label, kind]) => ({ label, click: () => setPause(kind) })) },
    { label: '恢复提醒', enabled: !!settings.pause, click: () => setPause('resume') },
    { label: '预览一次提醒', click: () => runCommand('preview') },
    { type: 'separator' },
    { label: '打开陪伴手帐 / 设置', click: showPanel },
    { label: '退出助手', click: () => app.quit() }
  ]);
}
async function runCommand(name, value) {
  switch (name) {
    case 'settings': showPanel(); break;
    case 'menu': buildMenu().popup({ window: pet }); break;
    case 'close': panel?.hide(); break;
    case 'minimize': panel?.minimize(); break;
    case 'maximize':
      if (panel && !panel.isDestroyed()) {
        if (panel.isMaximized()) panel.unmaximize(); else panel.maximize();
      }
      break;
    case 'visibility': settings.petVisible = !settings.petVisible; persist(); break;
    case 'top': settings.alwaysOnTop = !settings.alwaysOnTop; pet.setAlwaysOnTop(settings.alwaysOnTop, 'floating'); persist(); break;
    case 'size-panel': showSizePanel(); break;
    case 'size-close': sizePanel?.hide(); break;
    case 'reminder-scale': {
      if (!Number.isInteger(value) || value < 75 || value > 150) throw new Error('提醒框大小无效');
      settings.reminderScale = value;
      placeReminder();
      persist();
      broadcast();
      return snapshot();
    }
    case 'size': settings.petSize = Math.round(Math.max(60, Math.min(320, Number(value) || 180))); placePet(); persist(); break;
    case 'animation': playAnimation(value); break;
    case 'appearance': {
      const next = validateSettings({ ...settings, character: value?.character, skin: value?.skin });
      settings.character = next.character; settings.skin = next.skin;
      persist(); break;
    }
    case 'timer-start':
      if (settings.countdown) throw new Error('已有倒计时，请先取消或确认提醒。');
      settings.countdown = createCountdown(value);
      scheduleCountdown();
      persist(); break;
    case 'timer-clear':
      if (!settings.countdown || settings.countdown.dueAt !== value) break;
      settings.countdown = null;
      scheduleCountdown();
      persist(); break;
    case 'pause': setPause(value); break;
    case 'preview':
      if (!preview && !scheduler.pending) { currentActivity = pickActivity(settings.activities, lastActivityId); preview = true; }
      break;
    case 'ack':
      if (countdownEpisode || (value !== undefined && value !== reminderEpisode)) break;
      if (!preview) scheduler.acknowledge();
      preview = false; currentActivity = null; reminderEpisode = 0; hideReminder(); updateTray(); break;
    case 'calendar': await updateCalendar(); break;
    case 'data': await shell.openPath(app.getPath('userData')); break;
    case 'quit': app.quit(); break;
    default: throw new Error('未知操作');
  }
  tick(); updateTray();
  return snapshot();
}
async function updateCalendar() {
  const year = new Date().getFullYear();
  await calendar.update(year);
  await calendar.update(year + 1);
  tick(); broadcast();
}
function startProbe() {
  const command = probeCommand(process.platform, app.isPackaged ? process.resourcesPath : ROOT, app.isPackaged);
  if (!command) return;
  probe = spawn(command.file, command.args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let buffer = '';
  probe.stdout.on('data', chunk => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/); buffer = lines.pop();
    for (const line of lines) {
      if (line === '1' || line === '0') { probeHealthy = true; fullscreen = line === '1'; tick(); }
      else if (line === 'error') probeHealthy = false;
    }
  });
  probe.stderr.on('data', () => { probeHealthy = false; });
  probe.on('error', () => { probeHealthy = false; });
  probe.on('exit', () => { if (!shuttingDown) { probeHealthy = false; fullscreen = false; broadcast(); } });
}
if (singleInstance) app.whenReady().then(() => {
  if (process.platform === 'win32') app.setAppUserModelId('local.chiikawa.breakbuddy');
  if (process.platform === 'darwin') {
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      { label: app.name, submenu: [{ label: '??????', accelerator: 'Command+,', click: showPanel }, { type: 'separator' }, { role: 'quit', label: '????' }] },
      { role: 'editMenu' }
    ]));
    app.dock?.hide();
  }
  settings = readSettings();
  const firstLaunch = !fs.existsSync(settingsPath());
  if (firstLaunch) persist();
  calendar = new CalendarStore(path.join(app.getPath('userData'), 'calendar'), path.join(ROOT, 'assets/calendar'));
  const year = new Date().getFullYear();
  for (const y of [year - 1, year, year + 1]) calendar.load(y);
  scheduler = new Scheduler(settings, calendar.data);
  pet = createWindow('pet', { width: 220, height: 242, frame: false, transparent: true, hasShadow: false, resizable: false, skipTaskbar: true, focusable: false, title: '吉伊 · 桌面陪伴' });
  reminder = createWindow('reminder', { width: 408, height: 372, frame: false, transparent: true, hasShadow: false, resizable: false, skipTaskbar: true, focusable: false, alwaysOnTop: true, title: '吉伊 · 该歇一会儿啦' });
  reminder.setAlwaysOnTop(true, 'pop-up-menu');
  if (process.platform === 'darwin') {
    for (const win of [pet, reminder]) win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false });
  }
  placePet();
  pet.on('close', e => { if (!shuttingDown) { e.preventDefault(); settings.petVisible = false; persist(); tick(); } });
  reminder.on('close', e => { if (!shuttingDown) e.preventDefault(); });
  tray = new Tray(trayIcon(settings.character, settings.skin));
  tray.appearanceKey = settings.character + '/' + settings.skin;
  if (process.platform !== 'darwin') { tray.on('double-click', showPanel); tray.on('click', showPanel); }
  updateTray();
  ipcMain.handle('buddy:state', () => snapshot());
  ipcMain.handle('buddy:command', (_, name, value) => runCommand(name, value));
  ipcMain.handle('buddy:save', async (_, input) => {
    const normalized = validateSettings({ ...input, countdown: settings.countdown, reminderScale: settings.reminderScale });
    if (!smoke && normalized.autostart !== settings.autostart) app.setLoginItemSettings(loginSettings(process.platform, normalized.autostart, process.execPath, ROOT, app.isPackaged));
    // UI edits cannot overwrite transient position, visibility, or pause changes.
    settings = { ...settings, ...normalized, position: settings.position, pause: settings.pause, petVisible: settings.petVisible };
    if (scheduler.updateSettings(settings)) {
      currentActivity = null; preview = false; hideReminder();
    }
    placePet(); persist(); tick(); updateTray();
    return snapshot();
  });
  ipcMain.on('buddy:move', (event, point) => {
    if (event.sender !== pet.webContents || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return;
    pet.setPosition(Math.round(point.x), Math.round(point.y));
    clearTimeout(saveTimer); saveTimer = setTimeout(() => { settings.position = clampPosition({ x: point.x, y: point.y }, settings.petSize); placePet(); persist(); placeReminder(); }, 250);
  });
  ipcMain.on('buddy:hit', (event, inside) => { if (event.sender === pet.webContents) pet.setIgnoreMouseEvents(!inside, { forward: true }); });
  for (const event of ['display-added', 'display-removed', 'display-metrics-changed']) screen.on(event, () => { placePet(); placeReminder(); broadcast(); });
  powerMonitor.on('lock-screen', () => { locked = true; tick(); });
  powerMonitor.on('unlock-screen', () => { locked = false; tick(); });
  powerMonitor.on('suspend', () => { suspended = true; tick(); });
  powerMonitor.on('resume', () => { suspended = false; tick(); });
  pet.once('ready-to-show', () => { tick(); if (firstLaunch || process.argv.includes('--settings')) showPanel(); });
  startProbe(); autoAnimation(); scheduleCountdown();
  let count = 0;
  timer = setInterval(() => { if (++count % 90 === 0) autoAnimation(); tick(); if (count % 5 === 0) updateTray(); if (count % 3600 === 0 && settings.autoCalendar && !smoke) updateCalendar(); }, 1000);
  if (settings.autoCalendar && !smoke) updateCalendar();
  app.on('second-instance', showPanel);
  app.on('activate', showPanel);
});
app.on('window-all-closed', () => {});
app.on('before-quit', () => { shuttingDown = true; clearInterval(timer); clearTimeout(countdownTimeout); clearTimeout(saveTimer); probe?.kill(); tray?.destroy(); });
