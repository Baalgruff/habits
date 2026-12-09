/* Habit device – web version for a 7" tablet.
   Plain JavaScript, no build step. All data stays in this browser (localStorage),
   with a request for persistent storage and a manual backup/restore. */
(function () {
'use strict';

/* ---------------------------------------------------------------- utilities */
var KEY = 'habitdevice.v1';
var DAY_START_H = 4;              // an evening that ends after midnight still counts for that day
var $app = document.getElementById('app');
var $toast = document.getElementById('toast');

function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function uid() { return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4); }
function pad(n) { return (n < 10 ? '0' : '') + n; }
function keyOf(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function dayOf(ts) { return keyOf(new Date(ts - DAY_START_H * 3600e3)); }
function today() { return dayOf(Date.now()); }
function parseDay(k) { var p = k.split('-'); return new Date(+p[0], +p[1] - 1, +p[2], 12); }
function addDays(k, n) { var d = parseDay(k); d.setDate(d.getDate() + n); return keyOf(d); }
function weekday(k) { return (parseDay(k).getDay() + 6) % 7; }           // 0 = Monday
function weekStart(k) { return addDays(k, -weekday(k)); }
function daysBetween(a, b) { return Math.round((parseDay(b) - parseDay(a)) / 864e5); }
function monthOf(k) { return k.slice(0, 7); }
var WD = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
var WD1 = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
var WD3 = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function longDate(k) { var d = parseDay(k); return WD[weekday(k)] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()]; }
function shortDate(k) { var d = parseDay(k); return d.getDate() + ' ' + MONTHS[d.getMonth()].slice(0, 3); }
function monthName(m) { return MONTHS[+m.slice(5, 7) - 1]; }
function hm(d) { d = d || new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
function minutesNow() { var d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
function toMin(s) { var p = (s || '00:00').split(':'); return (+p[0]) * 60 + (+p[1] || 0); }
function inRange(nowMin, from, to) { var a = toMin(from), b = toMin(to); return a <= b ? (nowMin >= a && nowMin < b) : (nowMin >= a || nowMin < b); }
function dur(min) { min = Math.max(0, Math.round(min)); var h = Math.floor(min / 60), m = min % 60; return h ? h + ' h' + (m ? ' ' + m + ' min' : '') : m + ' min'; }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function round1(v) { return Math.round(v * 10) / 10; }
function lcFirst(s) { s = String(s || ''); return s.charAt(0).toLowerCase() + s.slice(1); }
function singular(s) { return String(s || '').replace(/s$/, ''); }
function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

var ICONS = {
  tv: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M4 4l16 16"/>',
  train: '<path d="M6 8v8M18 8v8M3 10v4M21 10v4M6 12h12"/>',
  book: '<path d="M3 5h6a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H3zM21 5h-6a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h7z"/>',
  walk: '<circle cx="13" cy="4.5" r="1.8"/><path d="M11 21l2-6-3-3 1-5 4 3h3M9 12l-2 4"/>',
  pen: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  leaf: '<path d="M12 22V10M12 10c0-4 3-7 8-7 0 5-3 8-8 7zM12 13c0-3-2-5-6-5 0 4 2 6 6 5z"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  chev: '<path d="M9 6l6 6-6 6"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  play: '<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21.2l8.8-8.8a5.5 5.5 0 0 0 0-7.8z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'
};
function icon(name, size, color, sw) {
  return '<svg aria-hidden="true" width="' + (size || 24) + '" height="' + (size || 24) + '" viewBox="0 0 24 24" fill="none" stroke="' + (color || 'currentColor') + '" stroke-width="' + (sw || 1.8) + '" stroke-linecap="round" stroke-linejoin="round">' + (ICONS[name] || ICONS.leaf) + '</svg>';
}
var COLOR = { clay: '#B5532E', moss: '#3F6B4E', blue: '#3E6A9E', sand: '#A9852F' };
var TILE = ['#C86A43', '#C9A85C', '#7FA28A', '#8098BE', '#B07A9E', '#9C8C6E', '#D08E6A', '#6F9AA0'];

/* ---------------------------------------------------------------- presets */
var PRESETS = {
  notv: { name: 'No-TV evenings', icon: 'tv', color: 'clay', flow: 'evening', freq: { type: 'week', n: 2 },
    plan: 'After dinner, I set out something to do instead of the TV.', tiny: '15 minutes of it', why: '', identity: 'makes things in the evenings',
    pair: 'The good tea, only on these evenings', cue: '18:30', prep: ['Hobby things on the table', 'Remote in the drawer'],
    acts: { high: ['Paint Warhammer', 'Build Lego', 'Gaming', 'Evening walk'], low: ['Draw', 'Write', 'Read', 'Puzzle'] } },
  training: { name: 'Training', icon: 'train', color: 'moss', flow: 'check', freq: { type: 'week', n: 3 }, options: ['Gym', 'Run'],
    plan: 'When I get home from work, shoes on and out.', tiny: '10 minutes', why: '', identity: 'trains regularly', pair: '', cue: '07:00', prep: [] },
  read: { name: 'Read', icon: 'book', color: 'blue', flow: 'check', freq: { type: 'week', n: 4 }, options: [],
    plan: 'After dinner, on the sofa, I open my book.', tiny: 'Read one page', why: '', identity: 'reads', pair: '', cue: '20:30', prep: [] },
  walk: { name: 'Walk', icon: 'walk', color: 'moss', flow: 'check', freq: { type: 'week', n: 3 }, options: [],
    plan: 'After lunch, a walk around the block.', tiny: 'Five minutes outside', why: '', identity: 'gets outside', pair: '', cue: '12:30', prep: [] },
  write: { name: 'Write', icon: 'pen', color: 'sand', flow: 'check', freq: { type: 'week', n: 3 }, options: [],
    plan: 'With my morning coffee, I write a few lines.', tiny: 'One sentence', why: '', identity: 'writes', pair: '', cue: '07:30', prep: [] },
  custom: { name: '', icon: 'leaf', color: 'sand', flow: 'check', freq: { type: 'week', n: 3 }, options: [],
    plan: '', tiny: '', why: '', identity: '', pair: '', cue: '19:00', prep: [] }
};

/* ---------------------------------------------------------------- store */
function defaults() {
  return {
    v: 1, created: today(),
    habits: [], logs: [], plans: {}, checkins: {}, srbai: [], ideas: [],
    prepDone: {}, cueShown: {}, morningShown: {}, dismissed: {}, session: null,
    set: { easy: false, pausedUntil: null, nightFrom: '22:30', nightTo: '06:00', idleSec: 120, sound: true, checkin: true,
      chapterStart: weekStart(today()), chapterWeeks: 6, lastMonthly: monthOf(today()), lastBackup: null,
      pastNote: '' }
  };
}
var S;
function load() {
  try {
    var raw = localStorage.getItem(KEY);
    if (raw) { var d = JSON.parse(raw); var def = defaults(); for (var k in def) if (!(k in d)) d[k] = def[k]; for (var s in def.set) if (!(s in d.set)) d.set[s] = def.set[s]; return d; }
  } catch (e) { console.warn('load failed', e); }
  return defaults();
}
var lastSaveDay = null;
function save() {
  try {
    var json = JSON.stringify(S);
    if (lastSaveDay !== today()) { var prev = localStorage.getItem(KEY); if (prev) localStorage.setItem(KEY + '.yesterday', prev); lastSaveDay = today(); }
    localStorage.setItem(KEY, json);
  } catch (e) { toast('Could not save. Storage may be full.'); }
}
var persistState = 'unknown';
function askPersist() {
  if (navigator.storage && navigator.storage.persist) {
    navigator.storage.persisted().then(function (p) {
      if (p) { persistState = 'yes'; return; }
      return navigator.storage.persist().then(function (g) { persistState = g ? 'yes' : 'no'; });
    }).catch(function () { persistState = 'unknown'; });
  } else persistState = 'unsupported';
}

/* ---------------------------------------------------------------- domain */
function active() { return S.habits.filter(function (h) { return !h.archived && !h.established; }); }
function established() { return S.habits.filter(function (h) { return !h.archived && h.established; }); }
function hab(id) { for (var i = 0; i < S.habits.length; i++) if (S.habits[i].id === id) return S.habits[i]; return null; }
function isPaused(k) { return !!(S.set.pausedUntil && (k || today()) <= S.set.pausedUntil); }
function goalN(h) { return h.freq.type === 'daily' ? 7 : h.freq.n; }
function logFor(hid, k) { for (var i = S.logs.length - 1; i >= 0; i--) { var l = S.logs[i]; if (l.h === hid && l.day === k) return l; } return null; }
function counts(l) { return l.result === 'done' || l.result === 'tiny' || l.result === 'skip'; }
function weekLogs(hid, ws) { var we = addDays(ws, 6); return S.logs.filter(function (l) { return l.h === hid && l.day >= ws && l.day <= we; }); }
function startWeek() { return weekStart(S.created || today()); }
function weekCount(hid, ws) { return weekLogs(hid, ws).filter(counts).length; }
function planned(k, hid) { return S.plans[k] && S.plans[k][hid]; }
function weekHasPlans(hid, ws) { for (var i = 0; i < 7; i++) if (planned(addDays(ws, i), hid)) return true; return false; }
function skipsUsed(hid, m) { return S.logs.filter(function (l) { return l.h === hid && l.result === 'skip' && monthOf(l.day) === m; }).length; }
function skipsLeft(h) { return Math.max(0, (h.skips == null ? 1 : h.skips) - skipsUsed(h.id, monthOf(today()))); }
function lastSrbai(hid) { var a = S.srbai.filter(function (s) { return s.h === hid; }); return a.length ? a[a.length - 1] : null; }
function strength(hid) { var s = lastSrbai(hid); return s ? s.score : null; }
function checkinDue(h) {
  if (h.archived || h.established) return false;
  var age = daysBetween(h.created, today()); if (age < 13) return false;
  var s = lastSrbai(h.id); return !s || daysBetween(s.day, today()) >= 14;
}
function cueLevel(h) {
  if (S.set.easy || isPaused() || h.established) return 0;
  var s = strength(h.id); if (s == null || s < 3) return 2; if (s < 4) return 1; return 0;
}
function eveningEligible(h, k) {
  if (h.flow !== 'evening' || h.archived || h.established || isPaused(k)) return false;
  var ws = weekStart(k);
  if (weekHasPlans(h.id, ws)) return !!planned(k, h.id);
  return weekCount(h.id, ws) < goalN(h);
}
function smallArea(h, ws) {
  var n = goalN(h), d = weekCount(h.id, ws), r = n - d;
  if (r <= 0) return 'Week goal met';
  if (d === 0) return n + (h.freq.type === 'daily' ? ' days' : '') + ' this week';
  return d < r ? d + ' done this week' : r + ' to go this week';
}
function nextPlannedText(h) {
  var t = today();
  for (var i = 0; i < 7; i++) { var k = addDays(t, i), p = planned(k, h.id); if (p && !logFor(h.id, k)) return (typeof p === 'string' ? p : h.name) + (i === 0 ? ' today' : i === 1 ? ' tomorrow' : ' on ' + WD[weekday(k)]); }
  return '';
}
function eveningLogs(sinceDay) { return S.logs.filter(function (l) { var h = hab(l.h); return h && h.flow === 'evening' && (l.result === 'done' || l.result === 'tiny') && (!sinceDay || l.day >= sinceDay); }); }
function choiceColor(choice) {
  var all = []; S.logs.forEach(function (l) { if (l.option && all.indexOf(l.option) < 0) all.push(l.option); });
  var i = all.indexOf(choice); return TILE[(i < 0 ? 0 : i) % TILE.length];
}
function ratingFor(choice) {
  var r = S.logs.filter(function (l) { return l.option === choice && l.rating; });
  if (!r.length) return 0; return r.reduce(function (a, l) { return a + l.rating; }, 0) / r.length;
}
function sortedActs(list) { return list.slice().sort(function (a, b) { return ratingFor(b) - ratingFor(a); }); }
function pendingYesterday() {
  var y = addDays(today(), -1), out = [];
  if (isPaused(y)) return out;
  active().forEach(function (h) { if ((planned(y, h.id) || S.cueShown[y + h.id]) && !logFor(h.id, y)) out.push(h); });
  return out;
}
function patternSuggestion() {
  var since = addDays(today(), -30), byKey = {}, byReason = {};
  S.logs.forEach(function (l) {
    if (l.result !== 'no' || l.day < since || !l.hard) return;
    l.hard.forEach(function (r) { var k = r + '|' + weekday(l.day); byKey[k] = (byKey[k] || 0) + 1; byReason[r] = (byReason[r] || 0) + 1; });
  });
  var best = null;
  Object.keys(byKey).forEach(function (k) { if (byKey[k] >= 2 && (!best || byKey[k] > best.n)) best = { k: k, n: byKey[k] }; });
  if (best) {
    var p = best.k.split('|'), wd = +p[1], id = 'low-' + wd;
    if (!S.dismissed[id]) return { id: id, wd: wd, text: p[0] + ' on a ' + WD[wd] + ', ' + (best.n === 2 ? 'twice' : best.n + ' times') + ' now. Make ' + WD[wd] + ' a low-energy evening by default?' };
  }
  var r = Object.keys(byReason).filter(function (x) { return byReason[x] >= 3; })[0];
  if (r && !S.dismissed['easy-' + monthOf(today())] && !S.set.easy) return { id: 'easy-' + monthOf(today()), easy: true, text: r + ' ' + byReason[r] + ' times this month. Switch to easy mode for a while?' };
  return null;
}
function chapterInfo() {
  var start = S.set.chapterStart, w = Math.floor(daysBetween(start, today()) / 7) + 1, n = 1;
  // chapter number = how many chapters have started since the very first one
  if (S.set.chapterNo) n = S.set.chapterNo;
  return { no: n, week: Math.min(w, S.set.chapterWeeks), of: S.set.chapterWeeks, over: w > S.set.chapterWeeks };
}

/* ---------------------------------------------------------------- view state */
var view = { name: 'today', p: {} };
var sheet = null;           // { html } overlay
function go(name, p) { view = { name: name, p: p || {} }; sheet = null; render(); }
function render() {
  var f = SCREENS[view.name] || SCREENS.today;
  $app.innerHTML = f(view.p) + (sheet ? '<div class="overlay" data-a="closeSheet"><div class="sheet" data-stop="1">' + sheet.html + '</div></div>' : '');
  fixGaps($app);
}
/* Older Chrome (before 84) ignores gap in flex layouts. If so, copy the gaps into margins after each render. */
var flexGapOK = (function () {
  var d = document.createElement('div'); d.style.cssText = 'display:flex;flex-direction:column;row-gap:1px;position:absolute';
  d.appendChild(document.createElement('div')); d.appendChild(document.createElement('div'));
  document.body.appendChild(d); var ok = d.scrollHeight === 1; d.remove(); return ok;
})();
function fixGaps(root) {
  if (flexGapOK) return;
  var all = root.querySelectorAll('*');
  for (var i = 0; i < all.length; i++) {
    var el = all[i], cs = getComputedStyle(el);
    if (cs.display !== 'flex' && cs.display !== 'inline-flex') continue;
    var rg = parseFloat(cs.rowGap) || 0, cg = parseFloat(cs.columnGap) || 0; if (!rg && !cg) continue;
    var col = cs.flexDirection.indexOf('column') === 0, wrap = cs.flexWrap !== 'nowrap', kids = el.children, first = true;
    for (var j = 0; j < kids.length; j++) {
      var k = kids[j]; if (getComputedStyle(k).position === 'absolute') continue;
      if (wrap) { k.style.marginRight = cg + 'px'; k.style.marginBottom = rg + 'px'; continue; }
      if (!first) { if (col) k.style.marginTop = rg + 'px'; else k.style.marginLeft = cg + 'px'; }
      first = false;
    }
    if (wrap) el.style.marginBottom = (-rg) + 'px';
  }
}
function openSheet(html) { sheet = { html: html }; render(); }
function closeSheet() { sheet = null; render(); }
var toastTimer;
function toast(msg) { $toast.textContent = msg; $toast.className = 'toast show'; clearTimeout(toastTimer); toastTimer = setTimeout(function () { $toast.className = 'toast'; }, 2400); }

var audioCtx;
function chime() {
  if (!S.set.sound) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    [523.25, 783.99].forEach(function (f, i) {
      var o = audioCtx.createOscillator(), g = audioCtx.createGain(), t = audioCtx.currentTime + i * 0.14;
      o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.18, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
      o.connect(g); g.connect(audioCtx.destination); o.start(t); o.stop(t + 1);
    });
  } catch (e) { }
}

/* ---------------------------------------------------------------- pieces */
function nav(on) {
  var items = [['today', 'Today'], ['week', 'Week'], ['progress', 'Progress'], ['habits', 'Habits']];
  return '<nav class="nav">' + items.map(function (i) { return '<button data-a="go" data-to="' + i[0] + '"' + (on === i[0] ? ' class="on"' : '') + '>' + i[1] + '</button>'; }).join('') +
    '<button class="gear' + (on === 'settings' ? ' on' : '') + '" data-a="go" data-to="settings" aria-label="Settings">' + icon('gear', 20) + '</button></nav>';
}
function greeting() { var h = new Date().getHours(); return h < 5 ? 'Good night' : h < 10 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; }
function hicon(h, size) { return '<div class="hicon ' + h.color + '"' + (size ? ' style="width:' + size + 'px;height:' + size + 'px"' : '') + '>' + icon(h.icon, 26, COLOR[h.color], 1.7) + '</div>'; }
function pips(h, ws) {
  var n = Math.min(goalN(h), 7), d = weekCount(h.id, ws), s = '';
  for (var i = 0; i < n; i++) s += '<span class="pip' + (i < d ? ' ' + h.color : '') + '"></span>';
  return '<div class="pips">' + s + '</div>';
}
function mosaicHtml(count, cols, newest) {
  var logs = eveningLogs().slice(-count), tiles = '';
  for (var i = 0; i < count; i++) {
    var l = logs[i];
    if (l) tiles += '<i style="background:' + choiceColor(l.option) + (l.result === 'tiny' ? ';opacity:.6' : '') + '"' + (newest && i === logs.length - 1 ? ' class="new"' : '') + '></i>';
    else tiles += '<i></i>';
  }
  return '<div class="mosaic" style="grid-template-columns:repeat(' + cols + ',minmax(0,1fr))">' + tiles + '</div>';
}
function mosaicLegend(dark) {
  var seen = [], out = '';
  eveningLogs().forEach(function (l) { if (l.option && seen.indexOf(l.option) < 0) seen.push(l.option); });
  seen.slice(0, 6).forEach(function (c) { out += '<span style="display:flex;align-items:center;gap:6px"><span style="width:10px;height:10px;border-radius:3px;background:' + choiceColor(c) + '"></span>' + esc(c) + '</span>'; });
  return out ? '<div class="wrap tiny ' + (dark ? 'muted' : 'muted') + '" style="gap:8px 14px">' + out + '</div>' : '';
}

/* ---------------------------------------------------------------- screens */
var SCREENS = {};

SCREENS.today = function () {
  var t = today(), ws = weekStart(t), act = active(), nowM = minutesNow();
  if (!S.habits.length) return SCREENS.firstrun();
  var banners = [];
  if (isPaused()) banners.push('<button class="banner moss" data-a="resume"><b>Paused</b> until ' + shortDate(S.set.pausedUntil) + '. Nothing counts as missed.<span class="go">Resume now</span></button>');
  else if (S.set.easy) banners.push('<button class="banner moss" data-a="go" data-to="settings"><b>Easy mode.</b> Tiny versions count in full. Cues stay quiet.<span class="go">Change</span></button>');
  var pend = pendingYesterday();
  if (pend.length && nowM < 14 * 60) banners.push('<button class="banner" data-a="go" data-to="morning"><b>One thing from yesterday.</b> ' + esc(pend[0].name) + ' wasn\'t logged.<span class="go">Answer</span></button>');
  var due = act.filter(checkinDue);
  if (due.length && !banners.length) banners.push('<button class="banner moss" data-a="srbai" data-h="' + due[0].id + '"><b>Two-week check-in.</b> Four quick questions about ' + esc(lcFirst(due[0].name)) + '.<span class="go">Start</span></button>');
  if (monthOf(t) !== S.set.lastMonthly && S.logs.some(function (l) { return monthOf(l.day) < monthOf(t); }) && !banners.length)
    banners.push('<button class="banner moss" data-a="monthly"><b>Your ' + monthName(addDays(t.slice(0, 8) + '01', -1)) + ' look back is ready.</b><span class="go">Open</span></button>');
  if (S.set.checkin && !S.checkins[t] && nowM >= 20 * 60 && !banners.length)
    banners.push('<button class="banner" data-a="go" data-to="checkin"><b>How was today?</b> Ten seconds, three taps.<span class="go">Check in</span></button>');

  var cards = act.map(function (h) {
    var l = logFor(h.id, t), status = smallArea(h, ws), left = skipsLeft(h), right = '', tagHtml = '';
    if (h.flow === 'evening') {
      var elig = eveningEligible(h, t), lvl = cueLevel(h);
      if (S.session && S.session.h === h.id) { right = '<button class="btn clay" data-a="go" data-to="evening">Back to it</button>'; tagHtml = '<span class="tag">In progress</span>'; }
      else if (l && l.result === 'no') { right = '<button class="iconbtn" data-a="logSheet" data-h="' + h.id + '" aria-label="Change tonight">' + icon('chev', 20, '#6E675F', 2) + '</button>'; tagHtml = '<span class="muted small">' + (l.what === 'chosen' ? 'film night, chosen' : 'not tonight') + '</span>'; }
      else if (l && l.result !== 'no') { right = '<button class="checkbtn" data-a="logSheet" data-h="' + h.id + '" aria-label="Logged tonight">' + icon('check', 24, '#fff', 2.4) + '</button>'; tagHtml = '<span class="muted small">done tonight</span>'; }
      else if (elig) {
        var cueTxt = (h.plan && /^after|^when|^with/i.test(h.plan) ? h.plan.split(',')[0].toLowerCase() : 'tonight');
        if (lvl === 2) { right = '<button class="btn clay" data-a="go" data-to="tonight" data-h="' + h.id + '">Plan tonight</button>'; tagHtml = '<span class="tag">Tonight</span>'; }
        else { right = '<button class="iconbtn" data-a="go" data-to="tonight" data-h="' + h.id + '" aria-label="Open tonight">' + icon('chev', 20, '#6E675F', 2) + '</button>'; tagHtml = '<span class="dot"></span><span class="muted small">tonight, ' + esc(cueTxt.replace(/^tonight$/, 'whenever suits')) + '</span>'; }
      } else { var nx = nextPlannedText(h); if (nx) status += ' · next ' + esc(nx.replace(h.name + ' ', '').replace(/^on /, '')); right = '<button class="iconbtn" data-a="go" data-to="tonight" data-h="' + h.id + '" aria-label="Start an evening anyway">' + icon('chev', 20, '#6E675F', 2) + '</button>'; }
    } else {
      var p = planned(t, h.id), nxt = nextPlannedText(h);
      if (p && !l) tagHtml = '<span class="tag" style="background:var(--moss-tint);color:var(--moss-dk)">' + esc(typeof p === 'string' ? p : 'Today') + ' today</span>';
      if (nxt && (!p || l)) status += ' · ' + esc(nxt);
      right = '<button class="checkbtn' + (l && counts(l) ? '' : ' off') + '" data-a="logSheet" data-h="' + h.id + '" aria-label="Log ' + esc(h.name) + '">' + icon('check', 24, l && counts(l) ? '#fff' : '#6E675F', 2.4) + '</button>';
    }
    var skipTxt = h.flow === 'evening' && left ? ' · ' + plural(left, 'skip', 'skips') + ' left' : '';
    var card = '<div class="card habit">' + hicon(h) + '<div class="grow col gap6"><div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><span class="big">' + esc(h.name) + '</span>' + tagHtml + '</div>' +
      '<div style="display:flex;align-items:center;gap:10px">' + pips(h, ws) + '<span class="small muted">' + status + skipTxt + '</span></div></div>' + right + '</div>';
    // preparation strip (fades with the cue)
    if (h.flow === 'evening' && h.prep && h.prep.length && eveningEligible(h, t) && cueLevel(h) === 2 && !l && !(S.session && S.session.h === h.id)) {
      var done = S.prepDone[t] || {};
      card += '<div class="banner" style="margin-top:-4px;padding:10px 16px;gap:16px;flex-wrap:wrap"><b style="font-size:14px">Before tonight</b>' + h.prep.map(function (x, i) {
        var k = h.id + i; return '<label style="display:flex;align-items:center;gap:8px"><input type="checkbox" data-a="prep" data-k="' + k + '"' + (done[k] ? ' checked' : '') + ' style="width:20px;height:20px;accent-color:#B5532E">' + esc(x) + '</label>';
      }).join('') + '</div>';
    }
    return card;
  }).join('');

  var slots = 3 - act.length, slotHtml = '';
  if (slots > 0) {
    var newest = act.reduce(function (a, h) { return h.created > a ? h.created : a; }, '0000');
    var wait = act.length ? 14 - daysBetween(newest, t) : 0;
    slotHtml = wait > 0 ? '<div class="slot"><span class="hicon" style="background:#E9E3DA">' + icon('plus', 22, '#A39A8F', 2) + '</span><span class="col gap4"><b style="font-size:16px;color:var(--ink2)">Next slot opens in ' + plural(wait, 'day', 'days') + '</b><span class="small">One new habit at a time works better.</span></span></div>'
      : '<button class="slot" data-a="newHabit"><span class="hicon" style="background:#E9E3DA">' + icon('plus', 22, '#6E675F', 2) + '</span><span class="col gap4"><b style="font-size:16px;color:var(--ink2)">Add a habit</b><span class="small">' + slots + ' of 3 slots free. Fewer habits, better odds.</span></span></button>';
  }

  // right panel: this week + strength + identity
  var grid = '';
  for (var i = 0; i < 7; i++) grid += '<span' + (addDays(ws, i) === t ? ' style="color:var(--ink)"' : '') + '>' + WD1[i] + '</span>';
  act.forEach(function (h) {
    for (var i = 0; i < 7; i++) {
      var k = addDays(ws, i), l = logFor(h.id, k), p = planned(k, h.id), st = '';
      if (l && counts(l)) st = 'background:' + COLOR[h.color] + (l.result !== 'done' ? ';opacity:.55' : '');
      else if (p) st = 'background:transparent;border:2px ' + (k < t ? 'solid #D6CDC1' : 'dashed ' + COLOR[h.color]);
      grid += '<span class="wcell' + (k === t ? ' today' : '') + '" style="' + st + '"></span>';
    }
  });
  var focus = act[0], strengthHtml = '';
  if (focus) {
    var s = strength(focus.id), sl = lastSrbai(focus.id), prevS = S.srbai.filter(function (x) { return x.h === focus.id; }).slice(-2)[0];
    var title = s == null ? esc(focus.name) + ' is just starting' : s >= 4 ? esc(focus.name) + ' is almost part of you' : s >= 3 ? esc(focus.name) + ' is taking root' : esc(focus.name) + ' is growing';
    var sub = s == null ? 'First check-in in ' + plural(Math.max(1, 13 - daysBetween(focus.created, t)), 'day', 'days') : 'Strength ' + s + ' of 5' + (prevS && prevS !== sl ? ', up from ' + prevS.score : '');
    if (s != null && s < (prevS ? prevS.score : 0)) sub = 'Strength ' + s + ' of 5';
    var n = S.logs.filter(function (l) { return l.h === focus.id && counts(l) && l.result !== 'skip'; }).length;
    strengthHtml = '<div style="height:1px;background:var(--line)"></div><div class="col gap6"><span style="font-size:15px;font-weight:600">' + title + '</span><span class="tiny muted">' + sub + '</span>' +
      '<div class="bar"><i style="width:' + Math.round(((s || 1) - 1) / 4 * 100) + '%"></i></div>' +
      (focus.identity ? '<span class="tiny muted" style="line-height:1.45">' + plural(n, focus.flow === 'evening' ? 'evening' : 'time', focus.flow === 'evening' ? 'evenings' : 'times') + ' as someone who ' + esc(focus.identity) + '.</span>' : '') + '</div>';
  }
  var side = '<div class="card side" style="gap:14px"><span class="kicker">This week</span><div class="wgrid">' + grid + '</div>' + strengthHtml + '</div>';

  return '<div class="screen"><div class="head"><div><div class="sub">' + longDate(t) + '</div><h1>' + greeting() + '</h1></div><div class="clock" data-clock>' + hm() + '</div></div>' +
    (banners[0] || '') +
    '<div class="row grow"><div class="col grow scroll">' + cards + slotHtml + '</div>' + side + '</div>' + nav('today') + '</div>';
};

SCREENS.firstrun = function () {
  return '<div class="screen"><div class="col gap8"><span class="kicker">Welcome</span><h1 style="margin:0;font-size:36px;font-weight:600;letter-spacing:-.6px">Let\'s start with one habit.</h1>' +
    '<p class="muted" style="margin:0;font-size:18px;line-height:1.5;max-width:760px">One at a time works better than many at once. A second slot opens in two weeks, once this one has found its place.</p></div>' +
    '<div class="row" style="gap:16px">' +
    [['notv', 'No-TV evenings', 'A couple of evenings a week for things you make or play.', 'tv', 'clay'], ['training', 'Training', 'Gym, runs or anything else, planned on set days.', 'train', 'moss'], ['custom', 'Something else', 'Read, walk, write, or your own idea.', 'plus', 'sand']].map(function (o) {
      return '<button class="card grow" data-a="newHabit" data-preset="' + o[0] + '" style="border:none;text-align:left;align-items:flex-start;padding:22px;gap:12px;color:var(--ink)"><span class="hicon ' + o[4] + '">' + icon(o[3], 26, COLOR[o[4]] || '#6E675F', 1.7) + '</span><b style="font-size:20px">' + o[1] + '</b><span class="small muted">' + o[2] + '</span></button>';
    }).join('') + '</div>' +
    '<div class="between mt-auto"><span class="small muted">Everything stays on this tablet. Nothing is sent anywhere.</span><button class="btn ghost sm" data-a="go" data-to="settings">Restore a backup</button></div></div>';
};

SCREENS.tonight = function (p) {
  var h = hab(p.h) || active().filter(function (x) { return x.flow === 'evening'; })[0];
  if (!h) return SCREENS.today();
  p.h = h.id;
  var t = today(), wd = weekday(t), low = (h.lowDays || []).indexOf(wd) >= 0;
  if (p.choice === undefined) p.choice = null;
  var ideas = S.ideas.filter(function (i) { return !i.done; }).slice(0, 2);
  var ideaHtml = ideas.map(function (i) {
    return '<button class="idea' + (p.choice === 'idea:' + i.id ? ' on' : '') + '" data-a="pick" data-v="idea:' + i.id + '"><b>' + esc(i.text) + '</b><span>' + (i.started ? 'Started ' + shortDate(i.started) : 'Saved for an evening') + '</span></button>';
  }).join('') + (p.adding ? '<div class="idea" style="padding:8px 10px"><input class="input" id="ideaInput" placeholder="An idea for an evening" style="height:40px;background:#fff"><div style="display:flex;gap:6px;margin-top:4px"><button class="btn sm accent" data-a="addIdea" style="height:30px;font-size:13px">Save</button><button class="btn sm" data-a="cancelIdea" style="height:30px;font-size:13px">Cancel</button></div></div>'
    : '<button class="idea add" data-a="startIdea"><b>+ Add an idea</b><span>For a future evening</span></button>');
  function col(list, label, ic, color) {
    return '<div class="card" style="gap:12px"><div style="display:flex;align-items:center;gap:10px">' + icon(ic, 20, color, 1.8) + '<span class="kicker" style="color:' + color + '">' + label + ' · your favourites first</span></div>' +
      '<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">' + sortedActs(list).map(function (a) { return '<button class="opt' + (p.choice === a ? ' on' : '') + '" data-a="pick" data-v="' + esc(a) + '">' + esc(a) + '</button>'; }).join('') + '</div></div>';
  }
  var highCol = col(h.acts.high, 'High energy', 'bolt', '#E0956D'), lowCol = col(h.acts.low, 'Low energy', 'moon', '#9DB8A4');
  var label = p.choice ? (p.choice.indexOf('idea:') === 0 ? (S.ideas.filter(function (i) { return 'idea:' + i.id === p.choice; })[0] || {}).text : p.choice) : '';
  var cue = h.plan ? h.plan.split(',')[0] : 'Tonight';
  return '<div class="screen dark"><div class="head"><div class="col gap6"><span class="kicker clay">' + esc(cue) + ' · ' + esc(h.name) + '</span><h1>Tonight is ' + (h.flow === 'evening' ? 'a ' + esc(lcFirst(singular(h.name))) : 'for ' + esc(lcFirst(h.name))) + '. What\'s the plan?</h1>' +
    '<span class="muted" style="font-size:16px">Pick one thing.' + (h.pair ? ' Tonight\'s treat: ' + esc(h.pair.charAt(0).toLowerCase() + h.pair.slice(1)) + '.' : '') + '</span></div><div class="clock" data-clock>' + hm() + '</div></div>' +
    '<div class="col gap8"><span class="kicker">From your idea list</span><div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px">' + ideaHtml + '</div></div>' +
    '<div class="row grow" style="display:grid;grid-template-columns:1fr 1fr;gap:16px">' + (low ? lowCol + highCol : highCol + lowCol) + '</div>' +
    '<div style="display:flex;gap:12px;align-items:center"><button class="btn lg accent" data-a="startEvening"' + (p.choice ? '' : ' disabled style="opacity:.45"') + '>' + icon('play', 18) + (p.choice ? 'Start: ' + esc(label) : 'Pick something first') + '</button>' +
    '<button class="btn lg ghost" data-a="startTiny"' + (p.choice ? '' : ' disabled style="opacity:.45"') + '>Too tired? ' + esc(h.tiny || 'Just a little') + '</button>' +
    '<button class="btn ghost" data-a="notTonight" style="margin-left:auto;border:none">Not tonight</button><button class="btn ghost" data-a="go" data-to="today" style="border:none">Back</button></div></div>';
};

function elapsedMin() {
  var s = S.session; if (!s) return 0;
  var br = s.breakMs + (s.breakAt ? Date.now() - s.breakAt : 0);
  return (Date.now() - s.start - br) / 60000;
}
function timerText() { var m = Math.floor(elapsedMin()); return Math.floor(m / 60) + ':' + pad(m % 60); }
SCREENS.evening = function () {
  var s = S.session; if (!s) return SCREENS.today();
  var h = hab(s.h) || {};
  return '<div class="screen dark" style="background:#161513;align-items:center;padding-top:40px">' +
    '<span class="kicker clay">' + esc(h.name || '') + ' · ' + esc(s.label) + (s.tiny ? ' · tiny version' : '') + '</span>' +
    '<div class="grow col" style="align-items:center;justify-content:center;gap:14px"><span data-timer style="font-size:150px;font-weight:300;letter-spacing:-6px;line-height:1;color:#E9E2D8' + (s.breakAt ? ';opacity:.4' : '') + '">' + timerText() + '</span>' +
    '<span class="muted" style="font-size:20px">' + (s.breakAt ? 'On a break' : 'Started at ' + hm(new Date(s.start)) + (h.pair ? ' · ' + esc(h.pair.charAt(0).toLowerCase() + h.pair.slice(1)) : '')) + '</span></div>' +
    '<div style="display:flex;gap:14px"><button class="btn lg ghost" data-a="breakToggle">' + (s.breakAt ? 'Resume' : 'Break') + '</button><button class="btn lg accent" data-a="finishEvening">Done for tonight</button><button class="btn lg ghost" data-a="cancelEvening" style="border:none">Cancel</button></div>' +
    '<span class="tiny" style="color:#6F675E">Tap Done when you stop. The time is logged for you.</span></div>';
};

SCREENS.logged = function (p) {
  var l = S.logs.filter(function (x) { return x.id === p.log; })[0]; if (!l) return SCREENS.today();
  var h = hab(l.h) || {}, ws = weekStart(l.day), n = goalN(h), d = weekCount(h.id, ws);
  var pct = Math.min(1, d / n), C = 2 * Math.PI * 27;
  var daysLeft = 6 - weekday(l.day);
  var met = d >= n ? 'Week goal met' + (daysLeft > 1 ? ', with ' + daysLeft + ' days to spare' : '') : (n - d) + ' more to go this week';
  var streakWeeks = 0; for (var w = 1; w <= 12; w++) { if (weekCount(h.id, addDays(ws, -7 * w)) >= n) streakWeeks++; else break; }
  var total = S.logs.filter(function (x) { return x.h === h.id && (x.result === 'done' || x.result === 'tiny'); }).length;
  var idea = l.idea ? S.ideas.filter(function (i) { return i.id === l.idea; })[0] : null;
  function rb(v, t) { return '<button class="chip' + (l.rating === v ? ' on' : '') + '" data-a="rate" data-v="' + v + '" data-log="' + l.id + '">' + t + '</button>'; }
  return '<div class="screen dark" style="flex-direction:row;gap:36px;padding:36px 44px 28px">' +
    '<div class="col grow" style="gap:18px"><div class="center" style="width:72px;height:72px;border-radius:50%;background:var(--night-accent)">' + icon('check', 36, '#1F1D1A', 2.6) + '</div>' +
    '<div class="col gap6"><span style="font-size:36px;font-weight:600;letter-spacing:-.5px;line-height:1.15">' + (l.result === 'tiny' ? 'The tiny version counts. Logged.' : 'A good evening. Logged.') + '</span><span style="font-size:19px;color:#CFC6BA">' + esc(l.option || h.name) + (l.minutes ? ' · ' + dur(l.minutes) : '') + '</span></div>' +
    '<div class="card" style="flex-direction:row;align-items:center;gap:18px"><div style="position:relative;width:64px;height:64px;flex:none"><svg aria-hidden="true" width="64" height="64" viewBox="0 0 64 64"><circle cx="32" cy="32" r="27" fill="none" stroke="#3A3530" stroke-width="7"/><circle cx="32" cy="32" r="27" fill="none" stroke="#E0956D" stroke-width="7" stroke-linecap="round" stroke-dasharray="' + (C * pct).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 32 32)"/></svg><span class="center" style="position:absolute;top:0;left:0;right:0;bottom:0;font-weight:700">' + d + '/' + n + '</span></div>' +
    '<div class="col gap4"><span style="font-size:18px;font-weight:600">' + met + '</span><span class="muted small">' + (streakWeeks && d >= n ? (streakWeeks + 1) + ' weeks in a row you\'ve hit it.' : 'Every evening counts, not just perfect weeks.') + '</span></div></div>' +
    '<div style="display:flex;align-items:center;gap:10px"><span style="font-size:16px;font-weight:600;color:#CFC6BA;margin-right:4px">How did it feel?</span>' + rb(1, 'Meh') + rb(2, 'Good') + rb(3, 'Great') + '</div>' +
    (idea && !idea.done ? '<div style="display:flex;align-items:center;gap:10px"><span class="muted">Finished "' + esc(idea.text) + '"?</span><button class="chip" data-a="ideaDone" data-id="' + idea.id + '">Cross it off</button></div>' : '') +
    (h.identity ? '<div style="display:flex;align-items:center;gap:12px;color:var(--night-muted);font-size:15px">' + icon('leaf', 20, '#9DB8A4') + '<span>' + plural(total, 'evening', 'evenings') + ' as someone who ' + esc(h.identity) + '.</span></div>' : '') +
    '<button class="btn lg" data-a="goodnight" style="margin-top:auto;align-self:flex-start;background:var(--night-ink);color:var(--night)">Goodnight</button></div>' +
    '<div class="card" style="width:360px;flex:none;gap:14px;padding:22px"><span class="kicker">Your evenings, growing</span>' + mosaicHtml(48, 8, true) +
    '<span class="small muted">Every evening adds a tile, coloured by what you did. Tonight\'s is outlined.</span>' + mosaicLegend(true) + '</div></div>';
};

SCREENS.checkin = function (p) {
  var t = today(), c = p.v || S.checkins[t] || {};
  p.v = c;
  function row(key, name, hint) {
    var b = ''; for (var i = 1; i <= 5; i++) b += '<button' + (c[key] === i ? ' class="on"' : '') + ' data-a="ci" data-k="' + key + '" data-v="' + i + '" aria-label="' + name + ' ' + i + ' of 5">' + i + '</button>';
    return '<div class="card" style="flex-direction:row;align-items:center;gap:24px;padding:14px 20px"><div class="col gap4" style="width:190px"><span style="font-size:20px;font-weight:600">' + name + '</span><span class="tiny muted">' + hint + '</span></div><div class="scale grow">' + b + '</div></div>';
  }
  var ready = c.mood && c.energy && c.craving;
  return '<div class="screen dark" style="padding:32px 44px 26px;gap:20px"><div class="head"><div class="col gap6"><span class="kicker">Before bed · 10 seconds</span><h1>How was today?</h1></div><div class="clock" data-clock>' + hm() + '</div></div>' +
    '<div class="col grow" style="justify-content:center;gap:16px">' + row('mood', 'Mood', 'low to good') + row('energy', 'Energy', 'drained to full') + row('craving', 'Screen craving', 'none to strong') + '</div>' +
    '<div style="display:flex;gap:14px;align-items:center"><button class="btn lg accent" data-a="ciSave"' + (ready ? '' : ' disabled style="opacity:.45"') + '>Done</button><button class="btn lg ghost" data-a="ciSkip">Skip tonight</button><span class="muted" style="margin-left:auto;font-size:15px">Rough day? Skipping is fine too.</span></div></div>';
};

SCREENS.morning = function (p) {
  var pend = pendingYesterday();
  if (!pend.length) { setTimeout(function () { go('today'); }, 0); return '<div class="screen"></div>'; }
  var h = pend[0], y = addDays(today(), -1);
  p.ans = p.ans || {};
  var a = p.ans;
  var pat = patternSuggestion();
  function chip(group, v, label) { var on = group === 'hard' ? (a.hard || []).indexOf(v) >= 0 : a[group] === v; return '<button class="chip' + (on ? ' on' : '') + '" data-a="mAns" data-g="' + group + '" data-v="' + esc(v) + '">' + label + '</button>'; }
  var noPart = a.result === 'no' ? ((h.flow === 'evening' ? '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><span style="width:150px;font-size:15px;font-weight:700;color:var(--ink2)">What happened?</span>' + chip('what', 'chosen', 'Chose a film night') + chip('what', 'drifted', 'Drifted into TV') + '</div>' : '') +
    '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><span style="width:150px;font-size:15px;font-weight:700;color:var(--ink2)">What made it hard?</span>' + chip('hard', 'Short on sleep', 'Short on sleep') + chip('hard', 'Workday', 'Workday') + chip('hard', 'Social', 'Social') + chip('hard', 'Other', 'Other') + '</div>') : '';
  function big(v, label, cls) { return '<button class="btn lg ' + (a.result === v ? cls : 'ghost') + '" data-a="mAns" data-g="result" data-v="' + v + '" style="flex:1;height:64px">' + label + '</button>'; }
  var why = h.why ? '<span class="small muted">Your why: "' + esc(h.why) + '"</span>' : '';
  return '<div class="screen"><div class="head"><div><div class="sub">' + longDate(today()) + '</div><h1>' + greeting() + '. One thing from yesterday.</h1></div><div class="clock" data-clock>' + hm() + '</div></div>' +
    '<div class="row grow"><div class="card grow" style="gap:16px;padding:22px 24px"><div style="display:flex;align-items:center;gap:16px">' + hicon(h, 56) + '<div class="col gap4"><span class="kicker clay">' + WD[weekday(y)] + ' · not logged</span><span style="font-size:24px;font-weight:600">' + (h.flow === 'evening' ? 'Did the ' + esc(lcFirst(singular(h.name))) + ' happen?' : 'Did ' + esc(lcFirst(h.name)) + ' happen?') + '</span></div></div>' +
    '<div style="display:flex;gap:12px">' + big('done', 'Yes, it did', 'clay') + big('tiny', 'Tiny version', 'clay') + big('no', 'Not this time', 'ink') + '</div>' + noPart +
    (a.result === 'no' ? '<div class="banner" style="background:var(--chip);color:var(--ink2)">' + icon('leaf', 20, '#6E675F') + '<div class="col gap4"><span>That\'s fine. Some days, just getting through is enough.</span>' + why + '</div></div>' : '') +
    '<div class="mt-auto" style="display:flex;gap:12px"><button class="btn lg ink" data-a="mSave"' + (a.result ? '' : ' disabled style="opacity:.45"') + '>Save</button><button class="btn lg ghost" data-a="go" data-to="today" style="border:none">Later</button></div></div>' +
    '<div class="col side">' + (pat ? '<div class="card clay"><span class="kicker clay">A pattern</span><span class="small">' + esc(pat.text) + '</span><div style="display:flex;gap:8px"><button class="btn sm clay grow" data-a="patYes" data-id="' + pat.id + '"' + (pat.wd != null ? ' data-wd="' + pat.wd + '"' : '') + '>Yes</button><button class="btn sm ghost clay-line grow" data-a="patNo" data-id="' + pat.id + '">Not now</button></div></div>' : '') +
    '<div class="card moss grow"><span class="kicker moss">A rough patch?</span><span class="small">Easy mode: tiny versions count in full, cues stay quiet, nothing counts as missed.</span><div class="mt-auto" style="display:flex;gap:8px"><button class="btn sm moss grow" data-a="easyOn">Easy mode</button><button class="btn sm ghost moss-line grow" data-a="pauseSheet">Pause</button></div></div></div></div></div>';
};

SCREENS.week = function (p) {
  var t = today();
  if (p.off == null) p.off = weekday(t) >= 5 ? 1 : 0;
  var ws = addDays(weekStart(t), 7 * p.off), act = active();
  var cols = '140px repeat(7,minmax(0,1fr))';
  var head = '<div class="pgrid tiny muted" style="grid-template-columns:' + cols + ';text-align:center;font-weight:700"><span></span>' + WD3.map(function (d, i) { return '<span' + (addDays(ws, i) === t ? ' style="color:var(--ink)"' : '') + '>' + d + ' ' + parseDay(addDays(ws, i)).getDate() + '</span>'; }).join('') + '</div>';
  var rows = act.map(function (h) {
    var n = 0, cells = '';
    for (var i = 0; i < 7; i++) {
      var k = addDays(ws, i), pl = planned(k, h.id), l = logFor(h.id, k), past = k < t;
      if (pl) n++;
      var lbl = l && counts(l) ? (l.result === 'skip' ? 'Skip' : 'Done') : pl ? (typeof pl === 'string' ? pl : h.flow === 'evening' ? 'Evening' : 'Planned') : past ? '' : '+';
      if (past && !(l && counts(l))) lbl = '';
      var on = pl || (l && counts(l));
      cells += '<button class="pcell' + (on ? ' on' : '') + (past ? ' past' : '') + '" data-a="plan" data-h="' + h.id + '" data-k="' + k + '"' + (on ? ' style="background:' + COLOR[h.color] + '"' : '') + (past ? ' disabled' : '') + ' aria-label="' + esc(h.name) + ' ' + WD[i] + '">' + esc(lbl) + '</button>';
    }
    return '<div class="pgrid" style="grid-template-columns:' + cols + '"><div class="col gap4"><span style="font-size:17px;font-weight:600">' + esc(h.name) + '</span><span class="tiny" style="font-weight:600;color:' + COLOR[h.color] + '">' + n + ' of ' + goalN(h) + ' planned</span></div>' + cells + '</div>';
  }).join('<div style="height:1px;background:var(--line)"></div>');
  // last week summary
  var lw = addDays(weekStart(t), -7);
  var last = lw < weekStart(S.created) ? '' : act.filter(function (h) { return weekStart(h.created) <= lw; }).map(function (h) { var c = weekCount(h.id, lw), sk = weekLogs(h.id, lw).filter(function (l) { return l.result === 'skip'; }).length; return '<div class="between" style="font-size:16px"><span>' + esc(h.name) + '</span><b style="color:' + COLOR[h.color] + '">' + c + ' / ' + goalN(h) + (sk ? ' · skip used' : '') + '</b></div>'; }).join('');
  var due = act.filter(checkinDue)[0];
  var step = null;
  act.forEach(function (h) {
    if (step || h.freq.type !== 'week' || h.freq.n >= 7) return;
    var ok = 0; for (var w = 1; w <= 3; w++) if (weekCount(h.id, addDays(weekStart(t), -7 * w)) >= h.freq.n) ok++;
    if (ok === 3 && !S.dismissed['step-' + h.id + '-' + weekStart(t)]) step = h;
  });
  return '<div class="screen"><div class="head"><div><div class="sub">' + shortDate(ws) + ' – ' + shortDate(addDays(ws, 6)) + '</div><h1>' + (p.off ? 'Plan next week' : 'This week') + '</h1></div>' +
    '<div style="display:flex;gap:10px;align-items:center"><div class="seg"><button data-a="weekOff" data-v="0"' + (p.off ? '' : ' class="on"') + '>This week</button><button data-a="weekOff" data-v="1"' + (p.off ? ' class="on"' : '') + '>Next week</button></div><button class="btn sm ghost" data-a="pauseSheet">Pause</button></div></div>' +
    '<div class="row grow"><div class="card grow scroll" style="gap:14px">' + (act.length ? head + rows : '<span class="muted">No habits yet.</span>') +
    '<span class="tiny muted mt-auto" style="display:flex;gap:8px;align-items:center">' + icon('moon', 16, '#6E675F') + 'Tap a day to plan it. Cues follow your plan and get quieter as a habit sticks. Each habit has its skips for the month.</span></div>' +
    '<div class="col side"><div class="card" style="gap:8px"><span class="kicker">Last week</span>' + (last || '<span class="small muted">Nothing yet.</span>') + '</div>' +
    (due ? '<div class="card" style="gap:8px"><b style="font-size:15px">Two-week check-in is due</b><button class="btn sm" data-a="srbai" data-h="' + due.id + '" style="background:var(--moss-tint);color:var(--ink)">4 quick questions, under a minute</button></div>' : '') +
    (step ? '<div class="card clay grow"><b style="font-size:16px;color:var(--clay-dk)">Ready for a step up?</b><span class="small">' + esc(step.name) + ': three weeks at ' + step.freq.n + ' of ' + step.freq.n + '. Make it ' + (step.freq.n + 1) + ' from Monday?</span><div class="mt-auto" style="display:flex;gap:8px"><button class="btn sm clay grow" data-a="stepUp" data-h="' + step.id + '">Make it ' + (step.freq.n + 1) + '</button><button class="btn sm ghost clay-line grow" data-a="stepKeep" data-h="' + step.id + '">Keep ' + step.freq.n + '</button></div></div>' : '') +
    '</div></div>' + nav('week') + '</div>';
};

SCREENS.srbai = function (p) {
  var h = hab(p.h); if (!h) return SCREENS.today();
  p.items = p.items || [0, 0, 0, 0];
  var st = ['do automatically', 'do without having to consciously remember', 'do without thinking', 'start doing before I realise I\'m doing it'];
  var rows = st.map(function (s, i) {
    var b = ''; for (var v = 1; v <= 5; v++) b += '<button' + (p.items[i] === v ? ' class="on"' : '') + ' data-a="sr" data-i="' + i + '" data-v="' + v + '" aria-label="' + v + ' of 5">' + v + '</button>';
    return '<div class="between" style="padding:10px 0;border-top:1px solid var(--line);gap:20px"><span style="font-size:17px;line-height:1.35">' + s + '</span><div class="scale round">' + b + '</div></div>';
  }).join('');
  var hist = S.srbai.filter(function (x) { return x.h === h.id; }).slice(-5);
  var ready = p.items.every(function (x) { return x > 0; }), score = ready ? round1((p.items[0] + p.items[1] + p.items[2] + p.items[3]) / 4) : null;
  var bars = hist.concat(ready ? [{ day: today(), score: score, now: true }] : []).map(function (x) {
    return '<div class="col" style="flex:1;align-items:center;gap:4px;justify-content:flex-end;height:100%"><div style="width:100%;max-width:44px;height:' + Math.round(x.score / 5 * 100) + '%;border-radius:6px 6px 0 0;background:' + (x.now ? '#3F6B4E' : '#A9C4AE') + '"></div><span class="tiny">' + (x.now ? 'Now' : shortDate(x.day)) + '</span></div>';
  }).join('');
  var prev = hist.length ? hist[hist.length - 1].score : null;
  var grad = ready && score >= 4 && prev != null && prev >= 4;
  return '<div class="screen"><div class="head"><div><div class="sub">Two-week check-in · ' + esc(h.name) + '</div><h1>How automatic does it feel now?</h1></div></div>' +
    '<div class="row grow"><div class="card grow" style="gap:4px"><div class="between"><span style="font-size:17px;font-weight:600;color:var(--ink2)">' + esc(h.name) + ' is something I…</span><span class="tiny muted" style="width:262px;display:flex;justify-content:space-between;font-weight:700;letter-spacing:.6px"><span>DISAGREE</span><span>AGREE</span></span></div>' + rows + '</div>' +
    '<div class="col side"><div class="card moss grow"><span class="kicker moss">Habit strength</span><div style="display:flex;align-items:baseline;gap:6px"><span style="font-size:46px;font-weight:700">' + (score == null ? '–' : score) + '</span><span style="font-size:18px">of 5</span></div>' +
    '<span class="small">' + (prev != null ? 'Last time: ' + prev : 'Your first check-in for this habit.') + '</span><div style="flex:1;display:flex;align-items:flex-end;gap:8px;min-height:60px">' + bars + '</div>' +
    '<span class="small">' + (grad ? 'Two check-ins at 4 or more. It\'s part of you now.' : 'It graduates at 4 or more, two check-ins in a row.') + '</span></div>' +
    '<button class="btn ' + (grad ? 'moss' : 'ink') + '" data-a="srSave"' + (ready ? '' : ' disabled style="opacity:.45"') + '>' + (grad ? 'Graduate it' : 'Save') + '</button><button class="btn ghost" data-a="go" data-to="today" style="border:none">Later</button></div></div></div>';
};

function weeklyAverages(nWeeks) {
  var ws0 = weekStart(today()), out = [];
  nWeeks = Math.min(nWeeks, daysBetween(startWeek(), ws0) / 7 + 1);
  for (var w = nWeeks - 1; w >= 0; w--) {
    var ws = addDays(ws0, -7 * w), acc = { mood: [], energy: [], craving: [] };
    for (var i = 0; i < 7; i++) { var c = S.checkins[addDays(ws, i)]; if (c) { acc.mood.push(c.mood); acc.energy.push(c.energy); acc.craving.push(c.craving); } }
    function avg(a) { return a.length ? round1(a.reduce(function (x, y) { return x + y; }, 0) / a.length) : null; }
    out.push({ ws: ws, mood: avg(acc.mood), energy: avg(acc.energy), craving: avg(acc.craving) });
  }
  return out;
}
function lineChart(data) {
  var W = 600, H = 360, x0 = 50, x1 = 480, y0 = 330, y1 = 20, n = data.length;
  function X(i) { return n === 1 ? (x0 + x1) / 2 : x0 + (x1 - x0) * i / (n - 1); }
  function Y(v) { return y0 - (v - 1) / 4 * (y0 - y1); }
  var series = [['mood', 'Mood', '#2E8B6B'], ['energy', 'Energy', '#2B6CB8'], ['craving', 'Craving', '#D06A1F']];
  var g = '';
  [1, 2, 3, 4, 5].forEach(function (v) { g += '<line x1="' + x0 + '" x2="' + x1 + '" y1="' + Y(v) + '" y2="' + Y(v) + '" stroke="' + (v === 1 ? '#D6CDC1' : '#ECE6DD') + '"/>' + (v % 2 ? '<text x="' + (x0 - 14) + '" y="' + (Y(v) + 4) + '" text-anchor="end">' + v + '</text>' : ''); });
  data.forEach(function (d, i) { g += '<text x="' + X(i) + '" y="' + (y0 + 24) + '" text-anchor="middle">' + (i === n - 1 ? 'This week' : shortDate(d.ws)) + '</text>'; });
  var ends = [];
  series.forEach(function (s) {
    var pts = [], last = null;
    data.forEach(function (d, i) { if (d[s[0]] != null) { pts.push(X(i).toFixed(1) + ',' + Y(d[s[0]]).toFixed(1)); last = { x: X(i), y: Y(d[s[0]]), v: d[s[0]] }; } });
    if (pts.length > 1) g += '<polyline fill="none" stroke="' + s[2] + '" stroke-width="2" stroke-linejoin="round" points="' + pts.join(' ') + '"/>';
    if (last) { g += '<circle cx="' + last.x + '" cy="' + last.y + '" r="5" fill="' + s[2] + '" stroke="#FBFAF7" stroke-width="2"/>'; ends.push({ y: last.y, x: last.x, t: s[1] + ' ' + last.v }); }
  });
  ends.sort(function (a, b) { return a.y - b.y; });
  for (var i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 18) ends[i].y = ends[i - 1].y + 18;
  ends.forEach(function (e) { g += '<text x="' + (e.x + 12) + '" y="' + (e.y + 4) + '" fill="#24211D" font-weight="600" font-size="13">' + e.t + '</text>'; });
  return '<svg role="img" aria-label="Weekly averages of mood, energy and screen craving" viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;flex:1;min-height:0" font-family="Manrope,sans-serif" font-size="12" fill="#6E675F">' + g + '</svg>';
}

SCREENS.progress = function () {
  var t = today(), ws0 = weekStart(t), act = active().concat(established()), ch = chapterInfo();
  var evening = act.filter(function (h) { return h.flow === 'evening'; })[0], others = act.filter(function (h) { return h !== evening; });
  var first = evening || act[0];
  var weeksCard = '';
  if (first) {
    var n = goalN(first), bars = '', labels = '', met = 0, tot = 0, maxV = n + 1;
    var fw = weekStart(first.created < S.created ? first.created : S.created), nW = clamp(daysBetween(fw, ws0) / 7, 0, 5);
    for (var w = nW; w >= 0; w--) {
      var ws = addDays(ws0, -7 * w), c = weekCount(first.id, ws); if (c > maxV) maxV = c;
    }
    for (w = nW; w >= 0; w--) {
      ws = addDays(ws0, -7 * w); c = weekCount(first.id, ws);
      if (w > 0) { tot++; if (c >= n) met++; }
      bars += '<div style="flex:1;height:' + Math.max(3, Math.round(c / maxV * 100)) + '%;border-radius:8px 8px 0 0;background:' + (c >= n ? COLOR[first.color] : '#E6C9B8') + (w === 0 ? ';opacity:.7' : '') + '"></div>';
      labels += '<span style="flex:1;text-align:center;white-space:nowrap">' + (w === 0 ? 'Now' : shortDate(ws)) + '</span>';
    }
    var all = S.logs.filter(function (l) { return l.h === first.id && (l.result === 'done' || l.result === 'tiny'); }).length;
    weeksCard = '<div class="card grow" style="gap:12px"><span class="kicker">' + esc(first.name) + ' per week</span><div style="display:flex;align-items:baseline;gap:10px"><span style="font-size:42px;font-weight:700;letter-spacing:-1px;color:' + COLOR[first.color] + '">' + all + '</span><span class="small muted">in total' + (tot ? ' · goal met ' + met + ' of ' + plural(tot, 'week', 'weeks') : ' · first week') + '</span></div>' +
      '<div style="flex:1;position:relative;display:flex;align-items:flex-end;gap:10px;border-bottom:1px solid #E2DACF;min-height:80px"><div style="position:absolute;left:0;right:0;bottom:' + Math.round(n / maxV * 100) + '%;border-top:1.5px dashed #C9BDAE"></div><span class="tiny muted" style="position:absolute;right:0;bottom:' + Math.round(n / maxV * 100) + '%;font-weight:600">goal ' + n + '</span>' + bars + '</div><div class="tiny muted" style="display:flex;gap:10px">' + labels + '</div></div>';
  }
  // what filled the evenings
  var byChoice = {}, mins = 0;
  eveningLogs(addDays(ws0, -7 * 5)).forEach(function (l) { var c = l.option || 'Other'; byChoice[c] = byChoice[c] || { n: 0, m: 0 }; byChoice[c].n++; byChoice[c].m += l.minutes || 0; mins += l.minutes || 0; });
  var keys = Object.keys(byChoice).sort(function (a, b) { return byChoice[b].n - byChoice[a].n; }).slice(0, 5), top = keys.length ? byChoice[keys[0]].n : 1;
  var rated = eveningLogs(addDays(ws0, -7 * 5)).filter(function (l) { return l.rating; }), good = rated.filter(function (l) { return l.rating >= 2; }).length;
  var fill = '<div class="card grow" style="gap:12px"><span class="kicker">What filled those evenings</span>' + (keys.length ? keys.map(function (k) {
    return '<div class="col gap4"><div class="between" style="font-size:15px"><b style="font-weight:600">' + esc(k) + '</b><span class="muted" style="white-space:nowrap">' + byChoice[k].n + '×' + (byChoice[k].m ? ' · ' + dur(byChoice[k].m) : '') + '</span></div><div class="bar" style="height:10px"><i style="width:' + Math.round(byChoice[k].n / top * 100) + '%;background:' + choiceColor(k) + '"></i></div></div>';
  }).join('') : '<span class="small muted">Your evenings will show up here.</span>') +
    '<span class="small muted mt-auto">' + (mins ? dur(mins) + ' away from the TV.' : '') + (rated.length ? ' You rated ' + good + ' of ' + rated.length + ' evenings good or great.' : '') + '</span></div>';
  var right = others.map(function (h) {
    var ls = S.logs.filter(function (l) { return l.h === h.id && (l.result === 'done' || l.result === 'tiny') && l.day >= addDays(ws0, -35); }), opts = {};
    ls.forEach(function (l) { if (l.option) opts[l.option] = (opts[l.option] || 0) + 1; });
    return '<div class="card" style="gap:6px"><span class="kicker">' + esc(h.name) + '</span><div style="display:flex;align-items:baseline;gap:8px"><span style="font-size:34px;font-weight:700;color:' + COLOR[h.color] + '">' + ls.length + '</span><span class="small muted">in 6 weeks</span></div>' + (Object.keys(opts).length ? '<span class="small">' + Object.keys(opts).map(function (o) { return opts[o] + ' ' + esc(o.toLowerCase()); }).join(' · ') + '</span>' : '') + '</div>';
  }).join('');
  var strengthCard = '<div class="card moss grow" style="gap:10px"><span class="kicker moss">Habit strength</span>' + act.map(function (h) {
    var s = strength(h.id); return '<div class="col gap4"><span style="font-size:15px;font-weight:600;color:var(--ink)">' + esc(h.name) + (h.established ? ' · established' : '') + '</span><div class="bar"><i style="width:' + (s ? Math.round((s - 1) / 4 * 100) : 0) + '%"></i></div><span class="tiny">' + (s == null ? 'First check-in after two weeks' : 'Strength ' + s + ' of 5') + '</span></div>';
  }).join('') + '</div>';
  return '<div class="screen"><div class="head"><div><div class="sub">Chapter ' + ch.no + ' · week ' + ch.week + ' of ' + ch.of + '</div><h1>You\'re doing the work</h1></div><div style="display:flex;gap:8px"><button class="btn sm" data-a="go" data-to="feelings">How you\'ve felt</button><button class="btn sm" data-a="monthly">Month look back</button></div></div>' +
    (ch.over ? '<button class="banner moss" data-a="newChapter"><b>Chapter ' + ch.no + ' is complete.</b> Keep what worked, adjust the rest.<span class="go">Start chapter ' + (ch.no + 1) + '</span></button>' : '') +
    '<div class="row grow" style="display:grid;grid-template-columns:1.15fr 1fr .9fr;gap:16px">' + (weeksCard || '<div class="card"></div>') + fill + '<div class="col">' + right + strengthCard + '</div></div>' + nav('progress') + '</div>';
};

SCREENS.feelings = function () {
  var data = weeklyAverages(6), any = data.some(function (d) { return d.mood != null; }), ch = chapterInfo(), t = today(), ws = weekStart(t);
  var thisWeek = S.logs.filter(function (l) { return l.day >= ws && l.result === 'no' && l.what; });
  var chosen = thisWeek.filter(function (l) { return l.what === 'chosen'; }).length, drifted = thisWeek.filter(function (l) { return l.what === 'drifted'; }).length;
  var since = addDays(t, -30), reasons = {};
  S.logs.forEach(function (l) { if (l.day >= since && l.hard) l.hard.forEach(function (r) { reasons[r] = (reasons[r] || 0) + 1; }); });
  var rk = Object.keys(reasons).sort(function (a, b) { return reasons[b] - reasons[a]; }).slice(0, 3);
  var low = null; data.forEach(function (d) { if (d.craving != null && (!low || d.craving < low.craving)) low = d; });
  return '<div class="screen"><div class="head"><div><div class="sub">Chapter ' + ch.no + ' · week ' + ch.week + ' of ' + ch.of + '</div><h1>How you\'ve felt</h1></div><button class="btn sm" data-a="go" data-to="progress">Back to progress</button></div>' +
    '<div class="row grow"><div class="card grow" style="gap:8px"><div class="between"><span class="kicker">Weekly average, 1 to 5</span><div class="wrap tiny" style="gap:14px;color:var(--ink2)"><span style="display:flex;align-items:center;gap:6px"><span class="dot" style="background:#2E8B6B"></span>Mood</span><span style="display:flex;align-items:center;gap:6px"><span class="dot" style="background:#2B6CB8"></span>Energy</span><span style="display:flex;align-items:center;gap:6px"><span class="dot" style="background:#D06A1F"></span>Screen craving</span></div></div>' +
    (any ? lineChart(data) : '<div class="grow center muted" style="text-align:center">Your evening check-ins will draw lines here.<br>Three taps a night is enough.</div>') + '</div>' +
    '<div class="col side"><div class="card" style="gap:8px"><span class="kicker">Screen time this week</span><div class="between"><span>Chosen, film night</span><b>' + chosen + '</b></div><div class="between"><span>Drifted into it</span><b>' + drifted + '</b></div></div>' +
    '<div class="card" style="gap:8px"><span class="kicker">When old habits came back</span>' + (rk.length ? rk.map(function (r) { return '<div class="between"><span>' + esc(r) + '</span><b>' + reasons[r] + '</b></div>'; }).join('') : '<span class="small muted">Nothing in the last month.</span>') + '</div>' +
    '<div class="card moss grow" style="gap:6px"><span class="kicker moss">Your own pattern</span><span class="small">' + esc(S.set.pastNote || (low && any && data.filter(function (d) { return d.craving != null; }).length >= 3 ? '' : 'Patterns from your check-ins show up here after a few weeks.')) + (low && any && data.filter(function (d) { return d.craving != null; }).length >= 3 ? ' This chapter, craving has been lowest in the week of ' + shortDate(low.ws) + '.' : '') + '</span></div></div></div></div>';
};

function monthGoal(h, m) {
  var first = m + '-01', next = addDays(first, 32).slice(0, 8) + '01', last = addDays(next, -1);
  var from = h.created > first ? h.created : first, days = Math.max(0, daysBetween(from, last) + 1);
  for (var k = from; k <= last; k = addDays(k, 1)) if (isPaused(k)) days--;
  return Math.max(1, Math.round(goalN(h) * days / 7));
}
SCREENS.monthly = function (p) {
  var m = p.m || monthOf(addDays(today().slice(0, 8) + '01', -1)), act = S.habits.filter(function (h) { return !h.archived; });
  var inM = S.logs.filter(function (l) { return monthOf(l.day) === m; });
  var weeksInMonth = 4.3;
  var cards = act.slice(0, 3).map(function (h) {
    var ls = inM.filter(function (l) { return l.h === h.id && (l.result === 'done' || l.result === 'tiny'); }), goal = monthGoal(h, m);
    var mins = ls.reduce(function (a, l) { return a + (l.minutes || 0); }, 0);
    return '<div class="card" style="gap:4px"><span class="kicker">' + esc(h.name) + '</span><span style="font-size:42px;font-weight:700;letter-spacing:-1px;color:' + COLOR[h.color] + '">' + ls.length + '</span><span class="small">' + (ls.length >= goal ? 'Goal was about ' + goal + '. You made it.' : 'Goal was about ' + goal + '.') + (mins ? ' ' + dur(mins) + ' in total.' : '') + '</span></div>';
  }).join('');
  var done = S.ideas.filter(function (i) { return i.done && monthOf(i.done) === m; }), waiting = S.ideas.filter(function (i) { return !i.done; }).length;
  var rated = inM.filter(function (l) { return l.rating; }), good = rated.filter(function (l) { return l.rating >= 2; }).length;
  var strengthRows = act.map(function (h) {
    var a = S.srbai.filter(function (s) { return s.h === h.id && monthOf(s.day) <= m; }); if (!a.length) return '';
    var last = a[a.length - 1], first = a.filter(function (s) { return monthOf(s.day) === m; })[0];
    return '<div class="col gap4"><b style="font-size:16px;color:var(--ink)">' + esc(h.name) + '</b><span class="small">Strength ' + last.score + ' of 5' + (first && first !== last ? ', up from ' + first.score : '') + '</span></div>';
  }).join('');
  var main = act.filter(function (h) { return !h.established; })[0];
  var sugg = main ? (function () {
    var ls = inM.filter(function (l) { return l.h === main.id && counts(l); }).length, goal = monthGoal(main, m);
    return ls >= goal ? 'Keep ' + esc(lcFirst(main.name)) + ' at ' + goalN(main) + ' a week, or step it up if it felt easy.' : 'Keep the goal as it is. A busy month is still a month of practice.';
  })() : 'Add a habit when you\'re ready.';
  var backupDays = S.set.lastBackup ? daysBetween(S.set.lastBackup, today()) : null;
  return '<div class="screen"><div class="head"><div><div class="sub">' + longDate(today()) + ' · a new month</div><h1>' + monthName(m) + ', looking back</h1></div></div>' +
    '<div style="display:grid;grid-template-columns:repeat(' + Math.max(1, Math.min(3, act.length)) + ',minmax(0,1fr));gap:16px">' + cards + '</div>' +
    '<div class="row grow" style="display:grid;grid-template-columns:1fr 1fr 1.1fr;gap:16px"><div class="card" style="gap:10px"><span class="kicker">Crossed off your idea list</span>' + (done.length ? done.map(function (i) { return '<div style="display:flex;gap:10px;align-items:center">' + icon('check', 20, '#3F6B4E', 2.2) + '<b style="font-size:16px;font-weight:600">' + esc(i.text) + '</b></div>'; }).join('') : '<span class="small muted">Nothing this month, and that\'s fine.</span>') + '<span class="small muted mt-auto">' + plural(waiting, 'idea', 'ideas') + ' waiting for an evening.</span></div>' +
    '<div class="card moss" style="gap:10px"><span class="kicker moss">Habit strength</span>' + (strengthRows || '<span class="small">Check-ins start after two weeks.</span>') + (rated.length ? '<span class="small mt-auto">You rated ' + good + ' of ' + rated.length + ' evenings good or great.</span>' : '') + '</div>' +
    '<div class="card clay" style="gap:10px"><span class="kicker clay">For ' + monthName(monthOf(today())) + '</span><span style="font-size:17px;font-weight:700;line-height:1.35;color:#5C3524">' + sugg + '</span>' +
    '<span class="small">' + (backupDays == null || backupDays > 25 ? 'Good moment for a backup of your data.' : 'Backup saved ' + plural(backupDays, 'day', 'days') + ' ago.') + '</span>' +
    '<div class="mt-auto" style="display:flex;gap:8px">' + (backupDays == null || backupDays > 25 ? '<button class="btn sm ghost clay-line grow" data-a="backup">Save backup</button>' : '') + '<button class="btn sm clay grow" data-a="monthDone">Start ' + monthName(monthOf(today())) + '</button></div></div></div></div>';
};

SCREENS.habits = function () {
  var list = function (arr, title) {
    if (!arr.length) return '';
    return '<span class="kicker" style="margin-top:6px">' + title + '</span>' + arr.map(function (h) {
      return '<button class="card habit" data-a="editHabit" data-h="' + h.id + '" style="border:none;text-align:left;color:var(--ink)">' + hicon(h) + '<div class="grow col gap4"><span class="big">' + esc(h.name) + '</span><span class="small muted">' + (h.freq.type === 'daily' ? 'Every day' : goalN(h) + ' times a week') + (h.plan ? ' · ' + esc(h.plan) : '') + '</span></div>' + icon('chev', 20, '#6E675F', 2) + '</button>';
    }).join('');
  };
  var act = active();
  return '<div class="screen"><div class="head"><div><div class="sub">' + act.length + ' of 3 slots in use</div><h1>Your habits</h1></div>' + (act.length < 3 ? '<button class="btn clay" data-a="newHabit">' + icon('plus', 20, '#fff', 2) + 'New habit</button>' : '') + '</div>' +
    '<div class="col grow scroll">' + list(act, 'Building') + list(established(), 'Established') + list(S.habits.filter(function (h) { return h.archived; }), 'Archived') +
    (S.habits.length ? '' : '<span class="muted">No habits yet.</span>') + '</div>' + nav('habits') + '</div>';
};

SCREENS.edit = function (p) {
  var f = p.f;
  function txt(key, ph) { return '<input class="input" data-f="' + key + '" value="' + esc(f[key] || '') + '" placeholder="' + esc(ph) + '">'; }
  var presetBtns = [['read', 'Read'], ['walk', 'Walk'], ['write', 'Write'], ['training', 'Training'], ['notv', 'No-TV evenings'], ['custom', 'Your own']].map(function (x) {
    return '<button class="chip' + (p.preset === x[0] ? ' on moss' : '') + '" data-a="preset" data-v="' + x[0] + '">' + x[1] + '</button>';
  }).join('');
  var icons = ['tv', 'train', 'book', 'walk', 'pen', 'leaf', 'heart', 'sun'].map(function (n) { return '<button class="iconbtn" data-a="fIcon" data-v="' + n + '" style="width:44px;height:44px;' + (f.icon === n ? 'border-color:var(--ink);border-width:2px' : '') + '" aria-label="Icon ' + n + '">' + icon(n, 22, '#3B3631') + '</button>'; }).join('');
  var colors = ['clay', 'moss', 'blue', 'sand'].map(function (c) { return '<button data-a="fColor" data-v="' + c + '" aria-label="Colour ' + c + '" style="width:36px;height:36px;border-radius:50%;border:3px solid ' + (f.color === c ? 'var(--ink)' : 'transparent') + ';background:' + COLOR[c] + '"></button>'; }).join('');
  var freq = '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><div class="seg"><button data-a="fFreq" data-v="daily"' + (f.freq.type === 'daily' ? ' class="on"' : '') + '>Daily</button><button data-a="fFreq" data-v="week"' + (f.freq.type === 'week' ? ' class="on"' : '') + '>Per week</button></div>' +
    (f.freq.type === 'week' ? '<div class="stepper"><button data-a="fN" data-v="-1" aria-label="Fewer">−</button><b>' + f.freq.n + '</b><button data-a="fN" data-v="1" aria-label="More">+</button></div>' : '') + '</div>';
  var flow = '<div class="seg"><button data-a="fFlow" data-v="check"' + (f.flow === 'check' ? ' class="on"' : '') + '>Tick it off</button><button data-a="fFlow" data-v="evening"' + (f.flow === 'evening' ? ' class="on"' : '') + '>Evening with timer</button></div>';
  var isNew = !p.id;
  return '<div class="screen"><div class="head"><div style="display:flex;align-items:center;gap:14px"><button class="iconbtn" data-a="go" data-to="' + (S.habits.length ? 'habits' : 'today') + '" aria-label="Back" style="width:44px;height:44px;background:var(--chip2);border:none">' + icon('back', 20, '#24211D', 2) + '</button><h1 style="margin:0">' + (isNew ? 'New habit' : 'Edit habit') + '</h1></div>' +
    '<div style="display:flex;gap:8px">' + (isNew ? '' : (f.established ? '' : '<button class="btn sm ghost" data-a="graduate">Mark established</button>') + '<button class="btn sm ghost" data-a="archive">' + (f.archived ? 'Restore' : 'Archive') + '</button>') + '<button class="btn moss" data-a="saveHabit">' + (isNew ? 'Add habit' : 'Save') + '</button></div></div>' +
    '<div class="row grow"><div class="card scroll" style="width:300px;flex:none"><span class="kicker">Start from an idea</span><div class="wrap">' + presetBtns + '</div><span class="tiny muted">Each idea fills in sensible settings. Change anything.</span>' +
    '<span class="kicker" style="margin-top:8px">Icon and colour</span><div class="wrap">' + icons + '</div><div class="wrap">' + colors + '</div></div>' +
    '<div class="card grow scroll" style="gap:14px"><div class="field">' +
    '<label>Name</label>' + txt('name', 'What is the habit?') +
    '<label>How often</label>' + freq +
    '<label>How to log</label>' + flow +
    (f.flow === 'check' ? '<label>Choices</label>' + txt('optionsText', 'Optional, e.g. Gym, Run') : '') +
    '<label>Cue time</label><input class="input" type="time" data-f="cue" value="' + esc(f.cue) + '" style="width:140px">' +
    '</div><div class="card moss" style="gap:10px"><span class="kicker moss">Make it stick</span><div class="field" style="grid-template-columns:130px 1fr">' +
    '<label style="color:var(--moss-dk)">Plan</label>' + txt('plan', 'After [something I already do], I will…') +
    '<label style="color:var(--moss-dk)">If it\'s hard</label>' + txt('tiny', 'The tiny version that still counts') +
    '<label style="color:var(--moss-dk)">Why</label>' + txt('why', 'Why this matters to you') +
    '<label style="color:var(--moss-dk)">I\'m becoming</label>' + txt('identity', 'someone who…') +
    '<label style="color:var(--moss-dk)">Pair it with</label>' + txt('pair', 'A treat you only have then (optional)') +
    (f.flow === 'evening' ? '<label style="color:var(--moss-dk)">Prepare</label>' + txt('prepText', 'Small steps before, comma separated') +
      '<label style="color:var(--moss-dk)">High energy</label>' + txt('highText', 'Comma separated') +
      '<label style="color:var(--moss-dk)">Low energy</label>' + txt('lowText', 'Comma separated') : '') +
    '<label style="color:var(--moss-dk)">Skips a month</label><div class="stepper"><button data-a="fSkips" data-v="-1" aria-label="Fewer skips">−</button><b>' + f.skips + '</b><button data-a="fSkips" data-v="1" aria-label="More skips">+</button></div>' +
    '</div></div>' + (isNew ? '<span class="small muted">Starts ' + (weekday(today()) === 0 ? 'today, a fresh week.' : 'now. Monday is a good fresh start if you want to wait.') + '</span>' : '') + '</div></div></div>';
};
function draftFrom(src) {
  var f = JSON.parse(JSON.stringify(src));
  f.optionsText = (f.options || []).join(', ');
  f.prepText = (f.prep || []).join(', ');
  f.highText = f.acts ? f.acts.high.join(', ') : 'Paint, Build something, Gaming, A walk';
  f.lowText = f.acts ? f.acts.low.join(', ') : 'Draw, Write, Read, Puzzle';
  if (f.skips == null) f.skips = 1;
  return f;
}
function splitList(s) { return (s || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean); }

SCREENS.settings = function () {
  var ps = { yes: 'Permanent. The browser won\'t clear it on its own.', no: 'Best effort. Add the app to the home screen and open it from there, then check again.', unsupported: 'This browser can\'t confirm it. Use backups.', unknown: 'Checking…' }[persistState];
  var bd = S.set.lastBackup ? 'Last backup ' + shortDate(S.set.lastBackup) : 'No backup yet';
  function tog(key, on, label, sub) { return '<div class="between"><div class="col gap4"><b style="font-size:16px">' + label + '</b>' + (sub ? '<span class="tiny muted">' + sub + '</span>' : '') + '</div><div class="seg"><button data-a="tog" data-k="' + key + '" data-v="1"' + (on ? ' class="on"' : '') + '>On</button><button data-a="tog" data-k="' + key + '" data-v="0"' + (on ? '' : ' class="on"') + '>Off</button></div></div>'; }
  return '<div class="screen"><div class="head"><div><div class="sub">Everything stays on this tablet</div><h1>Settings</h1></div></div>' +
    '<div class="row grow"><div class="card grow scroll" style="gap:16px">' +
    tog('easy', S.set.easy, 'Easy mode', 'For rough patches. Tiny versions count in full, cues stay quiet.') +
    '<div class="between"><div class="col gap4"><b style="font-size:16px">Pause</b><span class="tiny muted">' + (isPaused() ? 'Paused until ' + shortDate(S.set.pausedUntil) : 'Holidays, illness. Nothing counts as missed.') + '</span></div>' + (isPaused() ? '<button class="btn sm" data-a="resume">Resume now</button>' : '<button class="btn sm" data-a="pauseSheet">Pause…</button>') + '</div>' +
    tog('checkin', S.set.checkin, 'Evening check-in', 'Mood, energy and screen craving, three taps.') +
    tog('sound', S.set.sound, 'Sound when logging', '') +
    '<div class="between"><div class="col gap4"><b style="font-size:16px">Night screen</b><span class="tiny muted">The idle screen turns dark and dim between these times.</span></div><div style="display:flex;gap:8px;align-items:center"><input class="input" type="time" data-set="nightFrom" value="' + S.set.nightFrom + '" style="width:150px"><span>to</span><input class="input" type="time" data-set="nightTo" value="' + S.set.nightTo + '" style="width:150px"></div></div>' +
    '<div class="between"><div class="col gap4"><b style="font-size:16px">Chapters</b><span class="tiny muted">Chapter ' + chapterInfo().no + ', started ' + shortDate(S.set.chapterStart) + '.</span></div><div style="display:flex;gap:8px;align-items:center"><div class="stepper"><button data-a="chW" data-v="-1" aria-label="Shorter">−</button><b>' + S.set.chapterWeeks + '</b><button data-a="chW" data-v="1" aria-label="Longer">+</button></div><span class="small muted">weeks</span></div></div>' +
    '<div class="col gap6"><b style="font-size:16px">Your own note</b><input class="input" data-set="pastNote" value="' + esc(S.set.pastNote) + '" placeholder="Optional, e.g. something you learned before. Shown under How you\'ve felt."></div>' +
    '</div><div class="col side scroll"><div class="card" style="gap:10px"><span class="kicker">Your data</span><span class="small">Storage: ' + ps + '</span><span class="small muted">' + bd + ' · ' + plural(S.logs.length, 'entry', 'entries') + '</span>' +
    '<button class="btn sm moss" data-a="backup">Save backup file</button><button class="btn sm" data-a="backupText">Show backup as text</button><button class="btn sm" data-a="restoreSheet">Restore a backup</button><button class="btn sm" data-a="earlierSheet">Add earlier data</button>' + (S.earlier ? '<span class="tiny muted">Earlier data added ' + (S.earlier.added ? shortDate(S.earlier.added) : '') + '</span>' : '') + '</div>' +
    '<div class="card" style="gap:8px"><span class="kicker">Start over</span><button class="btn sm ghost" data-a="resetAsk">Erase everything…</button></div></div></div>' + nav('settings') + '</div>';
};

SCREENS.idle = function () {
  var t = today(), night = inRange(minutesNow(), S.set.nightFrom, S.set.nightTo), lines = '';
  active().forEach(function (h) {
    var l = logFor(h.id, t), txt = '';
    if (h.flow === 'evening' && eveningEligible(h, t) && !l) txt = 'Tonight: ' + lcFirst(singular(h.name));
    else if (l && counts(l)) txt = h.name + ': done today';
    else if (planned(t, h.id)) txt = (typeof planned(t, h.id) === 'string' ? planned(t, h.id) : h.name) + ' today';
    if (txt) lines += '<div style="display:flex;align-items:center;gap:12px"><span style="width:12px;height:12px;border-radius:4px;background:' + (night ? '#5A2418' : COLOR[h.color]) + '"></span><span style="font-size:19px;font-weight:600">' + esc(txt) + '</span></div>';
  });
  var n = eveningLogs().length;
  return '<div class="idle' + (night ? ' night' : '') + '" data-a="wake"><div class="col" style="width:380px;flex:none;gap:0"><span class="t" data-clock>' + hm() + '</span><span style="margin-top:14px;font-size:22px;font-weight:500;' + (night ? '' : 'color:var(--muted)') + '">' + longDate(t) + '</span>' +
    (night ? '' : '<div class="col mt-auto" style="gap:14px">' + lines + '</div>') + '</div>' +
    (night ? '' : '<div class="col grow" style="justify-content:center;gap:16px">' + (n ? mosaicHtml(84, 12, false) + '<div class="between small muted"><span>Your evenings</span><span>' + n + ' so far</span></div>' : '<div class="muted" style="font-size:18px">Your evenings will grow into a picture here.</div>') + '</div>') + '</div>';
};

/* ---------------------------------------------------------------- actions */
function logResult(h, k, result, extra) {
  var l = logFor(h.id, k);
  if (l) S.logs.splice(S.logs.indexOf(l), 1);
  l = { id: uid(), day: k, h: h.id, result: result, at: Date.now() };
  for (var x in extra || {}) l[x] = extra[x];
  S.logs.push(l); save(); return l;
}
var A = {
  go: function (d) { go(d.to, d.h ? { h: d.h } : {}); },
  closeSheet: function () { closeSheet(); },
  wake: function () { go('today'); },
  resume: function () { S.set.pausedUntil = null; save(); toast('Welcome back.'); render(); },
  easyOn: function () { S.set.easy = true; save(); toast('Easy mode on. Tiny versions count in full.'); go('today'); },
  prep: function (d, el) { S.prepDone[today()] = S.prepDone[today()] || {}; S.prepDone[today()][d.k] = el.checked; save(); },
  pauseSheet: function () {
    openSheet('<span class="kicker">Pause</span><b style="font-size:22px">Take a break from everything?</b><span class="small muted">Goals and cues stop. Nothing counts as missed. Your habits are waiting when you\'re back.</span><div style="display:flex;gap:10px"><button class="btn" data-a="pause" data-v="3">3 days</button><button class="btn" data-a="pause" data-v="7">A week</button><button class="btn" data-a="pause" data-v="14">Two weeks</button></div><button class="btn ghost" data-a="closeSheet">Cancel</button>');
  },
  pause: function (d) { S.set.pausedUntil = addDays(today(), +d.v - 1); save(); toast('Paused until ' + shortDate(S.set.pausedUntil) + '.'); go('today'); },
  newHabit: function (d) {
    var key = d.preset || (active().length ? 'custom' : 'custom');
    var src = PRESETS[key]; var f = draftFrom(src); f.created = today();
    go('edit', { f: f, preset: key });
  },
  preset: function (d) { var f = draftFrom(PRESETS[d.v]); f.created = view.p.f.created; f.id = view.p.f.id; view.p.f = f; view.p.preset = d.v; render(); },
  editHabit: function (d) { var h = hab(d.h); go('edit', { f: draftFrom(h), id: h.id }); },
  fIcon: function (d) { view.p.f.icon = d.v; render(); },
  fColor: function (d) { view.p.f.color = d.v; render(); },
  fFreq: function (d) { view.p.f.freq.type = d.v; if (!view.p.f.freq.n) view.p.f.freq.n = 3; render(); },
  fN: function (d) { view.p.f.freq.n = clamp(view.p.f.freq.n + +d.v, 1, 7); render(); },
  fFlow: function (d) { view.p.f.flow = d.v; render(); },
  fSkips: function (d) { view.p.f.skips = clamp(view.p.f.skips + +d.v, 0, 4); render(); },
  saveHabit: function () {
    var f = view.p.f;
    if (!f.name || !f.name.trim()) { toast('Give the habit a name first.'); return; }
    var h = {
      id: f.id || uid(), name: f.name.trim(), icon: f.icon, color: f.color, flow: f.flow, freq: { type: f.freq.type, n: f.freq.type === 'daily' ? 7 : f.freq.n },
      options: f.flow === 'check' ? splitList(f.optionsText) : [], plan: f.plan || '', tiny: f.tiny || '', why: f.why || '', identity: (f.identity || '').replace(/^someone who\s*/i, ''),
      pair: f.pair || '', cue: f.cue || '19:00', prep: f.flow === 'evening' ? splitList(f.prepText) : [], acts: { high: splitList(f.highText), low: splitList(f.lowText) },
      skips: f.skips, created: f.created || today(), established: !!f.established, archived: !!f.archived, lowDays: f.lowDays || []
    };
    if (h.flow === 'evening' && !h.acts.high.length && !h.acts.low.length) h.acts = PRESETS.notv.acts;
    var i = S.habits.map(function (x) { return x.id; }).indexOf(h.id);
    if (i >= 0) S.habits[i] = h; else S.habits.push(h);
    save(); toast(i >= 0 ? 'Saved.' : 'Added. Start small.'); go(i >= 0 ? 'habits' : 'today');
  },
  archive: function () { var h = hab(view.p.id); h.archived = !h.archived; save(); go('habits'); },
  graduate: function () { var h = hab(view.p.id); h.established = true; save(); toast('Established. Its slot is free again.'); go('habits'); },
  logSheet: function (d) {
    var h = hab(d.h), t = today(), l = logFor(h.id, t);
    if (l && l.result !== 'no') {
      openSheet('<span class="kicker">' + esc(h.name) + '</span><b style="font-size:22px">Logged today' + (l.option ? ': ' + esc(l.option) : '') + (l.result === 'tiny' ? ' (tiny version)' : l.result === 'skip' ? ' (skip)' : '') + '</b><div style="display:flex;gap:10px"><button class="btn ghost" data-a="undoLog" data-h="' + h.id + '">Undo</button><button class="btn ink" data-a="closeSheet">Keep it</button></div>');
      return;
    }
    var opts = (h.options || []).map(function (o) { return '<button class="chip" data-a="sheetOpt" data-v="' + esc(o) + '">' + esc(o) + '</button>'; }).join('');
    var p = planned(t, h.id);
    openSheet('<span class="kicker">' + esc(h.name) + '</span><b style="font-size:22px">Nice. What did you do?</b>' + (opts ? '<div class="wrap" id="sheetOpts" data-sel="' + esc(typeof p === 'string' ? p : '') + '">' + opts + '</div>' : '') +
      '<div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn moss" data-a="quickLog" data-h="' + h.id + '" data-r="done">Done</button><button class="btn" data-a="quickLog" data-h="' + h.id + '" data-r="tiny">' + esc(h.tiny ? 'Tiny: ' + h.tiny : 'Tiny version') + '</button>' +
      (skipsLeft(h) ? '<button class="btn ghost" data-a="quickLog" data-h="' + h.id + '" data-r="skip">Use a skip (' + skipsLeft(h) + ' left)</button>' : '') + '</div><button class="btn ghost" data-a="closeSheet" style="border:none;align-self:flex-start">Cancel</button>');
    var box = document.getElementById('sheetOpts'); if (box && box.dataset.sel) A.sheetOpt({ v: box.dataset.sel });
  },
  sheetOpt: function (d) { var box = document.getElementById('sheetOpts'); if (!box) return; box.dataset.sel = d.v; Array.prototype.forEach.call(box.children, function (b) { b.className = 'chip' + (b.textContent === d.v ? ' on moss' : ''); }); },
  quickLog: function (d) {
    var h = hab(d.h), box = document.getElementById('sheetOpts'), opt = box && box.dataset.sel ? box.dataset.sel : undefined;
    var r = d.r === 'tiny' && S.set.easy ? 'done' : d.r;
    logResult(h, today(), r, opt ? { option: opt } : {});
    if (r !== 'skip') chime();
    toast(r === 'skip' ? 'Skip used. The goal stays intact.' : d.r === 'tiny' ? 'The tiny version counts.' : 'Logged. Well done.');
    closeSheet();
  },
  undoLog: function (d) { var l = logFor(d.h, today()); if (l) { S.logs.splice(S.logs.indexOf(l), 1); save(); } closeSheet(); },
  pick: function (d) { view.p.choice = d.v; render(); },
  startIdea: function () { view.p.adding = true; render(); var i = document.getElementById('ideaInput'); if (i) i.focus(); },
  cancelIdea: function () { view.p.adding = false; render(); },
  addIdea: function () { var i = document.getElementById('ideaInput'), v = i && i.value.trim(); if (v) { var id = uid(); S.ideas.push({ id: id, text: v, done: null }); save(); view.p.choice = 'idea:' + id; } view.p.adding = false; render(); },
  startEvening: function () { A._start(false); },
  startTiny: function () { A._start(true); },
  _start: function (tiny) {
    var p = view.p; if (!p.choice) return;
    var idea = p.choice.indexOf('idea:') === 0 ? S.ideas.filter(function (i) { return 'idea:' + i.id === p.choice; })[0] : null;
    if (idea && !idea.started) idea.started = today();
    S.session = { h: p.h, label: idea ? idea.text : p.choice, idea: idea ? idea.id : null, tiny: tiny, start: Date.now(), breakAt: null, breakMs: 0, day: today() };
    save(); go('evening');
  },
  breakToggle: function () { var s = S.session; if (s.breakAt) { s.breakMs += Date.now() - s.breakAt; s.breakAt = null; } else s.breakAt = Date.now(); save(); render(); },
  cancelEvening: function () { S.session = null; save(); go('today'); },
  finishEvening: function () {
    var s = S.session, h = hab(s.h); if (s.breakAt) { s.breakMs += Date.now() - s.breakAt; s.breakAt = null; }
    var l = logResult(h, s.day, s.tiny && !S.set.easy ? 'tiny' : 'done', { option: s.label, minutes: Math.round(elapsedMin()), idea: s.idea });
    S.session = null; save(); chime(); go('logged', { log: l.id });
  },
  notTonight: function () {
    var h = hab(view.p.h), pl = planned(today(), h.id);
    openSheet('<span class="kicker">Not tonight</span><b style="font-size:22px">That\'s okay. What\'s the plan instead?</b><div class="col gap8">' +
      '<button class="btn" data-a="chosenFilm" data-h="' + h.id + '">We\'re choosing a film night</button>' +
      (pl ? '<button class="btn" data-a="moveTonight" data-h="' + h.id + '">Move it to another day this week</button>' : '') +
      (skipsLeft(h) ? '<button class="btn" data-a="skipTonight" data-h="' + h.id + '">Use a skip (' + skipsLeft(h) + ' left this month)</button>' : '') +
      '<button class="btn ghost" data-a="closeSheet">Just not tonight</button></div>');
  },
  chosenFilm: function (d) { logResult(hab(d.h), today(), 'no', { what: 'chosen' }); toast('Enjoy the film. A chosen evening isn\'t a slip.'); go('today'); },
  skipTonight: function (d) { logResult(hab(d.h), today(), 'skip', {}); toast('Skip used. The goal stays intact.'); go('today'); },
  moveTonight: function (d) {
    var t = today(), ws = weekStart(t);
    for (var i = weekday(t) + 1; i < 7; i++) { var k = addDays(ws, i); if (!planned(k, d.h)) { S.plans[k] = S.plans[k] || {}; S.plans[k][d.h] = S.plans[t][d.h]; delete S.plans[t][d.h]; save(); toast('Moved to ' + WD[i] + '.'); go('today'); return; } }
    toast('No free day left this week.'); closeSheet();
  },
  rate: function (d) { var l = S.logs.filter(function (x) { return x.id === d.log; })[0]; if (l) { l.rating = +d.v; save(); render(); } },
  ideaDone: function (d) { var i = S.ideas.filter(function (x) { return x.id === d.id; })[0]; if (i) { i.done = today(); save(); toast('Crossed off. Nice.'); render(); } },
  goodnight: function () { go(S.set.checkin && !S.checkins[today()] ? 'checkin' : 'idle'); },
  ci: function (d) { view.p.v = view.p.v || {}; view.p.v[d.k] = +d.v; render(); },
  ciSave: function () { var v = view.p.v; if (!(v && v.mood && v.energy && v.craving)) return; S.checkins[today()] = { mood: v.mood, energy: v.energy, craving: v.craving }; save(); toast('Goodnight.'); go('idle'); },
  ciSkip: function () { go('idle'); },
  mAns: function (d) {
    var a = view.p.ans = view.p.ans || {};
    if (d.g === 'hard') { a.hard = a.hard || []; var i = a.hard.indexOf(d.v); if (i >= 0) a.hard.splice(i, 1); else a.hard.push(d.v); }
    else a[d.g] = a[d.g] === d.v && d.g !== 'result' ? null : d.v;
    render();
  },
  mSave: function () {
    var a = view.p.ans || {}, h = pendingYesterday()[0], y = addDays(today(), -1); if (!h || !a.result) return;
    var r = a.result === 'tiny' && S.set.easy ? 'done' : a.result;
    var extra = {}; if (a.result === 'no') { if (a.what) extra.what = a.what; if (a.hard && a.hard.length) extra.hard = a.hard; }
    var pl = planned(y, h.id); if (typeof pl === 'string') extra.option = pl;
    logResult(h, y, r, extra);
    if (r !== 'no') chime();
    toast(r === 'no' ? 'Noted. Today is a new day.' : 'Logged for yesterday.');
    if (pendingYesterday().length) go('morning'); else go('today');
  },
  patYes: function (d) {
    if (d.wd != null) { active().forEach(function (h) { if (h.flow === 'evening') { h.lowDays = h.lowDays || []; if (h.lowDays.indexOf(+d.wd) < 0) h.lowDays.push(+d.wd); } }); toast(WD[+d.wd] + 's now start with low-energy ideas.'); }
    else { S.set.easy = true; toast('Easy mode on.'); }
    S.dismissed[d.id] = today(); save(); render();
  },
  patNo: function (d) { S.dismissed[d.id] = today(); save(); render(); },
  weekOff: function (d) { view.p.off = +d.v; render(); },
  plan: function (d) {
    var h = hab(d.h), k = d.k, cur = planned(k, h.id); S.plans[k] = S.plans[k] || {};
    var l = logFor(h.id, k); if (l && counts(l)) { toast('Already done that day.'); return; }
    if (h.options && h.options.length) {
      var i = typeof cur === 'string' ? h.options.indexOf(cur) : -1;
      if (i + 1 < h.options.length) S.plans[k][h.id] = h.options[i + 1]; else delete S.plans[k][h.id];
    } else if (cur) delete S.plans[k][h.id]; else S.plans[k][h.id] = true;
    save(); render();
  },
  stepUp: function (d) { var h = hab(d.h); h.freq.n = Math.min(7, h.freq.n + 1); S.dismissed['step-' + h.id + '-' + weekStart(today())] = 1; save(); toast(h.name + ': ' + h.freq.n + ' a week from now on.'); render(); },
  stepKeep: function (d) { S.dismissed['step-' + d.h + '-' + weekStart(today())] = 1; save(); render(); },
  srbai: function (d) { go('srbai', { h: d.h }); },
  sr: function (d) { view.p.items[+d.i] = +d.v; render(); },
  srSave: function () {
    var p = view.p, it = p.items; if (!it.every(function (x) { return x > 0; })) return;
    var score = round1((it[0] + it[1] + it[2] + it[3]) / 4), prev = strength(p.h);
    S.srbai.push({ day: today(), h: p.h, items: it.slice(), score: score });
    var h = hab(p.h); if (score >= 4 && prev != null && prev >= 4) { h.established = true; toast('Established. Its slot is free again.'); } else toast('Saved. Strength ' + score + ' of 5.');
    save(); var next = active().filter(checkinDue)[0]; if (next) go('srbai', { h: next.id }); else go('today');
  },
  monthly: function () { go('monthly', {}); },
  monthDone: function () { S.set.lastMonthly = monthOf(today()); save(); go('today'); },
  newChapter: function () { S.set.chapterNo = (S.set.chapterNo || 1) + 1; S.set.chapterStart = weekStart(today()); save(); toast('Chapter ' + S.set.chapterNo + ' starts now.'); render(); },
  tog: function (d) { S.set[d.k] = d.v === '1'; save(); render(); },
  chW: function (d) { S.set.chapterWeeks = clamp(S.set.chapterWeeks + +d.v, 2, 12); save(); render(); },
  backup: function () {
    var framed = false; try { framed = window.top !== window; } catch (e) { framed = true; }
    if (framed) { A.backupText(); return; }   // inside a preview frame, downloads are blocked
    var data = JSON.stringify(S, null, 1), name = 'habits-backup-' + today() + '.json';
    try {
      var blob = new Blob([data], { type: 'application/json' }), a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      S.set.lastBackup = today(); save(); toast('Backup saved to Downloads.'); render();
    } catch (e) { A.backupText(); }
  },
  backupText: function () {
    openSheet('<span class="kicker">Backup as text</span><b style="font-size:20px">Copy this and keep it somewhere safe</b><textarea class="input" id="bk" readonly>' + esc(JSON.stringify(S)) + '</textarea><div style="display:flex;gap:10px"><button class="btn moss" data-a="copyBackup">Copy</button><button class="btn ghost" data-a="closeSheet">Close</button></div>');
  },
  copyBackup: function () {
    var ta = document.getElementById('bk'); ta.removeAttribute('readonly'); ta.select();
    var ok = false; try { ok = document.execCommand('copy'); } catch (e) { }
    if (navigator.clipboard && !ok) navigator.clipboard.writeText(ta.value).then(function () { toast('Copied.'); }); else toast(ok ? 'Copied.' : 'Select the text and copy it.');
    S.set.lastBackup = today(); save();
  },
  restoreSheet: function () {
    openSheet('<span class="kicker">Restore</span><b style="font-size:20px">Replace everything with a backup</b><span class="small muted">Pick a backup file, or paste backup text below.</span><input type="file" accept=".json,application/json" id="rf" class="input" style="padding-top:8px"><textarea class="input" id="rt" placeholder="…or paste backup text"></textarea><div style="display:flex;gap:10px"><button class="btn clay" data-a="restoreGo">Restore</button><button class="btn ghost" data-a="closeSheet">Cancel</button></div>');
  },
  restoreGo: function () {
    var f = document.getElementById('rf').files[0], txt = document.getElementById('rt').value.trim();
    function apply(s) {
      try { var d = JSON.parse(s); if (!d || !d.habits || !d.logs) throw 0; localStorage.setItem(KEY + '.beforeRestore', JSON.stringify(S)); S = d; var def = defaults(); for (var k in def) if (!(k in S)) S[k] = def[k]; for (var x in def.set) if (!(x in S.set)) S.set[x] = def.set[x]; save(); toast('Restored.'); go('today'); }
      catch (e) { toast('That doesn\'t look like a backup.'); }
    }
    if (f) { var r = new FileReader(); r.onload = function () { apply(r.result); }; r.readAsText(f); } else if (txt) apply(txt); else toast('Pick a file or paste the text first.');
  },
  earlierSheet: function () {
    openSheet('<span class="kicker">Earlier data</span><b style="font-size:20px">Add data from before this app</b><span class="small muted">For example your own experiment. It is stored only on this tablet, like everything else, and is kept in backups. Your current habits are not touched.</span><input type="file" accept=".json,application/json" id="ef" class="input" style="padding-top:8px"><textarea class="input" id="et" placeholder="…or paste the data here"></textarea><div style="display:flex;gap:10px"><button class="btn moss" data-a="earlierGo">Add</button><button class="btn ghost" data-a="closeSheet">Cancel</button></div>');
  },
  earlierGo: function () {
    var f = document.getElementById('ef').files[0], txt = document.getElementById('et').value.trim();
    function apply(raw) {
      try {
        var d = JSON.parse(raw); if (!d || typeof d !== 'object' || d.habits) throw 0;   // a full backup belongs in Restore
        d.added = today(); S.earlier = d;
        if (d.note && !S.set.pastNote) S.set.pastNote = String(d.note);
        save(); toast('Earlier data added.'); closeSheet();
      } catch (e) { toast(raw.indexOf('"habits"') >= 0 ? 'That is a full backup. Use Restore instead.' : 'Could not read that data.'); }
    }
    if (f) { var r = new FileReader(); r.onload = function () { apply(r.result); }; r.readAsText(f); } else if (txt) apply(txt); else toast('Pick a file or paste the data first.');
  },
  resetAsk: function () { openSheet('<span class="kicker">Erase everything</span><b style="font-size:22px">This deletes all habits and history on this tablet.</b><span class="small muted">Save a backup first if you might want it back.</span><div style="display:flex;gap:10px"><button class="btn clay" data-a="resetGo">Erase</button><button class="btn ghost" data-a="closeSheet">Cancel</button></div>'); },
  resetGo: function () { localStorage.setItem(KEY + '.beforeReset', JSON.stringify(S)); S = defaults(); save(); go('today'); }
};

/* ---------------------------------------------------------------- events */
var lastTouch = Date.now();
document.addEventListener('click', function (e) {
  lastTouch = Date.now();
  var el = e.target.closest('[data-a]'); if (!el || el.disabled) return;
  if (el.classList.contains('overlay') && e.target !== el) return;   // clicks inside the sheet are not "close"
  var fn = A[el.dataset.a]; if (!fn) return;
  if (el.tagName === 'INPUT' && el.type === 'checkbox') { fn(el.dataset, el, e); return; }
  e.preventDefault(); fn(el.dataset, el, e);
});
document.addEventListener('input', function (e) {
  lastTouch = Date.now();
  var el = e.target;
  if (el.dataset.f && view.p.f) view.p.f[el.dataset.f] = el.value;
  if (el.dataset.set) { S.set[el.dataset.set] = el.value; save(); }
});
['touchstart', 'keydown'].forEach(function (ev) { document.addEventListener(ev, function () { lastTouch = Date.now(); }, { passive: true }); });
document.addEventListener('visibilitychange', function () { if (!document.hidden) { lastTouch = Date.now(); render(); } });

/* ---------------------------------------------------------------- tick */
var lastMin = '';
function tick() {
  var now = hm(), t = today();
  Array.prototype.forEach.call(document.querySelectorAll('[data-clock]'), function (c) { c.textContent = now; });
  var tm = document.querySelector('[data-timer]'); if (tm && S.session) tm.textContent = timerText();
  if (sheet) return;
  var typing = document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName);
  // morning catch-up, shown once per morning
  if (!typing && (view.name === 'idle' || view.name === 'today')) {
    var nowM = minutesNow();
    if (nowM >= 5 * 60 && nowM < 12 * 60 && pendingYesterday().length && !S.morningShown[t] && !isPaused()) { S.morningShown[t] = 1; save(); go('morning'); return; }
    // strong evening cue: opens Tonight once, at the cue time, while the habit is new
    active().forEach(function (h) {
      if (h.flow !== 'evening' || cueLevel(h) !== 2 || !eveningEligible(h, t) || logFor(h.id, t) || S.session || S.cueShown[t + h.id]) return;
      if (nowM >= toMin(h.cue) && nowM < toMin(h.cue) + 180) { S.cueShown[t + h.id] = 1; save(); go('tonight', { h: h.id }); }
    });
  }
  // idle screen after inactivity (not during the evening timer or forms)
  if (!typing && view.name !== 'idle' && view.name !== 'evening' && view.name !== 'edit' && Date.now() - lastTouch > S.set.idleSec * 1000) go('idle');
  if (view.name === 'idle' && lastMin !== now) render();
  lastMin = now;
}

/* ---------------------------------------------------------------- start */
/* The layout is drawn for about 1024 x 600. On a bigger screen (an 11" tablet) everything is scaled up evenly. */
function fitScreen() {
  var w = window.innerWidth, h = window.innerHeight, z = Math.min(w / 1024, h / 600);
  document.documentElement.style.zoom = z > 1.08 ? z.toFixed(3) : '';
}
fitScreen();
window.addEventListener('resize', function () { fitScreen(); });
S = load();
askPersist();
if (S.session) view = { name: 'evening', p: {} };
render();
setInterval(tick, 1000);
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(function () { });
window.__habit = { get state() { return S; }, go: go, today: today };
})();
