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
  tvoff: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M4 4l16 16"/>',
  screen: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8"/>',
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
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  dice: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><circle cx="8.5" cy="8.5" r="1.2" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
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
  phone: { name: 'Phone parked', icon: 'phone', color: 'blue', flow: 'check', freq: { type: 'daily', n: 7 }, options: [],
    plan: 'When I get home in the evening, the phone goes on the charger by the tablet.', tiny: 'Parked by bedtime', why: '', identity: 'is present at home', pair: '', cue: '21:00', prep: [] },
  custom: { name: '', icon: 'leaf', color: 'sand', flow: 'check', freq: { type: 'week', n: 3 }, options: [],
    plan: '', tiny: '', why: '', identity: '', pair: '', cue: '19:00', prep: [] }
};

/* ---------------------------------------------------------------- nightly questions */
// All answered with taps. Picked because each one is something you can change, or that shapes how a day feels.
var APP_VERSION = 'Alpha 0.2';
var QUESTIONS = [
  { k: 'mood', label: 'Mood', hint: 'low to good', type: 'scale', on: true, page: 1 },
  { k: 'energy', label: 'Energy', hint: 'drained to full', type: 'scale', on: true, page: 1 },
  { k: 'stress', label: 'Stress', hint: 'calm to stressed', type: 'scale', on: true, page: 1 },
  { k: 'sleep', label: 'Sleep last night', hint: 'poor to great', type: 'scale', on: true, page: 1 },
  { k: 'craving', label: 'Screen craving', hint: 'none to strong', type: 'scale', on: true, page: 1 },
  { k: 'mastery', label: 'Accomplishment', hint: 'nothing to a lot', type: 'scale', on: true, page: 2 },
  { k: 'pleasure', label: 'Enjoyment', hint: 'none to a lot', type: 'scale', on: true, page: 2 },
  { k: 'detach', label: 'Switched off from work', type: 'choice', opts: ['No', 'Partly', 'Yes'], on: true, page: 2 },
  { k: 'metime', label: 'Time for myself', type: 'choice', opts: ['No', 'A little', 'Yes'], on: true, page: 2 },
  { k: 'people', label: 'Real time with someone', type: 'choice', opts: ['No', 'A little', 'Yes'], on: true, page: 2 },
  { k: 'phone', label: 'Phone time today', type: 'choice', opts: ['Under 1 h', '1–2 h', '2–3 h', '3 h +'], on: true, page: 3 },
  { k: 'moved', label: 'Moved my body', type: 'choice', opts: ['No', 'A bit', 'Properly'], on: true, page: 3 },
  { k: 'outside', label: 'Time outside', type: 'choice', opts: ['No', 'A little', 'Plenty'], on: true, page: 3 },
  { k: 'alcohol', label: 'Alcohol', type: 'choice', opts: ['None', '1–2', '3 +'], on: false, page: 3 },
  { k: 'good', label: 'Something good today', type: 'chips', opts: ['Family', 'Partner', 'Friends', 'Work', 'Outdoors', 'Made something', 'Learned something', 'Rest', 'Food'], on: true, page: 3 },
  { k: 'hard', label: 'Anything hard?', hint: 'helps explain the tough days', type: 'chips', opts: ['Broken night', 'Sick', 'Conflict', 'Deadline'], on: true, page: 3 },
  // small things to do before bed, on the last step
  { k: 'todo', label: 'To-do pad', text: 'Tomorrow\'s to-dos on the pad', sub: 'Out of your head, onto paper', icon: 'pen', type: 'tick', on: true, page: 'bed' },
  { k: 'thanks', label: 'Appreciation', text: 'Told someone what I appreciated', sub: 'One thing, out loud', icon: 'heart', type: 'tick', on: true, page: 'bed' },
  { k: 'breathed', label: 'Breathing minute', text: 'A minute of slow breathing', sub: 'Two breaths in, one long out', icon: 'leaf', type: 'breathe', on: true, page: 'bed' },
  { k: 'who5', label: 'Two-week well-being check', type: 'who5', on: true, page: 'who5' }
];
// WHO-5 Well-Being Index. © World Health Organization, CC BY-NC-SA 3.0 IGO.
var WHO5 = ['I have felt cheerful and in good spirits', 'I have felt calm and relaxed', 'I have felt active and vigorous', 'I woke up feeling fresh and rested', 'My daily life has been filled with things that interest me'];
var WHO5_OPTS = ['At no time', 'Some of the time', 'Less than half', 'More than half', 'Most of the time', 'All of the time'];
function lastWho5() { return (S.who5 || []).slice(-1)[0]; }
function who5Due(k) {          // every second Sunday
  k = k || today(); var l = lastWho5();
  return weekday(k) === 6 && (!l || daysBetween(l.day, k) >= 13);
}
function qOn(q) { var o = S.set.questions; return o && (q.k in o) ? !!o[q.k] : q.on; }
function qPage(pg) { return allQ().filter(function (q) { return q.page === pg && qOn(q); }); }
function rvSteps() {
  var st = (S.set.checkin ? openDays() : []).map(function (k) { return 'past:' + k; }).concat(['habits']);
  if (rsStepDue()) st.splice(st.length - 1, 0, 'reset');
  [1, 2, 3, 4].forEach(function (n) { if (qPage(n).length) st.push(n); });
  if (qOn(QUESTIONS.filter(function (q) { return q.k === 'who5'; })[0]) && who5Due()) st.push('who5');
  if (weekday(today()) === 6) st.push('wk');
  st.push('tomorrow');
  return st;
}
function dayClosed(k) { var c = S.checkins[k || today()]; return !!(c && c.closed); }

/* Evening ideas for home, with a child asleep: quiet, effort first, reward after. e = energy, w = solo / together / either */
var IDEAS = [
  { t: 'Paint miniatures', e: 'low', w: 'solo', g: 'Make' }, { t: 'Draw or sketch', e: 'low', w: 'either', g: 'Make' },
  { t: 'Write a chapter', e: 'high', w: 'solo', g: 'Make' }, { t: 'Build Lego or a model kit', e: 'low', w: 'either', g: 'Make' },
  { t: 'A 1000-piece jigsaw', e: 'low', w: 'together', g: 'Make' }, { t: 'Bake for tomorrow', e: 'high', w: 'together', g: 'Make' },
  { t: 'Cook something new', e: 'high', w: 'together', g: 'Make' }, { t: 'Fix one thing on the house list', e: 'high', w: 'solo', g: 'Make' },
  { t: 'Make a photo album page', e: 'low', w: 'together', g: 'Make' }, { t: 'Knit, sew or whittle', e: 'low', w: 'solo', g: 'Make' },
  { t: 'Plant, repot or plan the garden', e: 'low', w: 'together', g: 'Make' }, { t: 'Learn a song on an instrument', e: 'high', w: 'solo', g: 'Learn' },
  { t: 'Read fiction', e: 'low', w: 'solo', g: 'Learn' }, { t: 'Read non-fiction, take notes', e: 'high', w: 'solo', g: 'Learn' },
  { t: 'Learn chess together', e: 'high', w: 'together', g: 'Learn' }, { t: 'Crossword or logic puzzles', e: 'low', w: 'either', g: 'Learn' },
  { t: 'Practise a language out loud', e: 'high', w: 'either', g: 'Learn' }, { t: 'Plan a weekend outing on paper', e: 'low', w: 'together', g: 'Learn' },
  { t: 'Yoga or a long stretch', e: 'low', w: 'either', g: 'Move' }, { t: 'Quiet strength session', e: 'high', w: 'solo', g: 'Move' },
  { t: 'Evening walk while the other stays in', e: 'high', w: 'solo', g: 'Move' }, { t: 'Sit outside, look at the stars', e: 'low', w: 'together', g: 'Calm' },
  { t: 'A long bath or sauna with a book', e: 'low', w: 'solo', g: 'Calm' }, { t: '10 minutes of breathing or meditation', e: 'low', w: 'either', g: 'Calm' },
  { t: 'Listen to a whole album, lights low', e: 'low', w: 'together', g: 'Calm' }, { t: 'Candles, tea and talk', e: 'low', w: 'together', g: 'Together' },
  { t: 'Board game for two', e: 'high', w: 'together', g: 'Together' }, { t: 'Card game', e: 'low', w: 'together', g: 'Together' },
  { t: 'Question cards: get to know each other again', e: 'low', w: 'together', g: 'Together' }, { t: 'Massage swap', e: 'low', w: 'together', g: 'Together' },
  { t: 'Late dinner for two, phones away', e: 'high', w: 'together', g: 'Together' }, { t: 'Friends over for a quiet game night', e: 'high', w: 'together', g: 'Together' },
  { t: 'Write a letter or card to someone', e: 'low', w: 'solo', g: 'Together' }, { t: 'Call a friend you miss', e: 'low', w: 'solo', g: 'Together' },
  { t: 'Reset one room with music on', e: 'high', w: 'either', g: 'Home' }, { t: 'Sort and frame a few photos', e: 'low', w: 'together', g: 'Home' }
];

/* ---------------------------------------------------------------- store */
function defaults() {
  return {
    v: 1, created: today(),
    habits: [], logs: [], plans: {}, checkins: {}, srbai: [], ideas: [], who5: [], reset: null, resetsPast: [],
    prepDone: {}, cueShown: {}, morningShown: {}, dismissed: {}, session: null,
    set: { questions: null, flexDays: [4, 5], away: null, easy: false, pausedUntil: null, nightFrom: '22:30', nightTo: '06:00', idleSec: 120, sound: true, checkin: true,
      chapterStart: weekStart(today()), chapterWeeks: 6, lastMonthly: monthOf(today()), lastBackup: null,
      pastNote: '' }
  };
}
/* Several people share one tablet. ROOT holds everyone; S is the person using it right now. */
var KEY2 = 'habitdevice.v2';
var PCOLORS = { clay: '#B5532E', moss: '#3F6B4E', blue: '#3E6A9E', sand: '#A9852F', plum: '#8A5A83' };
var ROOT, S = null;
function fillPerson(d) { var def = defaults(); for (var k in def) if (!(k in d)) d[k] = def[k]; for (var s in def.set) if (!(s in d.set)) d.set[s] = def.set[s]; return d; }
function newRoot() { return { v: 2, profiles: [], people: {}, current: null, device: { nightFrom: '22:30', nightTo: '06:00', idleSec: 120, lastBackup: null, autoOpen: false, notes: [] } }; }
function fixRoot(r) {
  var nr = newRoot(), k;
  for (k in nr) if (!(k in r)) r[k] = nr[k];
  for (k in nr.device) if (!(k in r.device)) r.device[k] = nr.device[k];
  r.profiles.forEach(function (p) { r.people[p.id] = fillPerson(r.people[p.id] || defaults()); });
  if (!r.people[r.current]) r.current = r.profiles.length ? r.profiles[0].id : null;
  return r;
}
function fromSingle(d) {            // an older one-person save becomes the first profile
  var r = newRoot(), id = uid(); d = fillPerson(d);
  r.profiles.push({ id: id, name: 'Me', color: 'clay' }); r.people[id] = d; r.current = id;
  r.device.nightFrom = d.set.nightFrom || r.device.nightFrom; r.device.nightTo = d.set.nightTo || r.device.nightTo;
  r.device.idleSec = d.set.idleSec || 120; r.device.lastBackup = d.set.lastBackup || null;
  return r;
}
var SNAP = KEY2 + '.beforeA02';     // the whole tablet as it was before Alpha 0.2, written once and never overwritten
function snapOnce(raw) { try { if (raw && !localStorage.getItem(SNAP)) localStorage.setItem(SNAP, raw); } catch (e) { } }
function loadRoot() {
  try { var raw = localStorage.getItem(KEY2); if (raw) { snapOnce(raw); return fixRoot(JSON.parse(raw)); } } catch (e) { console.warn('load failed', e); }
  try { var old = localStorage.getItem(KEY); if (old) return fromSingle(JSON.parse(old)); } catch (e) { }
  return newRoot();
}
function useProfile(id) { ROOT.current = id || null; S = id ? ROOT.people[id] : null; }
function prof(id) { id = id || ROOT.current; for (var i = 0; i < ROOT.profiles.length; i++) if (ROOT.profiles[i].id === id) return ROOT.profiles[i]; return null; }
function initial(name) { return String(name || '?').trim().charAt(0).toUpperCase() || '?'; }
function asPerson(pid, fn) { var keep = S; S = ROOT.people[pid]; try { return fn(); } finally { S = keep; } }
function partners(h) { return (h && h.members || []).filter(function (p) { return p !== ROOT.current && ROOT.people[p] && prof(p); }); }
function withNames(h) { return partners(h).map(function (p) { return prof(p).name; }).join(' & '); }
function mirror(h, fn) {            // run fn for the same shared habit in each partner's profile
  partners(h).forEach(function (pid) { asPerson(pid, function () { var hh = hab(h.id); if (hh) fn(hh); }); });
}
var lastSaveDay = null;
function save() {
  try {
    var json = JSON.stringify(ROOT);
    if (lastSaveDay !== today()) { var prev = localStorage.getItem(KEY2); if (prev) localStorage.setItem(KEY2 + '.yesterday', prev); lastSaveDay = today(); }
    localStorage.setItem(KEY2, json);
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
function active() { return S.habits.filter(function (h) { return !h.archived && !h.established && !h.resting; }); }
var MAIN_SLOTS = 3, EXTRA_SLOTS = 2;
function mains() { return active().filter(function (h) { return !h.extra; }); }   // the three you are building
function extras() { return active().filter(function (h) { return h.extra; }); }   // up to two light ones on top
function established() { return S.habits.filter(function (h) { return !h.archived && h.established && !h.resting; }); }
function hab(id) { for (var i = 0; i < S.habits.length; i++) if (S.habits[i].id === id) return S.habits[i]; return null; }
function isPaused(k) { return !!(S.set.pausedUntil && (k || today()) <= S.set.pausedUntil); }
// away: a trip. flex days: often not home (Fri, Sat by default). Neither ever counts as missed; fill them in later.
function isAway(k) { var a = S.set.away; k = k || today(); return !!(a && k >= a.from && k <= a.to); }
function isFlex(k) { k = k || today(); return isAway(k) || (S.set.flexDays || []).indexOf(weekday(k)) >= 0; }
function openDays() {          // earlier days not filled in yet: last 14 days, from the first day you closed
  var first = null, out = [], t = today();
  Object.keys(S.checkins).forEach(function (k) { if (S.checkins[k].closed && (!first || k < first)) first = k; });
  if (!first) return out;
  var from = addDays(t, -14); if (first > from) from = first; if (S.created && S.created > from) from = S.created;
  for (var k = from; k < t; k = addDays(k, 1)) if (!dayClosed(k) && !isPaused(k)) out.push(k);
  return out;
}
function dayName(k) { var d = daysBetween(k, today()); return d === 1 ? 'Yesterday' : WD[weekday(k)]; }
function listDays(ks) {
  var names = ks.length === 1 ? [dayName(ks[0])] : ks.map(function (k) { return WD[weekday(k)]; });
  if (ks.length > 3) return ks.length + ' days';
  return names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0];
}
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
  if (h.archived || h.established || h.extra) return false;
  var age = daysBetween(h.created, today()); if (age < 13) return false;
  var s = lastSrbai(h.id); return !s || daysBetween(s.day, today()) >= 14;
}
function cueLevel(h) {
  if (S.set.easy || isPaused() || isAway() || h.established || h.extra) return 0;
  var s = strength(h.id); if (s == null || s < 3) return 2; if (s < 4) return 1; return 0;
}
function eveningEligible(h, k) {
  if (h.flow !== 'evening' || h.archived || h.established || isPaused(k) || isAway(k)) return false;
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
  if (isPaused(y) || isFlex(y)) return out;            // flex and away days are filled in with Close the day instead
  mains().forEach(function (h) { if ((planned(y, h.id) || S.cueShown[y + h.id]) && !logFor(h.id, y)) out.push(h); });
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
function go(name, p) { if (name !== 'breathe') stopBreath(); var ch = !view || view.name !== name; view = { name: name, p: p || {} }; sheet = null; render(ch); }
function isNight() { return inRange(minutesNow(), ROOT.device.nightFrom, ROOT.device.nightTo); }
function setAmbient() {
  var amb = view.name === 'idle' || view.name === 'who';
  document.body.classList.toggle('amb', amb);
  document.body.classList.toggle('night', amb && view.name === 'idle' && isNight());
}
function render(anim) {
  if (!S && view.name !== 'who' && view.name !== 'idle') view = { name: 'who', p: {} };
  setAmbient();
  var f = SCREENS[view.name] || SCREENS.today;
  $app.innerHTML = f(view.p) + (sheet ? '<div class="overlay" data-a="closeSheet"><div class="sheet" data-stop="1">' + sheet.html + '</div></div>' : '');
  fixGaps($app);
  if (anim && $app.firstElementChild) $app.firstElementChild.classList.add('enter');
  $toast.classList.toggle('ondark', !!document.querySelector('#app .screen.dark'));
  if (view.name === 'breathe') runBreath();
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
function openSheet(html) { var fresh = !sheet; sheet = { html: html }; render(); if (fresh) { var sh = $app.querySelector('.overlay'); if (sh) sh.classList.add('in'); } }
function glow() { var a = document.getElementById('ambient'); if (!a) return; a.classList.remove('glow'); void a.offsetWidth; a.classList.add('glow'); setTimeout(function () { a.classList.remove('glow'); }, 3000); }
function closeSheet() { sheet = null; render(); }
var toastTimer;
function toast(msg) { $toast.textContent = msg; $toast.className = 'toast show' + (document.querySelector('#app .screen.dark') ? ' ondark' : ''); clearTimeout(toastTimer); toastTimer = setTimeout(function () { $toast.className = 'toast'; }, 2400); }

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
    '<button class="gear' + (on === 'settings' ? ' on' : '') + '" data-a="go" data-to="settings" aria-label="Settings">' + icon('gear', 20) + '</button>' +
    '<button class="pchip" data-a="go" data-to="who" aria-label="Switch person" style="background:' + PCOLORS[(prof() || {}).color || 'clay'] + '">' + esc(initial((prof() || {}).name)) + '</button></nav>';
}
function greeting() { var h = new Date().getHours(), g = h < 5 ? 'Good night' : h < 10 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; return ROOT.profiles.length > 1 && prof() ? g + ', ' + esc(prof().name) : g; }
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
  var t = today(), ws = weekStart(t), act = mains(), xt = extras(), nowM = minutesNow();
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
  var od = S.set.checkin ? openDays() : [], evening = nowM >= 18 * 60 || nowM < DAY_START_H * 60;
  if (isAway()) banners.unshift('<button class="banner moss" data-a="awayBack"><b>Away until ' + (S.set.away.to === t ? 'tonight' : WD[weekday(S.set.away.to)] + ' ' + shortDate(S.set.away.to)) + '.</b> Nothing counts as missed. Fill it in when you\'re back.<span class="go">I\'m back</span></button>');
  else if (S.set.checkin && !dayClosed(t) && evening)
    banners.unshift('<button class="banner moss" data-a="go" data-to="review"><b>' + (isFlex(t) ? 'Home tonight?' : 'Close the day.') + '</b> ' + (od.length ? listDays(od) + ' first, then today.' : isFlex(t) ? 'Close the day now, or fill it in on Sunday.' : 'About five minutes, all taps.') + '<span class="go">Start</span></button>');
  else if (od.length && !pend.length)
    banners.unshift('<button class="banner moss" data-a="catchUp"><b>' + (od.every(function (k) { return weekday(k) >= 4; }) && od.length <= 2 ? 'Your weekend.' : 'Fill in earlier days.') + '</b> ' + listDays(od) + ', a minute each.<span class="go">Fill in</span></button>');

  var cards = act.map(function (h) {
    var l = logFor(h.id, t), status = smallArea(h, ws), left = skipsLeft(h), right = '', tagHtml = '';
    if (h.flow === 'evening') {
      var elig = eveningEligible(h, t), lvl = cueLevel(h);
      if (S.session && S.session.h === h.id) { right = '<button class="btn clay" data-a="go" data-to="evening">Back to it</button>'; tagHtml = '<span class="tag">In progress</span>'; }
      else if (l && l.result === 'no') { right = '<button class="iconbtn" data-a="logSheet" data-h="' + h.id + '" aria-label="Change tonight">' + icon('chev', 20, '#6E675F', 2) + '</button>'; tagHtml = '<span class="muted small">' + (l.what === 'chosen' ? 'film night, chosen' : 'not tonight, and that\'s okay') + '</span>'; }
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
    if (partners(h).length) skipTxt += ' · with ' + esc(withNames(h));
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

  var slots = MAIN_SLOTS - act.length, slotHtml = '';
  if (slots > 0) {
    var newest = act.reduce(function (a, h) { return h.created > a ? h.created : a; }, '0000');
    var wait = act.length ? 14 - daysBetween(newest, t) : 0;
    slotHtml = wait > 0 ? '<div class="slot"><span class="hicon" style="background:#E9E3DA">' + icon('plus', 22, '#A39A8F', 2) + '</span><span class="col gap4"><b style="font-size:16px;color:var(--ink2)">Next main slot opens in ' + plural(wait, 'day', 'days') + '</b><span class="small">One new habit at a time works better.</span></span></div>'
      : '<button class="slot" data-a="newHabit"><span class="hicon" style="background:#E9E3DA">' + icon('plus', 22, '#6E675F', 2) + '</span><span class="col gap4"><b style="font-size:16px;color:var(--ink2)">Add a main habit</b><span class="small">' + slots + ' of ' + MAIN_SLOTS + ' main slots free. Fewer habits, better odds.</span></span></button>';
  }
  var xrows = xt.map(function (h) {
    var l = logFor(h.id, t), done = l && counts(l);
    return '<div class="xrow"><span class="hicon sm ' + h.color + '">' + icon(h.icon, 20, COLOR[h.color], 1.8) + '</span><div class="grow col gap4"><b>' + esc(h.name) + '</b><span class="tiny muted">' + smallArea(h, ws) + (partners(h).length ? ' · with ' + esc(withNames(h)) : '') + '</span></div>' +
      '<button class="checkbtn sm' + (done ? '' : ' off') + '" data-a="logSheet" data-h="' + h.id + '" aria-label="Log ' + esc(h.name) + '">' + icon('check', 20, done ? '#fff' : '#6E675F', 2.4) + '</button></div>';
  }).join('');
  var xHtml = '<div class="xtras"><div class="between"><span class="kicker">Extras · on top of your ' + MAIN_SLOTS + '</span><span class="tiny muted">' + xt.length + ' of ' + EXTRA_SLOTS + '</span></div>' + xrows +
    (xt.length < EXTRA_SLOTS ? '<button class="xadd" data-a="newHabit" data-extra="1">' + icon('plus', 18, '#6E675F', 2) + '<span>Add an extra</span><span class="tiny muted">For habits that already partly stick. Just a tick, no reminders.</span></button>' : '') + '</div>';
  slotHtml += xHtml;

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
      (focus.identity && n ? '<span class="tiny muted" style="line-height:1.45">' + plural(n, focus.flow === 'evening' ? 'evening' : 'time', focus.flow === 'evening' ? 'evenings' : 'times') + ' as someone who ' + esc(focus.identity) + '.</span>' : '') + '</div>';
  }
  var side = '<div class="card side" style="gap:14px"><span class="kicker">This week</span><div class="wgrid">' + grid + '</div>' + strengthHtml + '</div>';

  return '<div class="screen"><div class="head"><div><div class="sub">' + longDate(t) + (isFlex(t) && !isAway() ? ' · flex day' : '') + '</div><h1>' + greeting() + '</h1></div><div style="display:flex;align-items:center;gap:14px">' + (isAway() ? '' : '<button class="btn sm ghost" data-a="awaySheet">Away…</button>') + '<div class="clock" data-clock>' + hm() + '</div></div></div>' +
    (banners[0] || '') +
    '<div class="row grow"><div class="col grow scroll">' + rsCard() + cards + slotHtml + '</div>' + side + '</div>' + nav('today') + '</div>';
};

SCREENS.firstrun = function () {
  return '<div class="screen"><div class="col gap8"><span class="kicker">Welcome</span><h1 style="margin:0;font-size:36px;font-weight:600;letter-spacing:-.6px">' + (ROOT.profiles.length > 1 && prof() ? 'Hi ' + esc(prof().name) + '. ' : '') + 'Let\'s start with one habit.</h1>' +
    '<p class="muted" style="margin:0;font-size:18px;line-height:1.5;max-width:760px">One at a time works better than many at once. A second slot opens in two weeks, once this one has found its place.</p></div>' +
    '<div class="row" style="gap:16px">' +
    [['notv', 'No-TV evenings', 'A couple of evenings a week for things you make or play.', 'tv', 'clay'], ['training', 'Training', 'Gym, runs or anything else, planned on set days.', 'train', 'moss'], ['custom', 'Something else', 'Read, walk, write, or your own idea.', 'plus', 'sand']].map(function (o) {
      return '<button class="card grow" data-a="newHabit" data-preset="' + o[0] + '" style="border:none;text-align:left;align-items:flex-start;padding:22px;gap:12px;color:var(--ink)"><span class="hicon ' + o[4] + '">' + icon(o[3], 26, COLOR[o[4]] || '#6E675F', 1.7) + '</span><b style="font-size:20px">' + o[1] + '</b><span class="small muted">' + o[2] + '</span></button>';
    }).join('') + '</div>' +
    '<div class="between mt-auto"><span class="small muted">Everything stays on this tablet. Nothing is sent anywhere.</span><div style="display:flex;gap:8px">' + (ROOT.profiles.length > 1 ? '<button class="btn ghost sm" data-a="go" data-to="who">Switch person</button>' : '') + '<button class="btn ghost sm" data-a="go" data-to="settings">' + (ROOT.profiles.length > 1 ? 'Settings' : 'Restore a backup') + '</button></div></div></div>';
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
      '<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">' + sortedActs(list).slice(0, 6).map(function (a) { return '<button class="opt' + (p.choice === a ? ' on' : '') + '" data-a="pick" data-v="' + esc(a) + '">' + esc(a) + '</button>'; }).join('') + '</div></div>';
  }
  var highCol = col(h.acts.high, 'High energy', 'bolt', '#E0956D'), lowCol = col(h.acts.low, 'Low energy', 'moon', '#9DB8A4');
  var label = p.choice ? (p.choice.indexOf('idea:') === 0 ? (S.ideas.filter(function (i) { return 'idea:' + i.id === p.choice; })[0] || {}).text : p.choice) : '';
  var cue = h.plan ? h.plan.split(',')[0] : 'Tonight';
  return '<div class="screen dark"><div class="head"><div class="col gap6"><span class="kicker clay">' + esc(cue) + ' · ' + esc(h.name) + '</span><h1>Tonight is ' + (h.flow === 'evening' ? 'a ' + esc(lcFirst(singular(h.name))) : 'for ' + esc(lcFirst(h.name))) + '. What\'s the plan?</h1>' +
    '<span class="muted" style="font-size:16px">Pick one thing.' + (h.pair ? ' Tonight\'s treat: ' + esc(h.pair.charAt(0).toLowerCase() + h.pair.slice(1)) + '.' : '') + '</span></div><div class="clock" data-clock>' + hm() + '</div></div>' +
    '<div class="col gap8"><div class="between"><span class="kicker">From your idea list</span><div style="display:flex;gap:8px"><button class="btn sm" data-a="pickForMe">' + icon('dice', 18) + (p.picked ? 'Pick again' : 'Pick for me') + '</button><button class="btn sm ghost" data-a="moreIdeas">More ideas</button></div></div><div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px">' + ideaHtml + '</div></div>' +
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

function rvV(p, day) {          // answers being edited, one object per day
  p.vals = p.vals || {};
  if (!p.vals[day]) p.vals[day] = JSON.parse(JSON.stringify(S.checkins[day] || {}));
  return p.vals[day];
}
function rvDay(p) { var c = p.steps[(p.step || 1) - 1]; return typeof c === 'string' && c.indexOf('past:') === 0 ? c.slice(5) : today(); }
function rvHabitRows(t, compact) {
  var hs = isPaused(t) ? [] : active().filter(function (h) { return !h.created || h.created <= t; });
  return hs.length ? hs.map(function (h) {
    var l = logFor(h.id, t), right, dd = ' data-day="' + t + '"';
    if (l && counts(l)) right = '<span class="rv-ok">' + icon('check', 18, '#E0956D', 2.4) + (l.result === 'tiny' ? 'Tiny version' : l.result === 'skip' ? 'Skip used' : (l.option || 'Done')) + '</span><button class="btn sm ghost" data-a="rvLog" data-h="' + h.id + '" data-r="clear"' + dd + '>Change</button>';
    else if (l && l.result === 'no') right = '<span class="muted">Not ' + (t === today() ? 'today' : 'that day') + '</span><button class="btn sm ghost" data-a="rvLog" data-h="' + h.id + '" data-r="clear"' + dd + '>Change</button>';
    else {
      var opts = (h.options || []).length ? h.options.map(function (o) { return '<button class="btn sm" data-a="rvLog" data-h="' + h.id + '" data-r="done" data-o="' + esc(o) + '"' + dd + '>' + esc(o) + '</button>'; }).join('') : '<button class="btn sm" data-a="rvLog" data-h="' + h.id + '" data-r="done"' + dd + '>Done</button>';
      right = opts + '<button class="btn sm" data-a="rvLog" data-h="' + h.id + '" data-r="tiny"' + dd + '>Tiny</button><button class="btn sm ghost" data-a="rvLog" data-h="' + h.id + '" data-r="no"' + dd + '>Not ' + (t === today() ? 'today' : 'that day') + '</button>';
    }
    return '<div class="card rv-row' + (compact ? ' compact' : '') + '">' + hicon(h, compact ? 36 : 44) + '<div class="grow col gap4"><b>' + esc(h.name) + (h.extra ? ' <span class="tiny muted">extra</span>' : '') + '</b>' + (compact ? '' : '<span class="tiny muted">' + smallArea(h, weekStart(t)) + '</span>') + '</div><div class="rv-btns">' + right + '</div></div>';
  }).join('') : '<div class="card"><span class="muted">' + (isPaused(t) ? 'You were on a pause. Nothing to tick.' : 'No habits yet. Straight on to how the day felt.') + '</span></div>';
}
function rvQuestion(q, v) {
  var ctl = '';
  if (q.type === 'scale') { ctl = '<div class="scale grow">'; for (var i = 1; i <= 5; i++) ctl += '<button' + (v[q.k] === i ? ' class="on"' : '') + ' data-a="rvVal" data-k="' + q.k + '" data-v="' + i + '" aria-label="' + q.label + ' ' + i + ' of 5">' + i + '</button>'; ctl += '</div>'; }
  else if (q.type === 'choice') ctl = '<div class="rv-choice grow">' + q.opts.map(function (o, i) { return '<button class="chip' + (v[q.k] === i ? ' on' : '') + '" data-a="rvVal" data-k="' + q.k + '" data-v="' + i + '">' + o + '</button>'; }).join('') + '</div>';
  else ctl = '<div class="rv-choice grow wrap">' + q.opts.map(function (o) { return '<button class="chip' + ((v[q.k] || []).indexOf(o) >= 0 ? ' on' : '') + '" data-a="rvChip" data-k="' + q.k + '" data-v="' + esc(o) + '">' + o + '</button>'; }).join('') + '</div>';
  return '<div class="card rv-q"><div class="col gap4 rv-label"><span>' + q.label + '</span>' + (q.hint ? '<span class="tiny muted">' + q.hint + '</span>' : '') + '</div>' + ctl + '</div>';
}
SCREENS.review = function (p) {
  var steps = p.steps || (p.steps = rvSteps()), n = steps.length, step = clamp(p.step || 1, 1, n), cur = steps[step - 1];
  var t = today(), past = typeof cur === 'string' && cur.indexOf('past:') === 0, day = past ? cur.slice(5) : t, v = rvV(p, day);
  var titles = { wk: 'Your week', reset: 'Tonight was…', 4: 'Your own questions', habits: 'What happened today?', past: past ? (dayName(day) === 'Yesterday' ? 'Yesterday, ' + shortDate(day) : longDate(day)) : '', 1: 'How did today feel?', 2: 'What did today give you?', 3: 'What did today hold?', who5: 'Every two weeks: how have you been?', tomorrow: 'Tomorrow' };
  var dots = ''; for (var i = 1; i <= n; i++) dots += '<span class="rdot' + (i === step ? ' on' : i < step ? ' done' : '') + '"></span>';
  var body = '';
  if (past) {
    var quick = QUESTIONS.filter(function (q) { return (q.k === 'mood' || q.k === 'energy' || q.k === 'sleep') && qOn(q); });
    body = '<span class="muted" style="font-size:16px">' + (isAway(day) ? 'You were away. ' : '') + 'Tick what happened and how it felt. Skip anything you don\'t remember.</span>' +
      rvHabitRows(day, true) + (S.reset && rsLive2(S.reset, day) && rsScope(S.reset, day) && S.reset.level !== 'cheer' ? rsPastRow(day) : '') + quick.map(function (q) { return rvQuestion(q, v); }).join('');
  } else if (cur === 'habits') {
    body = rvHabitRows(t);
  } else if (cur === 'reset') {
    body = rsStepBody(p, t);
  } else if (cur === 'wk') {
    body = rsWeekRecap(t);
  } else if (cur === 'who5') {
    var w = p.w5 || (p.w5 = []);
    body = '<span class="muted" style="font-size:16px">Over the last two weeks, how much of the time…</span><div class="card w5grid"><span></span>' +
      WHO5_OPTS.map(function (o) { return '<span class="w5h">' + o + '</span>'; }).join('') +
      WHO5.map(function (q, qi) {
        return '<span class="w5q">' + q + '</span>' + WHO5_OPTS.map(function (o, oi) { return '<button class="w5b' + (w[qi] === oi ? ' on' : '') + '" data-a="w5Val" data-q="' + qi + '" data-v="' + oi + '" aria-label="' + q + ': ' + o + '"></button>'; }).join('');
      }).join('') + '</div><span class="tiny muted">WHO-5 Well-Being Index, World Health Organization (CC BY-NC-SA 3.0 IGO). Five taps every second Sunday.</span>';
  } else if (cur === 'tomorrow') {
    var tm = addDays(t, 1), hs2 = isPaused(tm) ? [] : active(), bed = qPage('bed');
    var closedN = Object.keys(S.checkins).filter(function (k) { return S.checkins[k].closed; }).length, lb = ROOT.device.lastBackup;
    body = rsTomorrowHtml(t) + '<span class="muted" style="font-size:16px">' + longDate(tm) + '. Tap what you want to do. It shows up on Today tomorrow.</span>' +
      (hs2.length ? '<div class="rv-tomorrow">' + hs2.map(function (h) {
        var pl = planned(tm, h.id), lbl = pl ? (typeof pl === 'string' ? pl : (h.flow === 'evening' ? 'Evening planned' : 'Planned')) : 'Plan it';
        return '<button class="card rv-plan' + (pl ? ' on' : '') + '" data-a="rvPlan" data-h="' + h.id + '">' + hicon(h, 40) + '<span class="col gap4" style="align-items:flex-start"><b>' + esc(h.name) + '</b><span class="tiny">' + esc(lbl) + '</span></span></button>';
      }).join('') + '</div>' : '<div class="card"><span class="muted">Nothing to plan. Rest well.</span></div>') +
      (bed.length ? '<span class="kicker" style="margin-top:8px">Before bed</span><div class="rv-tomorrow">' + bed.map(function (q) {
        var on = !!v[q.k];
        return '<button class="card rv-plan' + (on ? ' on' : '') + '" data-a="' + (q.type === 'breathe' && !on ? 'breathe' : 'rvTick') + '" data-k="' + q.k + '"><span class="rv-bi">' + icon(on ? 'check' : q.icon, 22, on ? '#E0956D' : '#CFC6BA', 2) + '</span><span class="col gap4" style="align-items:flex-start"><b>' + q.text + '</b><span class="tiny">' + (on ? 'Done' : q.sub) + '</span></span></button>';
      }).join('') + '</div>' : '') +
      (closedN >= 3 && (!lb || daysBetween(lb, t) >= 14) ? '<div class="card dkcard" style="flex-direction:row;align-items:center;gap:14px;margin-top:8px"><span class="small grow" style="color:var(--night-ink)">' + (lb ? daysBetween(lb, t) + ' days since your last backup.' : 'No backup yet.') + ' Everything lives only on this tablet.</span><button class="btn sm" data-a="backup">Save a backup</button></div>' : '');
  } else {
    body = qPage(cur).map(function (q) { return rvQuestion(q, v); }).join('');
  }
  var last = step === n;
  var next = !last ? '<button class="btn lg accent" data-a="rvStep" data-v="1">Next</button>' : '<button class="btn lg accent" data-a="rvDone">' + (p.only === true ? 'Save' : p.only ? 'Done' : 'Goodnight') + '</button>';
  return '<div class="screen dark review"><div class="head"><div class="col gap6"><span class="kicker">' + (p.only === true ? 'Well-being check' : (past ? 'Filling in' : 'Close the day') + ' · ' + step + ' of ' + n) + '</span><h1>' + titles[past ? 'past' : cur] + '</h1></div><div style="display:flex;align-items:center;gap:18px">' + (n > 1 ? '<div class="rdots">' + dots + '</div>' : '') + '<div class="clock" data-clock>' + hm() + '</div></div></div>' +
    '<div class="col grow scroll rv-body">' + body + '</div>' +
    '<div style="display:flex;gap:12px;align-items:center">' + next + (step > 1 ? '<button class="btn lg ghost" data-a="rvStep" data-v="-1">Back</button>' : '') +
    '<span class="muted" style="margin-left:auto;font-size:14px">Everything is optional. Skip what doesn\'t fit.</span><button class="btn ghost" data-a="rvLater" style="border:none">' + (p.only ? 'Cancel' : 'Later') + '</button></div></div>';
};
/* one minute of slow breathing: two breaths in through the nose, one long breath out */
var breathT = null;
function stopBreath() { if (breathT) { clearTimeout(breathT); breathT = null; } }
SCREENS.breathe = function (p) {
  return '<div class="screen dark breathe" data-a="breathEnd"><div class="head"><span class="kicker">One minute</span><div class="clock" data-clock>' + hm() + '</div></div>' +
    '<div class="grow center col" style="gap:34px"><div class="borb"><i></i></div><div class="bcue" data-bcue>Get comfortable</div></div>' +
    '<div class="center col" style="gap:10px"><div class="bdots" data-bdots></div><span class="muted" style="font-size:14px">Tap anywhere to stop</span></div></div>';
};
function runBreath() {
  stopBreath();
  var orb = document.querySelector('.borb i'), cue = document.querySelector('[data-bcue]'), dots = document.querySelector('[data-bdots]');
  if (!orb) return;
  var CYCLES = 6, c = 0, phases = [['Breathe in', 2200, 0.85], ['A little more', 1000, 1], ['Long breath out', 6300, 0.42]], ph = 0;
  function drawDots() { var h = ''; for (var i = 0; i < CYCLES; i++) h += '<span class="' + (i < c ? 'on' : '') + '"></span>'; dots.innerHTML = h; }
  function step() {
    if (view.name !== 'breathe') { stopBreath(); return; }
    if (c >= CYCLES) { cue.textContent = 'Well done'; orb.style.transition = 'transform 1.5s ease'; orb.style.transform = 'scale(.6)'; breathT = setTimeout(function () { A.breathEnd({ done: 1 }); }, 1600); return; }
    var x = phases[ph];
    cue.textContent = x[0]; orb.style.transition = 'transform ' + x[1] + 'ms ' + (ph === 2 ? 'ease-in-out' : 'ease-out'); orb.style.transform = 'scale(' + x[2] + ')';
    breathT = setTimeout(function () { ph++; if (ph > 2) { ph = 0; c++; drawDots(); } step(); }, x[1]);
  }
  drawDots(); orb.style.transform = 'scale(.42)';
  breathT = setTimeout(step, 1200);
}
SCREENS.checkin = SCREENS.review;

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
    '<div class="row grow"><div class="card grow scroll" style="gap:14px">' + (act.length || S.reset ? head + rows + rsWeekRow(ws, cols) : '<span class="muted">No habits yet.</span>') +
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
    for (var i = 0; i < 7; i++) { var c = S.checkins[addDays(ws, i)]; if (c) ['mood', 'energy', 'craving'].forEach(function (k) { if (c[k] != null) acc[k].push(c[k]); }); }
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
  if (S.reset) weeksCard = rsProgressCard();
  // what filled the evenings
  var byChoice = {}, mins = 0;
  eveningLogs(addDays(ws0, -7 * 5)).forEach(function (l) { var c = l.option || 'Other'; byChoice[c] = byChoice[c] || { n: 0, m: 0 }; byChoice[c].n++; byChoice[c].m += l.minutes || 0; mins += l.minutes || 0; });
  if (S.reset) Object.keys(S.reset.nights).forEach(function (k) { (S.reset.nights[k].did || []).forEach(function (c) { byChoice[c] = byChoice[c] || { n: 0, m: 0 }; byChoice[c].n++; }); });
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

function patterns() {         // compares your own days; needs at least five days on each side
  var keys = Object.keys(S.checkins).filter(function (k) { return S.checkins[k].mood; }).sort().slice(-90);
  if (keys.length < 14) return { wait: 14 - keys.length };
  var ev = mains().filter(function (h) { return h.flow === 'evening'; })[0];
  var F = [
    { txt: 'you slept well', yes: function (c) { return c.sleep >= 4; }, no: function (c) { return c.sleep != null && c.sleep <= 3; } },
    { txt: 'you moved your body', yes: function (c) { return c.moved >= 1; }, no: function (c) { return c.moved === 0; } },
    { txt: 'you got outside', yes: function (c) { return c.outside >= 1; }, no: function (c) { return c.outside === 0; } },
    { txt: 'you had real time with someone', yes: function (c) { return c.people === 2; }, no: function (c) { return c.people === 0; } },
    { txt: 'your phone time stayed under 2 hours', yes: function (c) { return c.phone != null && c.phone <= 1; }, no: function (c) { return c.phone >= 2; } },
    { txt: 'you switched off from work', yes: function (c) { return c.detach === 2; }, no: function (c) { return c.detach === 0; } },
    { txt: 'you had time for yourself', yes: function (c) { return c.metime >= 1; }, no: function (c) { return c.metime === 0; } },
    { txt: 'without a broken night', yes: function (c) { return !!c.hard && c.hard.indexOf('Broken night') < 0 || (!c.hard && c.sleep != null); }, no: function (c) { return !!c.hard && c.hard.indexOf('Broken night') >= 0; } },
    { txt: 'the day before was alcohol-free', yes: function (c, k) { var p = S.checkins[addDays(k, -1)]; return p && p.alcohol === 0; }, no: function (c, k) { var p = S.checkins[addDays(k, -1)]; return p && p.alcohol >= 1; } }
  ];
  // bedtime: when you closed the day before, split at your own usual time
  var times = keys.map(function (k) { var pc = S.checkins[addDays(k, -1)]; return pc && pc.closedAt; }).filter(function (x) { return x != null; }).sort(function (a, b) { return a - b; });
  if (times.length >= 10) {
    var mid = Math.round(times[Math.floor(times.length / 2)] / 15) * 15, lbl = pad(Math.floor(mid / 60) % 24) + ':' + pad(mid % 60);
    F.push({ txt: 'after closing the day by ' + lbl, yes: function (c, k) { var pc = S.checkins[addDays(k, -1)]; return pc && pc.closedAt != null && pc.closedAt <= mid; }, no: function (c, k) { var pc = S.checkins[addDays(k, -1)]; return pc && pc.closedAt > mid; } });
  }
  if (ev) F.push({ txt: 'you had a ' + lcFirst(singular(ev.name)), yes: function (c, k) { var l = logFor(ev.id, k); return !!(l && (l.result === 'done' || l.result === 'tiny')); }, no: function (c, k) { var l = logFor(ev.id, k); return !l || l.result === 'no'; } });
  var out = [];
  F.forEach(function (f) {
    [['mood', 1, 'Mood', 'higher'], ['craving', -1, 'Screen craving', 'lower']].forEach(function (o) {
      var a = [], b = [];
      keys.forEach(function (k) { var c = S.checkins[k]; if (c[o[0]] == null) return; if (f.yes(c, k)) a.push(c[o[0]]); else if (f.no(c, k)) b.push(c[o[0]]); });
      if (a.length < 5 || b.length < 5) return;
      var d = (a.reduce(function (x, y) { return x + y; }, 0) / a.length - b.reduce(function (x, y) { return x + y; }, 0) / b.length) * o[1];
      if (d >= 0.4) out.push({ d: d, text: o[2] + ' ' + round1(d) + ' ' + o[3] + (/^(after|without)/.test(f.txt) ? ' ' : ' on days ') + f.txt, n: a.length + ' vs ' + b.length + ' days' });
    });
  });
  out.sort(function (x, y) { return y.d - x.d; });
  return { list: out.slice(0, 3), days: keys.length };
}
function who5Card() {
  var list = (S.who5 || []).slice(-6), l = list[list.length - 1], prev = list[list.length - 2], note = '';
  if (l && l.score <= 28) note = 'This is low. Please talk to your doctor or someone you trust soon. You don\'t have to carry it alone.';
  else if (l && l.score <= 50) note = 'Lower than most people. If it stays here, it\'s worth talking to your doctor or someone you trust.';
  var trend = list.length > 1 ? '<div class="w5bars">' + list.map(function (x) { return '<span title="' + x.score + '" style="height:' + Math.max(4, x.score * 0.36) + 'px"></span>'; }).join('') + '</div>' : '';
  return '<div class="card" style="gap:8px"><div class="between"><span class="kicker">Well-being, every two weeks</span><button class="btn sm ghost" data-a="who5Now">' + (l ? 'Check now' : 'Try it') + '</button></div>' +
    (l ? '<div style="display:flex;align-items:flex-end;gap:14px"><span style="font-size:34px;font-weight:300;line-height:1">' + l.score + '<span class="tiny muted"> / 100</span></span>' + trend + '</div><span class="tiny muted">' + shortDate(l.day) + (prev ? ' · ' + (l.score >= prev.score ? 'up ' : 'down ') + Math.abs(l.score - prev.score) + ' since last time' : '') + '. Around 70 is typical.</span>' + (note ? '<span class="small" style="color:var(--clay-ink)">' + note + '</span>' : '')
      : '<span class="small muted">Five taps every second Sunday, as part of closing the day. A slow slide shows up here early.</span>') + '</div>';
}
SCREENS.feelings = function () {
  var pt = patterns();
  var ptHtml = '<div class="card moss" style="gap:8px"><span class="kicker moss">What goes with your better days</span>' +
    (pt.wait ? '<span class="small">' + plural(pt.wait, 'more evening', 'more evenings') + ' of closing the day, then patterns start to show here.</span>'
      : pt.list.length ? pt.list.map(function (r) { return '<div class="col gap4"><span class="small" style="font-weight:600;color:var(--ink)">' + esc(r.text) + '</span><span class="tiny">' + r.n + '</span></div>'; }).join('') + '<span class="tiny">Patterns in your own days, not proof of cause.</span>'
      : '<span class="small">No clear patterns yet in ' + pt.days + ' days. That can change.</span>') + '</div>';
  var data = weeklyAverages(6), any = data.some(function (d) { return d.mood != null; }), ch = chapterInfo(), t = today(), ws = weekStart(t);
  var thisWeek = S.logs.filter(function (l) { return l.day >= ws && l.result === 'no' && l.what; });
  var chosen = thisWeek.filter(function (l) { return l.what === 'chosen'; }).length, drifted = thisWeek.filter(function (l) { return l.what === 'drifted'; }).length;
  var since = addDays(t, -30), reasons = {};
  S.logs.forEach(function (l) { if (l.day >= since && l.hard) l.hard.forEach(function (r) { reasons[r] = (reasons[r] || 0) + 1; }); });
  var rk = Object.keys(reasons).sort(function (a, b) { return reasons[b] - reasons[a]; }).slice(0, 3);
  var low = null; data.forEach(function (d) { if (d.craving != null && (!low || d.craving < low.craving)) low = d; });
  return '<div class="screen"><div class="head"><div><div class="sub">Chapter ' + ch.no + ' · week ' + ch.week + ' of ' + ch.of + '</div><h1>How you\'ve felt</h1></div><button class="btn sm" data-a="go" data-to="progress">Back to progress</button></div>' +
    '<div class="row grow"><div class="card grow" style="gap:8px"><div class="between"><span class="kicker">Weekly average, 1 to 5</span><div class="wrap tiny" style="gap:14px;color:var(--ink2)"><span style="display:flex;align-items:center;gap:6px"><span class="dot" style="background:#2E8B6B"></span>Mood</span><span style="display:flex;align-items:center;gap:6px"><span class="dot" style="background:#2B6CB8"></span>Energy</span><span style="display:flex;align-items:center;gap:6px"><span class="dot" style="background:#D06A1F"></span>Screen craving</span></div></div>' +
    (any ? lineChart(data) : '<div class="grow center muted" style="text-align:center">Close the day in the evenings and lines appear here.<br>A few taps a night is enough.</div>') + '</div>' +
    '<div class="col side scroll">' + ptHtml + who5Card() + '<div class="card" style="gap:8px"><span class="kicker">Screen time this week</span><div class="between"><span>Chosen, film night</span><b>' + chosen + '</b></div><div class="between"><span>Drifted into it</span><b>' + drifted + '</b></div></div>' +
    '<div class="card" style="gap:8px"><span class="kicker">When old habits came back</span>' + (rk.length ? rk.map(function (r) { return '<div class="between"><span>' + esc(r) + '</span><b>' + reasons[r] + '</b></div>'; }).join('') : '<span class="small muted">Nothing in the last month.</span>') + '</div>' +
    '<div class="card moss grow" style="gap:6px"><span class="kicker moss">Your own pattern</span><span class="small">' + esc(S.set.pastNote || (low && any && data.filter(function (d) { return d.craving != null; }).length >= 3 ? '' : 'Patterns from your check-ins show up here after a few weeks.')) + (low && any && data.filter(function (d) { return d.craving != null; }).length >= 3 ? ' This chapter, craving has been lowest in the week of ' + shortDate(low.ws) + '.' : '') + '</span></div></div></div></div>';
};

function monthGoal(h, m) {
  var first = m + '-01', next = addDays(first, 32).slice(0, 8) + '01', last = addDays(next, -1);
  var from = h.created > first ? h.created : first, days = Math.max(0, daysBetween(from, last) + 1);
  for (var k = from; k <= last; k = addDays(k, 1)) if (isPaused(k) || isAway(k)) days--;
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
  var backupDays = ROOT.device.lastBackup ? daysBetween(ROOT.device.lastBackup, today()) : null;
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
  var act = mains(), xt = extras();
  return '<div class="screen"><div class="head"><div><div class="sub">' + act.length + ' of ' + MAIN_SLOTS + ' main · ' + xt.length + ' of ' + EXTRA_SLOTS + ' extras</div><h1>Your habits</h1></div><div style="display:flex;gap:8px">' +
    '<button class="btn" data-a="rsNewGo">' + (S.reset ? 'Your Reset' : 'Start a Reset') + '</button>' +
    (xt.length < EXTRA_SLOTS ? '<button class="btn" data-a="newHabit" data-extra="1">' + icon('plus', 20, '#3B3631', 2) + 'New extra</button>' : '') +
    (act.length < MAIN_SLOTS ? '<button class="btn clay" data-a="newHabit">' + icon('plus', 20, '#fff', 2) + 'New habit</button>' : '') + '</div></div>' +
    '<div class="col grow scroll">' + list(act, 'Main habits · the ones you are building') + list(xt, 'Extras · on top of your ' + MAIN_SLOTS) + list(S.habits.filter(function (h) { return h.resting && !h.archived; }), 'Resting while your Reset runs') + list(established(), 'Established') + list(S.habits.filter(function (h) { return h.archived; }), 'Archived') +
    (S.habits.length ? '' : '<span class="muted">No habits yet.</span>') + '</div>' + nav('habits') + '</div>';
};

SCREENS.edit = function (p) {
  var f = p.f;
  function txt(key, ph) { return '<input class="input" data-f="' + key + '" value="' + esc(f[key] || '') + '" placeholder="' + esc(ph) + '">'; }
  var presetBtns = [['read', 'Read'], ['walk', 'Walk'], ['write', 'Write'], ['training', 'Training'], ['notv', 'No-TV evenings'], ['phone', 'Phone parked'], ['custom', 'Your own']].map(function (x) {
    return '<button class="chip' + (p.preset === x[0] ? ' on moss' : '') + '" data-a="preset" data-v="' + x[0] + '">' + x[1] + '</button>';
  }).join('');
  var icons = ['tv', 'train', 'book', 'walk', 'pen', 'leaf', 'heart', 'sun', 'phone', 'moon'].map(function (n) { return '<button class="iconbtn" data-a="fIcon" data-v="' + n + '" style="width:44px;height:44px;' + (f.icon === n ? 'border-color:var(--ink);border-width:2px' : '') + '" aria-label="Icon ' + n + '">' + icon(n, 22, '#3B3631') + '</button>'; }).join('');
  var colors = ['clay', 'moss', 'blue', 'sand'].map(function (c) { return '<button data-a="fColor" data-v="' + c + '" aria-label="Colour ' + c + '" style="width:36px;height:36px;border-radius:50%;border:3px solid ' + (f.color === c ? 'var(--ink)' : 'transparent') + ';background:' + COLOR[c] + '"></button>'; }).join('');
  var freq = '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><div class="seg"><button data-a="fFreq" data-v="daily"' + (f.freq.type === 'daily' ? ' class="on"' : '') + '>Daily</button><button data-a="fFreq" data-v="week"' + (f.freq.type === 'week' ? ' class="on"' : '') + '>Per week</button></div>' +
    (f.freq.type === 'week' ? '<div class="stepper"><button data-a="fN" data-v="-1" aria-label="Fewer">−</button><b>' + f.freq.n + '</b><button data-a="fN" data-v="1" aria-label="More">+</button></div>' : '') + '</div>';
  var flow = '<div class="seg"><button data-a="fFlow" data-v="check"' + (f.flow === 'check' ? ' class="on"' : '') + '>Tick it off</button><button data-a="fFlow" data-v="evening"' + (f.flow === 'evening' ? ' class="on"' : '') + '>Evening with timer</button></div>';
  var isNew = !p.id, cur = p.id ? hab(p.id) : null;
  var mainFull = mains().filter(function (h) { return h.id !== p.id; }).length >= MAIN_SLOTS, extraFull = extras().filter(function (h) { return h.id !== p.id; }).length >= EXTRA_SLOTS;
  var kind = '<label>Kind</label><div class="col gap6"><div class="seg"><button data-a="fKind" data-v="main"' + (f.extra ? '' : ' class="on"') + (mainFull && f.extra ? ' disabled style="opacity:.4"' : '') + '>Main habit</button><button data-a="fKind" data-v="extra"' + (f.extra ? ' class="on"' : '') + (extraFull && !f.extra ? ' disabled style="opacity:.4"' : '') + '>Extra</button></div>' +
    '<span class="tiny muted">' + (f.extra ? 'On top of your ' + MAIN_SLOTS + ' main habits. Just a tick: no reminders, check-ins or waiting for a slot.' : 'One of your ' + MAIN_SLOTS + ' main habits, with the full support: plan, cues and check-ins.') + '</span></div>';
  return '<div class="screen"><div class="head"><div style="display:flex;align-items:center;gap:14px"><button class="iconbtn" data-a="go" data-to="' + (S.habits.length ? 'habits' : 'today') + '" aria-label="Back" style="width:44px;height:44px;background:var(--chip2);border:none">' + icon('back', 20, '#24211D', 2) + '</button><h1 style="margin:0">' + (isNew ? 'New habit' : 'Edit habit') + '</h1></div>' +
    '<div style="display:flex;gap:8px">' + (isNew ? '' : (f.established ? '' : '<button class="btn sm ghost" data-a="graduate">Mark established</button>') + '<button class="btn sm ghost" data-a="archive">' + (f.archived ? 'Restore' : 'Archive') + '</button>') + '<button class="btn moss" data-a="saveHabit">' + (isNew ? 'Add habit' : 'Save') + '</button></div></div>' +
    '<div class="row grow"><div class="card scroll" style="width:300px;flex:none"><span class="kicker">Start from an idea</span><div class="wrap">' + presetBtns + '</div><span class="tiny muted">Each idea fills in sensible settings. Change anything.</span>' +
    '<span class="kicker" style="margin-top:8px">Icon and colour</span><div class="wrap">' + icons + '</div><div class="wrap">' + colors + '</div></div>' +
    '<div class="card grow scroll" style="gap:14px"><div class="field">' +
    '<label>Name</label>' + txt('name', 'What is the habit?') + kind +
    (ROOT.profiles.length > 1 ? '<label>Who</label><div class="col gap6"><div class="seg"><button data-a="fWith" data-v=""' + (f.withId ? '' : ' class="on"') + '>Just me</button>' +
      ROOT.profiles.filter(function (q) { return q.id !== ROOT.current; }).map(function (q) { return '<button data-a="fWith" data-v="' + q.id + '"' + (f.withId === q.id ? ' class="on"' : '') + '>With ' + esc(q.name) + '</button>'; }).join('') + '</div>' +
      (f.withId ? '<span class="tiny muted">Shows up for both of you. When one of you logs it, it counts for both.</span>' : '') + '</div>' : '') +
    '<label>How often</label>' + freq +
    (f.extra ? '' : '<label>How to log</label>' + flow) +
    (f.flow === 'check' || f.extra ? '<label>Choices</label>' + chipEditor('f.options', { add: 'Add a choice' }) : '') +
    (f.extra ? '' : '<label>Cue time</label><input class="input" type="time" data-f="cue" value="' + esc(f.cue) + '" style="width:140px">') +
    '</div><div class="card moss" style="gap:10px' + (f.extra ? ';display:none' : '') + '"><span class="kicker moss">Make it stick</span><div class="field" style="grid-template-columns:130px 1fr">' +
    '<label style="color:var(--moss-dk)">Plan</label>' + txt('plan', 'After [something I already do], I will…') +
    '<label style="color:var(--moss-dk)">If it\'s hard</label>' + txt('tiny', 'The tiny version that still counts') +
    '<label style="color:var(--moss-dk)">Why</label>' + txt('why', 'Why this matters to you') +
    '<label style="color:var(--moss-dk)">I\'m becoming</label>' + txt('identity', 'someone who…') +
    '<label style="color:var(--moss-dk)">Pair it with</label>' + txt('pair', 'A treat you only have then (optional)') +
    (f.flow === 'evening' ? '<label style="color:var(--moss-dk)">Prepare</label>' + chipEditor('f.prep', { add: 'Add a step' }) +
      '<label style="color:var(--moss-dk)">High energy</label>' + chipEditor('f.high') +
      '<label style="color:var(--moss-dk)">Low energy</label>' + chipEditor('f.low') : '') +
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
  f.withId = partners(f)[0] || '';
  return f;
}
function splitList(s) { return (s || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean); }

SCREENS.settings = function () {
  var ps = { yes: 'Permanent. The browser won\'t clear it on its own.', no: 'Best effort. Add the app to the home screen and open it from there, then check again.', unsupported: 'This browser can\'t confirm it. Use backups.', unknown: 'Checking…' }[persistState];
  var bd = ROOT.device.lastBackup ? 'Last backup ' + shortDate(ROOT.device.lastBackup) : 'No backup yet';
  function tog(key, on, label, sub) { return '<div class="between"><div class="col gap4"><b style="font-size:16px">' + label + '</b>' + (sub ? '<span class="tiny muted">' + sub + '</span>' : '') + '</div><div class="seg"><button data-a="tog" data-k="' + key + '" data-v="1"' + (on ? ' class="on"' : '') + '>On</button><button data-a="tog" data-k="' + key + '" data-v="0"' + (on ? '' : ' class="on"') + '>Off</button></div></div>'; }
  return '<div class="screen"><div class="head"><div><div class="sub">' + APP_VERSION + ' · Everything stays on this tablet</div><h1>Settings</h1></div></div>' +
    '<div class="row grow"><div class="card grow scroll" style="gap:16px">' +
    tog('easy', S.set.easy, 'Easy mode', 'For rough patches. Tiny versions count in full, cues stay quiet.') +
    '<div class="between"><div class="col gap4"><b style="font-size:16px">Pause</b><span class="tiny muted">' + (isPaused() ? 'Paused until ' + shortDate(S.set.pausedUntil) : 'Holidays, illness. Nothing counts as missed.') + '</span></div>' + (isPaused() ? '<button class="btn sm" data-a="resume">Resume now</button>' : '<button class="btn sm" data-a="pauseSheet">Pause…</button>') + '</div>' +
    '<div class="between"><div class="col gap4"><b style="font-size:16px">Away</b><span class="tiny muted">' + (isAway() || (S.set.away && S.set.away.from > today()) ? 'Away ' + shortDate(S.set.away.from) + ' to ' + shortDate(S.set.away.to) : 'A trip. Fill the days in when you\'re back.') + '</span></div>' + (S.set.away && S.set.away.to >= today() ? '<button class="btn sm" data-a="awayCancel">Cancel trip</button>' : '<button class="btn sm" data-a="awaySheet">Away…</button>') + '</div>' +
    '<div class="between"><div class="col gap4"><b style="font-size:16px">Flex days</b><span class="tiny muted">Days you\'re often out. Never missed, no nudges. Fill them in on Sunday, or that night if you\'re home.</span></div><div class="seg">' + WD.map(function (w, i) { return '<button data-a="flexDay" data-v="' + i + '"' + ((S.set.flexDays || []).indexOf(i) >= 0 ? ' class="on"' : '') + '>' + w.slice(0, 3) + '</button>'; }).join('') + '</div></div>' +
    '<div class="between"><div class="col gap4"><b style="font-size:16px">Close the day</b><span class="tiny muted">A five-minute round each night: habits, how the day felt, tomorrow. All taps.</span></div><div style="display:flex;gap:8px;align-items:center"><button class="btn sm" data-a="qSheet">Questions…</button><div class="seg"><button data-a="tog" data-k="checkin" data-v="1"' + (S.set.checkin ? ' class="on"' : '') + '>On</button><button data-a="tog" data-k="checkin" data-v="0"' + (S.set.checkin ? '' : ' class="on"') + '>Off</button></div></div></div>' +
    tog('sound', S.set.sound, 'Sound when logging', '') +
    '<div class="between"><div class="col gap4"><b style="font-size:16px">Night screen</b><span class="tiny muted">The resting screen turns dark and dim between these times. Same for everyone.</span></div><div style="display:flex;gap:8px;align-items:center"><input class="input" type="time" data-dev="nightFrom" value="' + ROOT.device.nightFrom + '" style="width:150px"><span>to</span><input class="input" type="time" data-dev="nightTo" value="' + ROOT.device.nightTo + '" style="width:150px"></div></div>' +
    '<div class="between"><div class="col gap4"><b style="font-size:16px">Open screens by themselves</b><span class="tiny muted">Off: the tablet stays quiet and waits for you. On: the morning catch-up and new evening habits open on their own.</span></div><div class="seg"><button data-a="devTog" data-k="autoOpen" data-v="1"' + (ROOT.device.autoOpen ? ' class="on"' : '') + '>On</button><button data-a="devTog" data-k="autoOpen" data-v="0"' + (ROOT.device.autoOpen ? '' : ' class="on"') + '>Off</button></div></div>' +
    '<div class="between"><div class="col gap4"><b style="font-size:16px">Chapters</b><span class="tiny muted">Chapter ' + chapterInfo().no + ', started ' + shortDate(S.set.chapterStart) + '.</span></div><div style="display:flex;gap:8px;align-items:center"><div class="stepper"><button data-a="chW" data-v="-1" aria-label="Shorter">−</button><b>' + S.set.chapterWeeks + '</b><button data-a="chW" data-v="1" aria-label="Longer">+</button></div><span class="small muted">weeks</span></div></div>' +
    '<div class="col gap6"><b style="font-size:16px">Your own note</b><input class="input" data-set="pastNote" value="' + esc(S.set.pastNote) + '" placeholder="Optional, e.g. something you learned before. Shown under How you\'ve felt."></div>' +
    '</div><div class="col side scroll"><div class="card" style="gap:10px"><span class="kicker">This person</span><div style="display:flex;align-items:center;gap:12px"><span class="pav sm" style="background:' + PCOLORS[prof().color] + '">' + esc(initial(prof().name)) + '</span><b style="font-size:17px">' + esc(prof().name) + '</b></div>' +
    '<button class="btn sm" data-a="editPersonSheet">Name and colour</button><button class="btn sm" data-a="addPersonSheet">Add a person</button>' + (ROOT.profiles.length > 1 ? '<button class="btn sm ghost" data-a="removePersonAsk">Remove ' + esc(prof().name) + '…</button>' : '') + '</div>' +
    '<div class="card" style="gap:10px"><span class="kicker">Data on this tablet</span><span class="small">Storage: ' + ps + '</span><span class="small muted">' + bd + ' · ' + plural(S.logs.length, 'entry', 'entries') + '</span>' +
    '<button class="btn sm moss" data-a="backup">Save backup file</button><button class="btn sm" data-a="backupText">Show backup as text</button><button class="btn sm" data-a="restoreSheet">Restore a backup</button><button class="btn sm" data-a="earlierSheet">Add earlier data</button>' + (localStorage.getItem(SNAP) ? '<span class="tiny muted" style="margin-top:4px">A copy from before Alpha 0.2 is kept here too.</span><button class="btn sm ghost" data-a="snapAsk">Go back to that copy…</button>' : '') + (S.earlier ? '<span class="tiny muted">Earlier data added ' + (S.earlier.added ? shortDate(S.earlier.added) : '') + '</span>' : '') + '</div>' +
    '<div class="card" style="gap:8px"><div class="between"><span class="kicker">Notes for later · alpha</span><button class="btn sm" data-a="noteAdd">+ Note</button></div>' + ((ROOT.device.notes || []).length ? ROOT.device.notes.map(function (n, i) { return '<div class="note"><span class="grow"><span class="tiny muted">' + shortDate(n.d) + (n.who ? ' · ' + esc(n.who) : '') + '</span><br>' + esc(n.t) + '</span><button data-a="noteRm" data-i="' + i + '" aria-label="Remove note">×</button></div>'; }).join('') : '<span class="tiny muted">Things to change after testing. They go into backups too.</span>') + '</div>' +
    '<div class="card" style="gap:8px"><span class="kicker">Start over</span><button class="btn sm ghost" data-a="resetAsk">Erase everyone\'s data…</button></div></div></div>' + nav('settings') + '</div>';
};

function personLines(limit) {         // what each person has on today, shared habits once
  var out = [], seen = {}, t = today();
  ROOT.profiles.forEach(function (p) {
    asPerson(p.id, function () {
      if (S.session) { out.push({ who: [p], text: 'An evening in progress', color: PCOLORS[p.color] }); return; }
      if (isAway()) { out.push({ who: [p], text: 'Away until ' + WD[weekday(S.set.away.to)], color: PCOLORS[p.color] }); return; }
      if (S.reset && rsLive2(S.reset, t) && S.reset.level !== 'cheer') {
        var rk = 'rs' + S.reset.id, rtx = rsKicker(S.reset, t) + (rsScope(S.reset, t) && rsPhase(S.reset, t).ph !== 'notice' ? (rsPlanned(S.reset, t) === 'tv' && rsPhase(S.reset, t).ph === 'landing' && !rsStrict(S.reset, t) ? ' · screen evening' : ' · screen-free tonight') : '');
        var rpl = (S.reset.nights[t] || {}).plan; if (rpl && rsScope(S.reset, t)) rtx += ' · ' + rpl;
        if (seen[rk]) seen[rk].who.push(p); else { seen[rk] = { who: [p], text: rtx, color: '#B5532E' }; out.push(seen[rk]); }
      }
      active().forEach(function (h) {
        var l = logFor(h.id, t), txt = '';
        if (h.flow === 'evening' && eveningEligible(h, t) && !l) txt = 'Tonight: ' + lcFirst(singular(h.name));
        else if (l && counts(l)) txt = h.name + ': done today';
        else if (planned(t, h.id)) txt = (typeof planned(t, h.id) === 'string' ? planned(t, h.id) : h.name) + ' today';
        if (!txt) return;
        if (seen[h.id + txt]) { seen[h.id + txt].who.push(p); return; }
        var row = { who: [p], text: txt, color: COLOR[h.color] }; seen[h.id + txt] = row; out.push(row);
      });
    });
  });
  return out.slice(0, limit || 4);
}
function idleLinesHtml() {
  var many = ROOT.profiles.length > 1;
  return personLines(4).map(function (r) {
    return '<div class="iline"><span class="idot" style="background:' + r.color + '"></span><span>' + esc(r.text) + '</span>' +
      (many ? '<span class="iwho">' + esc(r.who.map(function (p) { return p.name; }).join(' & ')) + '</span>' : '') + '</div>';
  }).join('');
}
SCREENS.idle = function () {
  return '<div class="amb-screen idle2" data-a="wake"><div class="clockbox"><span class="big" data-clock>' + hm() + '</span><span class="date" data-idle-date>' + longDate(today()) + '</span></div>' +
    '<div class="ilines" data-idle-lines>' + idleLinesHtml() + '</div><span class="ihint">Tap anywhere</span></div>';
};
function updateIdle() {                // refresh the words only, so the slow background keeps moving smoothly
  setAmbient();
  var l = document.querySelector('[data-idle-lines]'); if (l) l.innerHTML = idleLinesHtml();
  var d = document.querySelector('[data-idle-date]'); if (d) d.textContent = longDate(today());
}
function personSummary() {
  if (S.session) return 'An evening in progress';
  if (isAway()) return 'Away until ' + WD[weekday(S.set.away.to)];
  var mm = minutesNow();
  if (S.set.checkin && !dayClosed() && !isFlex() && (mm >= 20 * 60 || mm < DAY_START_H * 60)) return 'Ready to close the day';
  if (S.set.checkin && openDays().length) return listDays(openDays()) + ' to fill in';
  var t = today(), act = active();
  if (!act.length) return 'No habits yet';
  for (var i = 0; i < act.length; i++) if (act[i].flow === 'evening' && eveningEligible(act[i], t) && !logFor(act[i].id, t)) return 'Tonight: ' + lcFirst(singular(act[i].name));
  var h = act[0]; return h.name + ': ' + lcFirst(smallArea(h, weekStart(t)));
}
SCREENS.who = function () {
  var tiles = ROOT.profiles.map(function (p, i) {
    var info = asPerson(p.id, personSummary);
    return '<button class="ptile" data-a="pickProfile" data-id="' + p.id + '" style="animation-delay:' + (i * 70) + 'ms"><span class="pav" style="background:' + PCOLORS[p.color] + '">' + esc(initial(p.name)) + '</span><b>' + esc(p.name) + '</b><span class="pl">' + esc(info) + '</span></button>';
  }).join('');
  if (ROOT.profiles.length < 4) tiles += '<button class="ptile add" data-a="addPersonSheet" style="animation-delay:' + (ROOT.profiles.length * 70) + 'ms"><span class="pav">' + icon('plus', 34, '#A39A8F', 2) + '</span><b>' + (ROOT.profiles.length ? 'Add a person' : 'Add yourself') + '</b><span class="pl">Your own habits, nothing shared unless you choose.</span></button>';
  return '<div class="amb-screen who"><span class="wclock" data-clock>' + hm() + '</span><h1>' + (ROOT.profiles.length ? 'Who\'s here?' : 'Welcome') + '</h1><div class="ptiles">' + tiles + '</div>' +
    (ROOT.profiles.length ? '<button class="btn ghost sm" data-a="toIdle" style="border:none;background:transparent">Back to the clock</button>' : '') + '</div>';
};
function personSheetHtml(name, color, editId) {
  return '<span class="kicker">' + (editId ? 'This person' : 'New person') + '</span><b style="font-size:22px">' + (editId ? 'Name and colour' : 'Who is joining?') + '</b>' +
    '<input class="input" id="pname" maxlength="18" placeholder="Name" value="' + esc(name || '') + '">' +
    '<div class="wrap" style="gap:10px">' + Object.keys(PCOLORS).map(function (c) { return '<button data-a="pColor" data-v="' + c + '" aria-label="Colour ' + c + '" style="width:44px;height:44px;border-radius:50%;border:3px solid ' + (c === color ? 'var(--ink)' : 'transparent') + ';background:' + PCOLORS[c] + '"></button>'; }).join('') + '</div>' +
    '<div style="display:flex;gap:10px"><button class="btn moss" data-a="savePerson"' + (editId ? ' data-id="' + editId + '"' : '') + '>' + (editId ? 'Save' : 'Add') + '</button><button class="btn ghost" data-a="closeSheet">Cancel</button></div>';
}
var sheetColor = 'moss';

/* ---------------------------------------------------------------- actions */
function logResult(h, k, result, extra) {
  var l = logFor(h.id, k);
  if (l) S.logs.splice(S.logs.indexOf(l), 1);
  l = { id: uid(), day: k, h: h.id, result: result, at: Date.now() };
  for (var x in extra || {}) l[x] = extra[x];
  S.logs.push(l);
  var by = (prof() || {}).name;
  mirror(h, function (hh) {           // a shared habit counts for both; ratings and reasons stay personal
    var o = logFor(hh.id, k); if (o) S.logs.splice(S.logs.indexOf(o), 1);
    var c = { id: uid(), day: k, h: hh.id, result: result, at: l.at, by: by };
    ['option', 'minutes', 'what'].forEach(function (f) { if (l[f] != null) c[f] = l[f]; });
    S.logs.push(c);
  });
  save(); return l;
}
var A = {
  go: function (d) { go(d.to, d.h ? { h: d.h } : {}); },
  closeSheet: function () { closeSheet(); },
  wake: function () { if (ROOT.profiles.length > 1 || !S) go('who'); else A.pickProfile({ id: ROOT.profiles[0].id }); },
  toIdle: function () { go('idle'); },
  pickProfile: function (d) {
    useProfile(d.id); save();
    var t = today(), nowM = minutesNow();
    if (S.session) { go('evening'); return; }
    if (S.set.checkin && !dayClosed(t) && (nowM >= 20 * 60 || nowM < DAY_START_H * 60)) { go('review'); return; }
    if (nowM >= 5 * 60 && nowM < 14 * 60 && pendingYesterday().length && !S.morningShown[t] && !isPaused()) { S.morningShown[t] = 1; save(); go('morning'); return; }
    go('today');
  },
  addPersonSheet: function () { sheetColor = Object.keys(PCOLORS).filter(function (c) { return !ROOT.profiles.some(function (p) { return p.color === c; }); })[0] || 'moss'; openSheet(personSheetHtml('', sheetColor)); var i = document.getElementById('pname'); if (i) i.focus(); },
  editPersonSheet: function () { sheetColor = prof().color; openSheet(personSheetHtml(prof().name, sheetColor, prof().id)); },
  pColor: function (d) { var i = document.getElementById('pname'), b = document.querySelector('[data-a="savePerson"]'); sheetColor = d.v; openSheet(personSheetHtml(i ? i.value : '', sheetColor, b && b.dataset.id)); },
  savePerson: function (d) {
    var i = document.getElementById('pname'), name = i && i.value.trim();
    if (!name) { toast('Write a name first.'); return; }
    if (d.id) { var p = prof(d.id); p.name = name; p.color = sheetColor; save(); closeSheet(); return; }
    var id = uid(); ROOT.profiles.push({ id: id, name: name, color: sheetColor }); ROOT.people[id] = defaults();
    useProfile(id); save(); toast('Welcome, ' + name + '.'); go('today');
  },
  removePersonAsk: function () { openSheet('<span class="kicker">Remove a person</span><b style="font-size:22px">Remove ' + esc(prof().name) + ' and all their habits and history?</b><span class="small muted">Shared habits stay for the others. Save a backup first if you might want it back.</span><div style="display:flex;gap:10px"><button class="btn clay" data-a="removePersonGo">Remove</button><button class="btn ghost" data-a="closeSheet">Cancel</button></div>'); },
  removePersonGo: function () {
    var id = ROOT.current; localStorage.setItem(KEY2 + '.beforeRemove', JSON.stringify(ROOT));
    ROOT.profiles = ROOT.profiles.filter(function (p) { return p.id !== id; }); delete ROOT.people[id];
    ROOT.profiles.forEach(function (p) { ROOT.people[p.id].habits.forEach(function (h) { if (h.members) { h.members = h.members.filter(function (m) { return m !== id; }); if (h.members.length < 2) h.members = null; } }); });
    useProfile(ROOT.profiles[0].id); save(); go('who');
  },
  fWith: function (d) { view.p.f.withId = d.v; render(); },
  awaySheet: function (d) {
    var p = view.p; if (d && d.from) p.awayFrom = d.from; var start = p.awayFrom === 'tomorrow' ? addDays(today(), 1) : today();
    var wd = weekday(start), sat = addDays(start, wd === 6 ? 6 : 5 - wd);
    function opt(to, label) { return '<button class="btn" data-a="awaySet" data-to="' + to + '">' + label + '</button>'; }
    openSheet('<span class="kicker">Away</span><b style="font-size:22px">Going somewhere?</b><span class="small muted">While you\'re away nothing counts as missed and the tablet won\'t nudge you. When you\'re back, Close the day lets you fill in the days, a minute each.</span>' +
      '<div class="seg" style="align-self:flex-start"><button data-a="awaySheet" data-from="today"' + (p.awayFrom !== 'tomorrow' ? ' class="on"' : '') + '>From today</button><button data-a="awaySheet" data-from="tomorrow"' + (p.awayFrom === 'tomorrow' ? ' class="on"' : '') + '>From tomorrow</button></div>' +
      '<div class="wrap" style="gap:10px">' + opt(start, 'Just ' + (p.awayFrom === 'tomorrow' ? 'tomorrow' : 'today')) + opt(sat, 'Back on Sunday') + opt(addDays(start, 4), 'Five days') + opt(addDays(start, 6), 'A week') + opt(addDays(start, 13), 'Two weeks') + '</div>' +
      '<div class="between"><span class="small">Or the day I\'m back:</span><input class="input" type="date" id="awayBack" min="' + addDays(start, 1) + '" style="width:200px"><button class="btn sm" data-a="awaySet" data-pick="1">Set</button></div>' +
      '<button class="btn ghost" data-a="closeSheet">Cancel</button>');
  },
  awaySet: function (d) {
    var start = view.p.awayFrom === 'tomorrow' ? addDays(today(), 1) : today(), to = d.to;
    if (d.pick) { var el = document.getElementById('awayBack'); if (!el || !el.value) { toast('Pick the day you\'re back.'); return; } to = addDays(el.value, -1); }
    if (to < start) to = start;
    S.set.away = { from: start, to: to }; delete view.p.awayFrom; save(); closeSheet();
    toast('Safe trip. Away until ' + WD[weekday(to)] + '.'); render();
  },
  awayCancel: function () { S.set.away = null; save(); render(); },
  awayBack: function () { if (S.set.away && S.set.away.from <= today()) S.set.away.to = addDays(today(), -1); if (S.set.away && S.set.away.to < S.set.away.from) S.set.away = null; save(); toast('Welcome back.'); render(); },
  flexDay: function (d) { var a = S.set.flexDays = (S.set.flexDays || []).slice(), i = a.indexOf(+d.v); if (i >= 0) a.splice(i, 1); else a.push(+d.v); a.sort(); save(); render(); },
  resume: function () { S.set.pausedUntil = null; save(); toast('Welcome back.'); render(); },
  easyOn: function () { S.set.easy = true; save(); toast('Easy mode on. Tiny versions count in full.'); go('today'); },
  prep: function (d, el) { S.prepDone[today()] = S.prepDone[today()] || {}; S.prepDone[today()][d.k] = el.checked; save(); },
  pauseSheet: function () {
    openSheet('<span class="kicker">Pause</span><b style="font-size:22px">Take a break from everything?</b><span class="small muted">Goals and cues stop. Nothing counts as missed. Your habits are waiting when you\'re back.</span><div style="display:flex;gap:10px"><button class="btn" data-a="pause" data-v="3">3 days</button><button class="btn" data-a="pause" data-v="7">A week</button><button class="btn" data-a="pause" data-v="14">Two weeks</button></div><button class="btn ghost" data-a="closeSheet">Cancel</button>');
  },
  pause: function (d) { S.set.pausedUntil = addDays(today(), +d.v - 1); save(); toast('Paused until ' + shortDate(S.set.pausedUntil) + '.'); go('today'); },
  newHabit: function (d) {
    var key = d.preset || 'custom';
    var src = PRESETS[key]; var f = draftFrom(src); f.created = today();
    if (d.extra) { f.extra = true; f.flow = 'check'; }
    else if (mains().length >= MAIN_SLOTS && extras().length < EXTRA_SLOTS) f.extra = true;
    go('edit', { f: f, preset: key });
  },
  preset: function (d) { var f = draftFrom(PRESETS[d.v]); f.created = view.p.f.created; f.id = view.p.f.id; f.extra = view.p.f.extra; f.withId = view.p.f.withId; if (f.extra) f.flow = 'check'; view.p.f = f; view.p.preset = d.v; render(); },
  fKind: function (d) { view.p.f.extra = d.v === 'extra'; if (view.p.f.extra) view.p.f.flow = 'check'; render(); },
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
    var others = S.habits.filter(function (x) { return x.id !== f.id && !x.archived && !x.established && !!x.extra === !!f.extra; }).length;
    if (others >= (f.extra ? EXTRA_SLOTS : MAIN_SLOTS)) { toast(f.extra ? 'Both extra slots are taken.' : 'All three main slots are taken.'); return; }
    if (f.extra) f.flow = 'check';
    var h = {
      id: f.id || uid(), name: f.name.trim(), icon: f.icon, color: f.color, flow: f.flow, freq: { type: f.freq.type, n: f.freq.type === 'daily' ? 7 : f.freq.n },
      options: f.flow === 'check' ? splitList(f.optionsText) : [], plan: f.plan || '', tiny: f.tiny || '', why: f.why || '', identity: (f.identity || '').replace(/^someone who\s*/i, ''),
      pair: f.pair || '', cue: f.cue || '19:00', prep: f.flow === 'evening' ? splitList(f.prepText) : [], acts: { high: splitList(f.highText), low: splitList(f.lowText) },
      skips: f.skips, created: f.created || today(), established: !!f.established, archived: !!f.archived, lowDays: f.lowDays || [], extra: !!f.extra
    };
    if (h.flow === 'evening' && !h.acts.high.length && !h.acts.low.length) h.acts = PRESETS.notv.acts;
    var i = S.habits.map(function (x) { return x.id; }).indexOf(h.id), old = i >= 0 ? S.habits[i] : null;
    h.members = f.withId && ROOT.people[f.withId] ? [ROOT.current, f.withId] : null;
    if (old) partners(old).forEach(function (pid) {          // no longer shared with someone: it leaves their list
      if (h.members && h.members.indexOf(pid) >= 0) return;
      asPerson(pid, function () { var hh = hab(h.id); if (hh) { hh.archived = true; hh.members = null; } });
    });
    if (i >= 0) S.habits[i] = h; else S.habits.push(h);
    partners(h).forEach(function (pid) {
      asPerson(pid, function () {
        var copy = JSON.parse(JSON.stringify(h)), j = S.habits.map(function (x) { return x.id; }).indexOf(h.id);
        if (j >= 0) { copy.lowDays = S.habits[j].lowDays || []; copy.established = S.habits[j].established; S.habits[j] = copy; } else S.habits.push(copy);
      });
    });
    save(); toast(i >= 0 ? 'Saved.' : h.extra ? 'Extra added.' : 'Added. Start small.'); go(i >= 0 ? 'habits' : 'today');
  },
  archive: function () {
    var h = hab(view.p.id);
    if (h.archived && !h.established && (h.extra ? extras().length >= EXTRA_SLOTS : mains().length >= MAIN_SLOTS)) { toast(h.extra ? 'Both extra slots are taken.' : 'All three main slots are taken.'); return; }
    h.archived = !h.archived; mirror(h, function (hh) { hh.archived = h.archived; }); save(); go('habits'); },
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
  undoLog: function (d) {
    var l = logFor(d.h, today()); if (l) S.logs.splice(S.logs.indexOf(l), 1);
    mirror(hab(d.h), function (hh) { var o = logFor(hh.id, today()); if (o) S.logs.splice(S.logs.indexOf(o), 1); });
    save(); closeSheet();
  },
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
      '<button class="btn ghost" data-a="justNot" data-h="' + h.id + '">Just not tonight</button></div><button class="btn ghost sm" data-a="closeSheet" style="border:none;align-self:flex-start">Go back</button>');
  },
  justNot: function (d) { logResult(hab(d.h), today(), 'no', { what: 'skipped' }); toast('Okay. Tomorrow is a new evening.'); go('today'); },
  chosenFilm: function (d) { logResult(hab(d.h), today(), 'no', { what: 'chosen' }); toast('Enjoy the film. A chosen evening isn\'t a slip.'); go('today'); },
  skipTonight: function (d) { logResult(hab(d.h), today(), 'skip', {}); toast('Skip used. The goal stays intact.'); go('today'); },
  moveTonight: function (d) {
    var t = today(), ws = weekStart(t);
    for (var i = weekday(t) + 1; i < 7; i++) { var k = addDays(ws, i); if (!planned(k, d.h)) { S.plans[k] = S.plans[k] || {}; S.plans[k][d.h] = S.plans[t][d.h]; delete S.plans[t][d.h]; save(); toast('Moved to ' + WD[i] + '.'); go('today'); return; } }
    toast('No free day left this week.'); closeSheet();
  },
  rate: function (d) { var l = S.logs.filter(function (x) { return x.id === d.log; })[0]; if (l) { l.rating = +d.v; save(); render(); } },
  ideaDone: function (d) { var i = S.ideas.filter(function (x) { return x.id === d.id; })[0]; if (i) { i.done = today(); save(); toast('Crossed off. Nice.'); render(); } },
  goodnight: function () { go(S.set.checkin && !dayClosed() ? 'review' : 'idle'); },
  rvVal: function (d) { var v = rvV(view.p, rvDay(view.p)); v[d.k] = v[d.k] === +d.v ? undefined : +d.v; A.rvKeep(); render(); },
  rvChip: function (d) { var v = rvV(view.p, rvDay(view.p)), a = v[d.k] = (v[d.k] || []).slice(), i = a.indexOf(d.v); if (i >= 0) a.splice(i, 1); else a.push(d.v); A.rvKeep(); render(); },
  rvKeep: function (p) {                // store what has been answered so far, for every day in this round
    p = p || view.p;
    Object.keys(p.vals || {}).forEach(function (day) {
      var c = S.checkins[day] = S.checkins[day] || {}, v = p.vals[day];
      Object.keys(v).forEach(function (k) { if (v[k] === undefined || (Array.isArray(v[k]) && !v[k].length)) delete c[k]; else c[k] = v[k]; });
      if (!Object.keys(c).length) delete S.checkins[day];
    });
    save();
  },
  rvClosePast: function (p) {           // leaving an earlier day forwards marks it as filled in
    var day = rvDay(p); if (day === today()) return;
    S.checkins[day] = S.checkins[day] || {}; S.checkins[day].closed = true; save();
  },
  catchUp: function () { var od = openDays(); if (!od.length) return; go('review', { steps: od.map(function (k) { return 'past:' + k; }), only: 'catch' }); },
  rvStep: function (d) {
    var p = view.p; A.rvKeep();
    if (p.steps[(p.step || 1) - 1] === 'who5' && +d.v > 0) A.w5Save();
    if (+d.v > 0) A.rvClosePast(p);
    p.step = clamp((p.step || 1) + +d.v, 1, p.steps.length); render(); var b = document.querySelector('.rv-body'); if (b) b.scrollTop = 0;
  },
  rvLater: function () { if (view.p.only === true) { go('feelings'); return; } A.rvKeep(); go('today'); },
  rvDone: function () {
    var p = view.p;
    if (p.steps[p.steps.length - 1] === 'who5') A.w5Save();
    if (p.only === true) { go('feelings'); return; }
    if (p.only === 'catch') { A.rvKeep(); A.rvClosePast(p); toast('All filled in. Thank you.'); go('today'); return; }
    A.rvKeep(); var t = today(), c = S.checkins[t] = S.checkins[t] || {}, m = minutesNow();
    c.closed = true; c.closedAt = m < DAY_START_H * 60 ? m + 1440 : m;     // after midnight counts as late, not early
    save(); chime(); toast('Day closed. Sleep well.'); go('idle'); glow();
  },
  rvTick: function (d) { var v = rvV(view.p, today()); v[d.k] = v[d.k] ? undefined : 1; A.rvKeep(); render(); },
  w5Val: function (d) { var w = view.p.w5; w[+d.q] = w[+d.q] === +d.v ? undefined : +d.v; render(); },
  w5Save: function () {
    var w = view.p.w5 || [], all = true; for (var i = 0; i < 5; i++) if (w[i] == null) all = false;
    if (!all || view.p.w5saved) return;
    var score = w.reduce(function (a, b) { return a + b; }, 0) * 4, t = today();
    S.who5 = (S.who5 || []).filter(function (x) { return x.day !== t; }); S.who5.push({ day: t, a: w.slice(), score: score });
    view.p.w5saved = true; save(); toast('Well-being score saved: ' + score + ' of 100.');
  },
  who5Now: function () { go('review', { steps: ['who5'], only: true }); },
  breathe: function () { if (view.p.vals) A.rvKeep(); go('breathe', { back: view }); },
  breathEnd: function (d) {
    stopBreath(); var b = view.p.back;
    if (!b) { go('today'); return; }
    if (d && d.done && b.name === 'review') { rvV(b.p, today()).breathed = 1; A.rvKeep(b.p); }
    go(b.name, b.p);
  },
  rvLog: function (d) {
    var h = hab(d.h), t = d.day || today();
    if (d.r === 'clear') { var l = logFor(h.id, t); if (l) S.logs.splice(S.logs.indexOf(l), 1); mirror(h, function (hh) { var o = logFor(hh.id, t); if (o) S.logs.splice(S.logs.indexOf(o), 1); }); save(); render(); return; }
    var r = d.r === 'tiny' && S.set.easy ? 'done' : d.r, extra = {};
    if (d.o) extra.option = d.o; else { var pl = planned(t, h.id); if (typeof pl === 'string' && r !== 'no') extra.option = pl; }
    if (r === 'no') extra.what = 'skipped';
    logResult(h, t, r, extra); if (r !== 'no') chime(); render();
  },
  rvPlan: function (d) { A.plan({ h: d.h, k: addDays(today(), 1) }); },
  qSheet: function () {
    function chips(list) {
      return '<div class="wrap" style="gap:8px">' + list.map(function (q) {
        return q.custom ? '<span class="echip toggle' + (qOn(q) ? ' on' : '') + '"><button class="etog" data-a="qToggle" data-k="' + q.k + '">' + esc(q.label) + '</button><button data-a="qDel" data-k="' + q.k + '" aria-label="Remove ' + esc(q.label) + '">×</button></span>'
          : '<button class="chip' + (qOn(q) ? ' on moss' : '') + '" data-a="qToggle" data-k="' + q.k + '">' + q.label + '</button>';
      }).join('') + '</div>';
    }
    var all = allQ(), qs = all.filter(function (q) { return typeof q.page === 'number'; }), rest = all.filter(function (q) { return typeof q.page !== 'number'; });
    openSheet('<span class="kicker">Close the day</span><b style="font-size:20px">What do you want in your nightly round?</b><span class="small muted">Tap to switch on or off. Add your own, remove your own. Fewer is fine.</span>' +
      '<div class="between"><span class="kicker">Questions</span><button class="btn sm" data-a="qNew">+ Your own question</button></div>' + chips(qs) +
      '<span class="kicker" style="margin-top:4px">Choices under “Something good today”</span>' + chipEditor('q.good') +
      '<span class="kicker" style="margin-top:4px">Choices under “Anything hard?”</span>' + chipEditor('q.hard') +
      '<div class="between" style="margin-top:4px"><span class="kicker">Before bed, and every two weeks</span><button class="btn sm" data-a="bedNew">+ Your own</button></div>' + chips(rest) +
      '<button class="btn moss" data-a="closeSheet">Done</button>');
  },
  qToggle: function (d) { var q = allQ().filter(function (x) { return x.k === d.k; })[0]; S.set.questions = S.set.questions || {}; S.set.questions[d.k] = !qOn(q); save(); A.qSheet(); },
  pickForMe: function () {
    var h = hab(view.p.h); if (!h) return;
    var low = (h.lowDays || []).indexOf(weekday(today())) >= 0, pool = [];
    var lastEv = S.logs.filter(function (l) { return l.h === h.id && l.option && l.day < today(); }).slice(-1)[0];
    function add(list, w) { list.forEach(function (a) { if (lastEv && lastEv.option === a && h.acts.high.length + h.acts.low.length > 1) return; pool.push({ a: a, w: w * (1 + ratingFor(a)) }); }); }
    add(h.acts.high, low ? 1 : 2); add(h.acts.low, low ? 2 : 1);
    if (!pool.length) { A.moreIdeas(); return; }
    var tot = pool.reduce(function (x, y) { return x + y.w; }, 0), r = Math.random() * tot, pick = pool[0].a;
    for (var i = 0; i < pool.length; i++) { r -= pool[i].w; if (r <= 0) { pick = pool[i].a; break; } }
    if (pool.length > 1 && pick === view.p.choice) { A.pickForMe(); return; }
    view.p.choice = pick; view.p.picked = true; render(); toast('How about: ' + pick + '?');
  },
  moreIdeas: function (d) {
    var p = view.p, h = hab(p.h); if (!h) return;
    if (d && d.f) p.ideaF = d.f;
    var f = p.ideaF || 'all', mine = h.acts.high.concat(h.acts.low);
    var list = ideaLib().filter(function (x) { return f === 'all' || (f === 'together' ? x.w !== 'solo' : f === 'solo' ? x.w !== 'together' : x.e === f); });
    var tabs = [['all', 'All'], ['low', 'Low energy'], ['high', 'High energy'], ['together', 'Together'], ['solo', 'On my own']].map(function (t) { return '<button data-a="moreIdeas" data-f="' + t[0] + '"' + (f === t[0] ? ' class="on"' : '') + '>' + t[1] + '</button>'; }).join('');
    openSheet('<span class="kicker">Evening ideas</span><b style="font-size:20px">Quiet things for when the little one sleeps</b><span class="small muted">Effort first, good feeling after. Tap one to add it to your list and pick it for tonight.</span>' +
      '<div class="seg" style="align-self:flex-start;flex-wrap:wrap">' + tabs + '</div><div class="wrap idea-lib">' +
      list.map(function (x) { var have = mine.indexOf(x.t) >= 0; if (p.ideaEdit) return '<span class="echip">' + esc(x.t) + '<button data-a="ideaHide" data-t="' + esc(x.t) + '" aria-label="Remove ' + esc(x.t) + '">×</button></span>'; return '<button class="chip' + (have ? ' on moss' : '') + '" data-a="ideaAdd" data-t="' + esc(x.t) + '" data-e="' + x.e + '">' + esc(x.t) + '<span class="ilt">' + (x.w === 'together' ? ' · together' : x.w === 'solo' ? ' · solo' : '') + '</span></button>'; }).join('') +
      '</div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" data-a="ideaNew">+ Your own idea</button><button class="btn sm ghost" data-a="ideaEdit">' + (p.ideaEdit ? 'Done removing' : 'Remove ideas') + '</button>' + ((S.set.hiddenIdeas || []).length ? '<button class="btn sm ghost" data-a="ideaUnhide">Show ' + S.set.hiddenIdeas.length + ' removed</button>' : '') + '<button class="btn ghost" data-a="closeSheet" style="margin-left:auto">Close</button></div>');
  },
  ideaAdd: function (d) {
    var h = hab(view.p.h); if (!h) return;
    var list = d.e === 'high' ? h.acts.high : h.acts.low;
    if (h.acts.high.indexOf(d.t) < 0 && h.acts.low.indexOf(d.t) < 0) {
      list.push(d.t);
      mirror(h, function (hh) { var l2 = d.e === 'high' ? hh.acts.high : hh.acts.low; if (l2.indexOf(d.t) < 0) l2.push(d.t); });
      save(); toast('Added to your ' + (d.e === 'high' ? 'high' : 'low') + '-energy list.');
    }
    view.p.choice = d.t; closeSheet();
  },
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
    var v = S.plans[k][h.id];
    mirror(h, function (hh) { S.plans[k] = S.plans[k] || {}; if (v) S.plans[k][hh.id] = v; else delete S.plans[k][hh.id]; });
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
    var data = JSON.stringify(ROOT, null, 1), name = 'habits-backup-' + today() + '.json';
    try {
      var blob = new Blob([data], { type: 'application/json' }), a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      ROOT.device.lastBackup = today(); save(); toast('Backup saved to Downloads.'); render();
    } catch (e) { A.backupText(); }
  },
  backupText: function () {
    openSheet('<span class="kicker">Backup as text</span><b style="font-size:20px">Copy this and keep it somewhere safe</b><textarea class="input" id="bk" readonly>' + esc(JSON.stringify(ROOT)) + '</textarea><div style="display:flex;gap:10px"><button class="btn moss" data-a="copyBackup">Copy</button><button class="btn ghost" data-a="closeSheet">Close</button></div>');
  },
  copyBackup: function () {
    var ta = document.getElementById('bk'); ta.removeAttribute('readonly'); ta.select();
    var ok = false; try { ok = document.execCommand('copy'); } catch (e) { }
    if (navigator.clipboard && !ok) navigator.clipboard.writeText(ta.value).then(function () { toast('Copied.'); }); else toast(ok ? 'Copied.' : 'Select the text and copy it.');
    ROOT.device.lastBackup = today(); save();
  },
  restoreSheet: function () {
    openSheet('<span class="kicker">Restore</span><b style="font-size:20px">Replace everything with a backup</b><span class="small muted">A full backup brings back everyone. An older one-person backup replaces only ' + esc(prof().name) + '.</span><input type="file" accept=".json,application/json" id="rf" class="input" style="padding-top:8px"><textarea class="input" id="rt" placeholder="…or paste backup text"></textarea><div style="display:flex;gap:10px"><button class="btn clay" data-a="restoreGo">Restore</button><button class="btn ghost" data-a="closeSheet">Cancel</button></div>');
  },
  restoreGo: function () {
    var f = document.getElementById('rf').files[0], txt = document.getElementById('rt').value.trim();
    function apply(s) {
      try {
        var d = JSON.parse(s); if (!d || !(d.profiles || (d.habits && d.logs))) throw 0;
        localStorage.setItem(KEY2 + '.beforeRestore', JSON.stringify(ROOT));
        if (d.profiles) { ROOT = fixRoot(d); useProfile(ROOT.current); }
        else { ROOT.people[ROOT.current] = fillPerson(d); useProfile(ROOT.current); }   // an older one-person backup replaces this person
        save(); toast('Restored.'); go(ROOT.profiles.length > 1 ? 'who' : 'today');
      }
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
  resetAsk: function () { openSheet('<span class="kicker">Erase everything</span><b style="font-size:22px">This deletes every person, habit and all history on this tablet.</b><span class="small muted">Save a backup first if you might want it back.</span><div style="display:flex;gap:10px"><button class="btn clay" data-a="resetGo">Erase</button><button class="btn ghost" data-a="closeSheet">Cancel</button></div>'); },
  resetGo: function () { localStorage.setItem(KEY2 + '.beforeReset', JSON.stringify(ROOT)); ROOT = newRoot(); useProfile(null); save(); go('who'); }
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
  if (el.dataset.rsf && view.p.r) view.p.r[el.dataset.rsf] = el.value;
  if (el.dataset.set) { S.set[el.dataset.set] = el.value; save(); }
  if (el.dataset.dev) { ROOT.device[el.dataset.dev] = el.value; save(); }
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
  var solo = ROOT.profiles.length === 1;
  if (view.name === 'idle') { if (lastMin !== now) updateIdle(); lastMin = now; }
  if (!S) { if (view.name === 'who' && ROOT.profiles.length && Date.now() - lastTouch > ROOT.device.idleSec * 1000) go('idle'); return; }
  // morning catch-up and strong evening cue open by themselves only for one person, or on that person's own screen
  if (!typing && ROOT.device.autoOpen && ((solo && view.name === 'idle') || view.name === 'today')) {
    var nowM = minutesNow();
    if (nowM >= 5 * 60 && nowM < 12 * 60 && pendingYesterday().length && !S.morningShown[t] && !isPaused()) { S.morningShown[t] = 1; save(); go('morning'); return; }
    // strong evening cue: opens Tonight once, at the cue time, while the habit is new
    active().forEach(function (h) {
      if (h.flow !== 'evening' || cueLevel(h) !== 2 || isFlex(t) || !eveningEligible(h, t) || logFor(h.id, t) || S.session || S.cueShown[t + h.id]) return;
      if (nowM >= toMin(h.cue) && nowM < toMin(h.cue) + 180) { S.cueShown[t + h.id] = 1; save(); go('tonight', { h: h.id }); }
    });
  }
  // idle screen after inactivity (not during the evening timer or forms)
  if (!typing && view.name !== 'idle' && view.name !== 'evening' && view.name !== 'edit' && view.name !== 'resetSetup' && view.name !== 'breathe' && Date.now() - lastTouch > ROOT.device.idleSec * 1000) go('idle');
  lastMin = now;
}

/* ---------------------------------------------------------------- editable lists */
// Everything preloaded can be changed: add your own, remove what doesn't fit.
function ext(a, b) { var r = {}, k; for (k in a) r[k] = a[k]; for (k in b) r[k] = b[k]; return r; }
function rsLive(key) {               // a list on the active Reset, shared with a partner who is in it
  return {
    get: function () { return S.reset ? (S.reset[key] || []).slice() : []; },
    set: function (a) { if (!S.reset) return; S.reset[key] = a; rsMirror(function (x) { x[key] = a.slice(); }); save(); }
  };
}
var LISTS = {
  'f.options': { title: 'Add a choice', ph: 'e.g. Gym', get: function () { return splitList(view.p.f.optionsText); }, set: function (a) { view.p.f.optionsText = a.join(', '); } },
  'f.prep': { title: 'Add a step to prepare', ph: 'e.g. Remote in the drawer', get: function () { return splitList(view.p.f.prepText); }, set: function (a) { view.p.f.prepText = a.join(', '); } },
  'f.high': { title: 'Add a high-energy evening', ph: 'e.g. Build something', get: function () { return splitList(view.p.f.highText); }, set: function (a) { view.p.f.highText = a.join(', '); } },
  'f.low': { title: 'Add a low-energy evening', ph: 'e.g. Read', get: function () { return splitList(view.p.f.lowText); }, set: function (a) { view.p.f.lowText = a.join(', '); } },
  'q.good': { title: 'Add something good', ph: 'e.g. Music', get: function () { return qOpts('good'); }, set: function (a) { setQOpts('good', a); }, back: function () { A.qSheet(); } },
  'q.hard': { title: 'Add something hard', ph: 'e.g. Long commute', get: function () { return qOpts('hard'); }, set: function (a) { setQOpts('hard', a); }, back: function () { A.qSheet(); } },
  'rs.easy': { title: 'Add an easy evening', ph: 'e.g. Bath with a book', get: function () { return view.p.r.easy.slice(); }, set: function (a) { view.p.r.easy = a; } },
  'rs.easyLive': ext(rsLive('easy'), { title: 'Add an easy evening', ph: 'e.g. Bath with a book' }),
  'rs.didLive': ext(rsLive('did'), { title: 'Add something you do instead', ph: 'e.g. Miniatures' }),
  'rs.pullsLive': ext(rsLive('pulls'), { title: 'Add what pulls you in', ph: 'e.g. Rainy evening' })
};
function chipEditor(name, o) {
  o = o || {}; var items = LISTS[name].get();
  return '<div class="wrap echips">' + items.map(function (t, i) {
    return '<span class="echip' + (o.dark ? ' dk' : '') + '">' + esc(t) + '<button data-a="listRm" data-l="' + name + '" data-i="' + i + '" aria-label="Remove ' + esc(t) + '">×</button></span>';
  }).join('') + '<button class="chip add' + (o.dark ? ' dk' : '') + '" data-a="listAdd" data-l="' + name + '">+ ' + (o.add || 'Add') + '</button></div>';
}
function addSheet(title, ph, action, extra) {
  openSheet('<span class="kicker">Your own</span><b style="font-size:20px">' + esc(title) + '</b><input class="input" id="listInput" placeholder="' + esc(ph || '') + '" maxlength="60">' + (extra || '') +
    '<div style="display:flex;gap:8px">' + action + '</div>');
  setTimeout(function () { var i = document.getElementById('listInput'); if (i) i.focus(); }, 60);
}
function listValue() { var i = document.getElementById('listInput'); return i ? i.value.replace(/,/g, ' ').trim() : ''; }

/* questions: the preloaded ones, your own, and your own options */
function allQ() {
  var o = S.set.qopts || {}, out = QUESTIONS.map(function (q) { return o[q.k] ? ext(q, { opts: o[q.k] }) : q; });
  (S.set.customQ || []).forEach(function (c) { out.push(ext(c, { custom: true })); });
  return out;
}
function qOpts(k) { var o = S.set.qopts || {}; return (o[k] || QUESTIONS.filter(function (q) { return q.k === k; })[0].opts).slice(); }
function setQOpts(k, a) { S.set.qopts = S.set.qopts || {}; S.set.qopts[k] = a; save(); }

/* evening ideas: the library, minus the ones you hid, plus your own */
function ideaLib() {
  var hid = S.set.hiddenIdeas || [];
  return IDEAS.concat((S.set.myIdeas || []).map(function (x) { return ext(x, { mine: true }); })).filter(function (x) { return hid.indexOf(x.t) < 0; });
}

/* ---------------------------------------------------------------- Reset */
// For the harder habits. Go further than the goal for a few weeks (the reset), then land on the goal on purpose.
function rsNew() {
  var t = today(), wd = weekday(t);
  return {
    id: uid(), created: t, start: wd === 0 ? t : addDays(t, 7 - wd), noticeWeeks: 0, resetWeeks: 3, landWeeks: 4, goal: 2, rest: 1, freeDays: [5, 6], baseline: null, why: '', treat: '',
    offDates: [], ifWhen: RS_WHEN[0], ifThen: RS_THEN[0],
    rules: [{ t: 'No TV, films or series', on: true }, { t: 'Phone parked after dinner', on: true }, { t: 'Dinner at the table', on: true }, { t: 'No YouTube', on: false }, { t: 'No alcohol on weekdays', on: false }],
    friction: [{ t: 'Unplug the TV', done: false }, { t: 'Remote in a drawer', done: false }, { t: 'Log out of the streaming apps', done: false }, { t: 'Phone charger out of the living room', done: false }],
    easy: ['Bath with a book', 'Jigsaw, music on', 'Read fiction in bed early', 'Stretch on the floor'],
    did: ['Board game', 'Read', 'Talked', 'Made something', 'Bath', 'Early night'],
    pulls: ['Tired', 'Stressed', 'Nothing planned', 'Bored', 'Just habit'],
    members: [ROOT.current], starter: ROOT.current, level: 'all', nights: {}, plan: {}, strict: null
  };
}
var RS_WHEN = ['The little one\'s asleep and I\'m tired', 'Dinner is done', 'I sit down on the sofa', 'I feel the pull'];
var RS_THEN = ['Kettle on, then pick from my easy list', 'Set out tonight\'s thing on the table', 'Run a bath and bring a book', 'Go straight to the hobby table'];
function rsMirror(fn) {
  var r = S.reset; if (!r) return;
  (r.members || []).forEach(function (pid) {
    if (pid === ROOT.current || !ROOT.people[pid]) return;
    asPerson(pid, function () { if (S.reset && S.reset.id === r.id) fn(S.reset); });
  });
}
function rsLen(r) { return (r.noticeWeeks + r.resetWeeks + r.landWeeks) * 7; }
function rsPhase(r, k) {
  k = k || today(); var d = daysBetween(r.start, k), n = r.noticeWeeks * 7, rs = n + r.resetWeeks * 7;
  if (d < 0) return { ph: 'before', d: d };
  if (d < n) return { ph: 'notice', d: d + 1, of: n };
  if (d < rs) return { ph: 'reset', d: d - n + 1, of: r.resetWeeks * 7 };
  if (d < rsLen(r)) return { ph: 'landing', d: d - rs + 1, of: r.landWeeks * 7, wk: Math.floor((d - rs) / 7) + 1 };
  return { ph: 'done' };
}
function rsLive2(r, k) { var ph = rsPhase(r, k).ph; return ph === 'notice' || ph === 'reset' || ph === 'landing'; }
function rsFree(r) { return r.freeDays || (r.weekends === 'included' ? [] : (S.set.flexDays || [])); }   // evenings where TV is allowed
function rsFreeNames(r) { var f = rsFree(r).slice().sort(); return f.length ? f.map(function (i) { return WD[i].slice(0, 3); }).join(', ') : ''; }
function rsScope(r, k) { return rsFree(r).indexOf(weekday(k)) < 0 && (r.offDates || []).indexOf(k) < 0 && !isAway(k) && !isPaused(k); }
function rsEnd(r) { return addDays(r.start, rsLen(r) - 1); }
function rsWord(s, k) { return k === today() ? s : s.replace(/^Tonight/, 'Tomorrow').replace(/ tonight/g, ' tomorrow'); }
function rsOptions(r) { var a = []; r.did.concat(r.easy).forEach(function (x) { if (a.indexOf(x) < 0) a.push(x); }); return a; }
function rsPlanned(r, k) { var w = r.plan[weekStart(k)]; return w ? w[k] : null; }
function rsStrict(r, k) { return !!(r.strict && k <= r.strict && rsPhase(r, k).ph === 'landing'); }
function rsWeekNights(r, k, cls, skip) {
  var ws = weekStart(k), n = 0;
  for (var i = 0; i < 7; i++) { var d = addDays(ws, i), x = r.nights[d]; if (d !== skip && x && x.r === cls) n++; }
  return n;
}
function rsRestLeft(r, k) { return Math.max(0, r.rest - rsWeekNights(r, k, 'rest', k)); }
function rsDefaultPlan(r, ws) {
  var days = [], out = {}, i;
  for (i = 0; i < 7; i++) { var k = addDays(ws, i); if (rsScope(r, k)) days.push(k); }
  days.forEach(function (k) { out[k] = 'tv'; });
  var free = Math.min(r.goal, days.length);
  for (i = 0; i < free; i++) out[days[Math.floor((i + 0.5) * days.length / free)]] = 'free';
  return out;
}
function rsTonight(r, k) {
  var P = rsPhase(r, k);
  if (P.ph === 'before') return 'Starts ' + (daysBetween(k, r.start) === 1 ? 'tomorrow' : WD[weekday(r.start)] + ' ' + shortDate(r.start)) + '. Get the house ready.';
  if (P.ph === 'done') return 'Done. See how it went.';
  if (P.ph === 'notice') return 'Notice week: live as usual. One tap tonight.';
  if (!rsScope(r, k)) return isAway(k) ? 'You\'re away. Nothing counts.' : 'A free evening. Planned film nights are fine.';
  if (rsBud(r) && P.ph === 'reset') {
    var lf = rsRestLeft(r, k), xr = (r.nights[k] || {}).r, wk = rsWeekSum(r, k);
    if (xr === 'free') return 'TV-free tonight. ' + wk.free + ' of ' + wk.need + ' this week.';
    if (xr === 'rest') return 'A TV evening tonight. Enjoy it.';
    if (xr === 'tired') return 'Too tired tonight. Rest well.';
    if (xr === 'drift') return 'Drifted tonight. Tomorrow is a new evening.';
    if (!r.rest) return 'Tonight is a TV-free evening.';
    if (lf > 0) return 'Your call tonight. ' + plural(lf, 'TV evening', 'TV evenings') + ' left this week.';
    return (r.rest === 1 ? 'The TV evening is used.' : r.rest === 2 ? 'Both TV evenings are used.' : 'All ' + r.rest + ' TV evenings are used.') + ' Tonight is TV-free.';
  }
  if (P.ph === 'reset') return 'Tonight is a screen-free evening.';
  if (rsStrict(r, k)) return 'Back to Reset rules tonight. Three strict evenings, then your plan again.';
  var pl = rsPlanned(r, k);
  if (pl === 'tv') return 'Tonight is a planned screen evening. Enjoy it.';
  if (pl === 'free') return 'Tonight is a screen-free evening.';
  return 'No plan for this week yet. Pick your screen evenings.';
}
function rsKicker(r, k) {
  var P = rsPhase(r, k || today());
  return P.ph === 'before' ? 'Reset · starts soon' : P.ph === 'notice' ? 'Notice week · day ' + P.d + ' of ' + P.of : P.ph === 'reset' ? (rsBud(r) ? 'Reset · week ' + Math.ceil(P.d / 7) + ' of ' + r.resetWeeks : 'Reset · day ' + P.d + ' of ' + P.of) : P.ph === 'landing' ? 'Landing · week ' + P.wk + ' of ' + r.landWeeks : 'Reset · done';
}
function rsClassify(r, k, tap) {
  if (tap === 'free' || tap === 'drift' || tap === 'tired') return tap;
  var P = rsPhase(r, k);
  if (P.ph === 'notice' || !rsScope(r, k)) return 'chosen';
  if (P.ph === 'reset') return rsRestLeft(r, k) > 0 ? 'rest' : 'drift';
  if (rsStrict(r, k)) return 'drift';
  return rsPlanned(r, k) === 'tv' ? 'chosen' : 'drift';
}
/* Weekly allowance: a set number of TV evenings in the counted evenings each week, picked on the night, no planning.
   Past the allowance an evening is logged as drifted, or as too tired. Both count against the week. */
function rsBud(r) { return !!(r && r.style === 'budget'); }
function rsStarted(r) { return !!r && rsPhase(r, today()).ph !== 'before'; }
function rsLocked(r) { return !!(r && r.changedOn); }             // a running Reset can be changed once, then it's locked
function rsCountN(r) { return 7 - rsFree(r).length; }
function rsGoalFor(r) { return Math.max(0, rsCountN(r) - r.rest); }
function rsCountedNames(r) {
  var a = []; for (var i = 0; i < 7; i++) if (rsFree(r).indexOf(i) < 0) a.push(i);
  if (a.length === 7) return 'every evening';
  if (!a.length) return 'no evenings';
  var run = a.every(function (v, j) { return !j || v === a[j - 1] + 1; });
  return run && a.length > 2 ? WD3[a[0]] + '–' + WD3[a[a.length - 1]] : a.map(function (v) { return WD3[v]; }).join(', ');
}
function rsWeekDays(r, k) { var ws = weekStart(k), end = rsEnd(r), out = []; for (var i = 0; i < 7; i++) { var d = addDays(ws, i); if (d >= r.start && d <= end && rsScope(r, d)) out.push(d); } return out; }
function rsTvLeft(r, k) { return Math.max(0, r.rest - rsWeekNights(r, k, 'rest')); }
function rsWeekSum(r, k) {
  var s = { scope: 0, free: 0, rest: 0, drift: 0, tired: 0, logged: 0 };
  rsWeekDays(r, k).forEach(function (d) { s.scope++; var x = r.nights[d]; if (x && x.r) { s.logged++; if (s[x.r] != null) s[x.r]++; else if (x.r === 'chosen') s.rest++; } });
  s.need = Math.max(0, s.scope - r.rest); s.held = s.free >= s.need; return s;
}
function rsReweek(r, k) {               // TV evenings are used in date order; past the allowance a TV evening counts as drifted
  if (!rsBud(r) || !r.nights) return;
  var used = 0;
  rsWeekDays(r, k).forEach(function (d) {
    var x = r.nights[d]; if (!x || !x.tap) return;
    var c = x.tap === 'chosen' ? (used < r.rest ? 'rest' : 'drift') : x.tap;
    if (c === 'rest') used++;
    if (x.r !== c) { if (x.r0 === undefined && x.r) x.r0 = x.r; x.r = c; }   // the earlier class is kept beside it, never lost
  });
}
function rsReclassAll(r) { if (!rsBud(r)) return; for (var ws = weekStart(r.start); ws <= rsEnd(r); ws = addDays(ws, 7)) rsReweek(r, ws); }
function rsTopPull(r, from, to) {
  var c = {}, best = null;
  Object.keys(r.nights).forEach(function (k) { if (k >= from && k <= to) (r.nights[k].pull || []).forEach(function (p) { c[p] = (c[p] || 0) + 1; }); });
  Object.keys(c).forEach(function (p) { if (!best || c[p] > c[best]) best = p; });
  return best ? { p: best, n: c[best] } : null;
}
function rsSignal(r, t) {               // a gentle heads-up when a pattern creeps in
  if (!rsBud(r) || rsPhase(r, t).ph !== 'reset' || r.level === 'cheer') return null;
  var cw = weekStart(t), first = weekStart(r.start), a = addDays(cw, -7) >= first ? rsWeekSum(r, addDays(cw, -7)) : null, b = addDays(cw, -14) >= first ? rsWeekSum(r, addDays(cw, -14)) : null;
  function miss(x) { return x && x.scope >= 2 && x.logged >= x.scope - 1 && x.free < x.need; }
  var tired = 0; for (var i = 0; i < 14; i++) { var y = r.nights[addDays(t, -i)]; if (y && y.r === 'tired') tired++; }
  var cur = rsWeekSum(r, t), tp = rsTopPull(r, addDays(t, -13), t);
  if (miss(a) && miss(b)) return { b: 'Two weeks in a row with fewer than ' + a.need + ' TV-free evenings.', s: 'A signal, not a failure. Something keeps winning in the evening' + (tp ? ', mostly “' + tp.p.toLowerCase() + '”' : '') + '. The summary at the end suggests what to change.' };
  if (tired >= 3) return { b: plural(tired, 'too-tired night', 'too-tired nights') + ' in two weeks.', s: 'If sleep is the real problem, protect an early night. That counts as TV-free too.' };
  if (cur.drift + cur.tired >= 2) return { b: 'This week is sliding a little.', s: plural(cur.drift + cur.tired, 'evening', 'evenings') + ' past the allowance so far. The next one can still be TV-free.' };
  return null;
}
function rsStrip(r, k) {                // this week's counted evenings; tap one to log or change it
  var t = today(), left = rsTvLeft(r, k);
  return '<div class="rsstrip">' + rsWeekDays(r, k).map(function (d) {
    var x = r.nights[d] || {}, c = x.r || (d > t ? 'later' : d === t ? 'tonight' : 'open');
    var lbl = { free: 'TV-free', rest: 'TV', chosen: 'TV', drift: 'Drifted', tired: 'Too tired', later: '', tonight: 'Tonight', open: 'Not logged' }[c];
    return '<button class="rsd n' + c + '" data-a="rsNight" data-day="' + d + '"' + (d > t ? ' disabled' : '') + '><b>' + WD3[weekday(d)] + '</b><span>' + lbl + '</span></button>';
  }).join('') + '<span class="rsleft"><b>' + left + '</b>' + (left === 1 ? 'TV evening' : 'TV evenings') + ' left</span></div>';
}
function rsSigHtml(sig, small) {
  return sig ? '<div class="rssig' + (small ? ' sm' : '') + '"><span class="kicker">A gentle heads-up</span><b>' + sig.b + '</b>' + (small ? '' : '<span>' + sig.s + '</span>') + '</div>' : '';
}
function rsCarry(r, over) {             // a new Reset that keeps this one's settings
  var bud = rsBud(r);
  return ext(ext(rsNew(), { goal: r.goal, rules: r.rules, easy: r.easy, did: r.did, pulls: r.pulls, why: r.why, treat: r.treat, ifWhen: r.ifWhen, ifThen: r.ifThen, rest: r.rest, freeDays: rsFree(r).slice(), friction: r.friction, members: r.members,
    style: r.style, noticeWeeks: 0, resetWeeks: bud ? r.resetWeeks : 3, landWeeks: bud ? 0 : 4, from: r.id }), over || {});
}
function rsStepDue(k) {
  var r = S.reset; k = k || today();
  return !!(r && r.level !== 'cheer' && rsLive2(r, k) && (rsScope(r, k) || rsPhase(r, k).ph === 'notice'));
}
function rsPhaseBar(r, k, dark) {
  var segs = [['Notice', r.noticeWeeks, '#CFC6BA'], ['Reset', r.resetWeeks, '#B5532E'], ['Landing', r.landWeeks, '#3F6B4E']].filter(function (x) { return x[1] > 0; });
  var cur = rsPhase(r, k || today()).ph, d = daysBetween(r.start, k || today()), pct = Math.max(0, Math.min(100, d / rsLen(r) * 100));
  return '<div class="rsbar">' + segs.map(function (s) {
    var on = s[0].toLowerCase() === cur || cur === 'done';
    return '<div style="flex:' + s[1] + '"><i style="background:' + s[2] + ';opacity:' + (on || cur === 'before' ? 1 : .4) + '"></i><span' + (dark ? ' style="color:var(--night-muted)"' : '') + '>' + s[0] + (s[1] > 1 ? ' · ' + s[1] + ' wks' : '') + '</span></div>';
  }).join('') + (cur !== 'before' && cur !== 'done' ? '<b class="rsmark" style="left:' + pct.toFixed(1) + '%"></b>' : '') + '</div>';
}
function rsCraveBars(r, compact, dark) {   // every counted evening of the whole Reset, from day one: colour = what happened, height = craving
  var t = today(), end = rsEnd(r), days = [], landFrom = addDays(r.start, (r.noticeWeeks + r.resetWeeks) * 7), bud = rsBud(r);
  for (var k = r.start; k <= end; k = addDays(k, 1)) if (rsScope(r, k)) days.push(k);
  if (!days.length) return '';
  var C = { free: dark ? '#7FA58A' : '#3F6B4E', chosen: '#D6B062', rest: '#D6B062', drift: dark ? '#D9825B' : '#B5532E', tired: dark ? '#C9A08A' : '#D9A27F' }, H = compact ? [12, 24, 36] : [26, 54, 84];
  var bars = days.map(function (k, i) {
    var x = r.nights[k] || {}, fut = k > t, h = fut ? 6 : x.crave != null ? H[x.crave] : x.r ? H[1] : 8, c = fut ? (dark ? '#3E3833' : 'var(--line)') : C[x.r] || (dark ? '#5A534C' : '#CFC6BA');
    var gapL = i && k >= landFrom && days[i - 1] < landFrom;
    return '<span class="' + (k === t ? 'today' : '') + '"' + (gapL ? ' style="margin-left:10px"' : '') + (bud && !compact && !fut ? ' data-a="rsNight" data-day="' + k + '"' : '') + ' title="' + shortDate(k) + '"><i style="height:' + h + 'px;background:' + c + '"></i></span>';
  }).join('');
  return '<div class="rscrave' + (compact ? ' sm' : '') + '">' + bars + '</div>' +
    (compact ? '' : bud ? '<div class="rslegend"><span><i style="background:#3F6B4E"></i>TV-free</span><span><i style="background:#D6B062"></i>TV evening</span><span><i style="background:#B5532E"></i>Drifted</span><span><i style="background:#D9A27F"></i>Too tired</span><span class="muted">Taller = stronger craving · tap to change</span></div>' :
      '<div class="rslegend"><span><i style="background:#3F6B4E"></i>Screen-free</span><span><i style="background:#D6B062"></i>Chosen</span><span><i style="background:#B5532E"></i>Drifted</span><span class="muted">Taller = stronger craving</span></div>');
}
function rsLastCraveFree() {           // from the person's earlier data: when craving went quiet last time
  var e = S.earlier; return e && e.craveGoneDay ? e.craveGoneDay : null;
}
function rsCard() {
  var r = S.reset; if (!r) return '';
  var t = today(), P = rsPhase(r, t), x = r.nights[t] || {}, withN = (r.members || []).filter(function (p) { return p !== ROOT.current && ROOT.people[p]; }).map(function (p) { var pr = ROOT.profiles.filter(function (q) { return q.id === p; })[0]; return pr ? pr.name : ''; }).join(', ');
  if (P.ph === 'done') return '<button class="card rs-card done" data-a="go" data-to="resetDone"><span class="kicker moss">Reset · done</span><b class="rs-line">Your Reset is finished. See how it went.</b><span class="small muted">Then decide what stays.</span></button>';
  var needPlan = (P.ph === 'landing' && !r.plan[weekStart(t)]);
  var restBtn = P.ph === 'reset' && !rsBud(r) && rsScope(r, t) && r.rest > 0 && !x.tap && rsRestLeft(r, t) ? '<button class="btn sm ghost" data-a="rsRest">Use the rest evening</button>' : '';
  var lvl = r.level === 'cheer' ? '<span class="tiny muted">You\'re cheering ' + esc(withN) + ' on.</span>' : '';
  var invite = r.starter !== ROOT.current && !r.levelSet ? '<div class="col gap6" style="margin-top:4px"><span class="small">' + esc(starterName(r)) + ' started this Reset with you. How are you in?</span><div class="seg">' +
    [['all', 'All in'], ['free', 'TV-free evenings'], ['cheer', 'Cheering on']].map(function (y) { return '<button data-a="rsLevel" data-v="' + y[0] + '"' + (r.level === y[0] ? ' class="on"' : '') + '>' + y[1] + '</button>'; }).join('') + '</div></div>' : '';
  var plan = x.plan && rsScope(r, t) ? '<span class="rs-plan">' + icon('check', 16, '#3F6B4E', 2.4) + 'Tonight: ' + esc(x.plan) + (r.treat ? ' · ' + esc(r.treat) : '') + '</span>' : '';
  var ift = r.ifThen && rsScope(r, t) && P.ph !== 'notice' && P.ph !== 'before' ? '<span class="tiny muted">If ' + esc(lcFirst(r.ifWhen)) + ': ' + esc(lcFirst(r.ifThen)) + '.</span>' : '';
  return '<div class="card rs-card"><div class="between"><span class="kicker clay">' + rsKicker(r, t) + '</span>' + (withN ? '<span class="rs-with">With ' + esc(withN) + '</span>' : '') + '</div>' +
    '<b class="rs-line">' + rsTonight(r, t) + '</b>' + (rsBud(r) && P.ph === 'reset' && r.level !== 'cheer' ? rsStrip(r, t) + rsSigHtml(rsSignal(r, t), true) : '') + plan + ift + (rsBud(r) && P.ph === 'reset' ? '' : rsPhaseBar(r, t)) + lvl + invite +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:2px">' + (needPlan ? '<button class="btn sm moss" data-a="rsPlanOpen">Plan the week</button>' : '') + '<button class="btn sm" data-a="go" data-to="reset">Open</button>' + (rsScope(r, t) && r.level !== 'cheer' ? '<button class="btn sm ghost" data-a="rsIdeas" data-day="' + t + '">' + icon('dice', 18) + (x.plan ? 'Change tonight\'s idea' : 'Need an idea?') + '</button>' : '') + restBtn + '</div></div>';
}
function rsPastRow(day) {
  var x = S.reset.nights[day] || {};
  return '<div class="card rv-q"><div class="col gap4 rv-label"><span>Screens that evening</span><span class="tiny muted">' + rsKicker(S.reset, day) + '</span></div><div class="rv-choice grow">' +
    (rsBud(S.reset) ? [['free', 'TV-free'], ['chosen', 'TV evening'], ['drift', 'Drifted'], ['tired', 'Too tired']] : [['free', 'Screen-free'], ['chosen', 'Chosen'], ['drift', 'Drifted']]).map(function (o) { return '<button class="chip' + (x.tap === o[0] ? ' on' : '') + '" data-a="rsTap" data-v="' + o[0] + '" data-day="' + day + '">' + o[1] + '</button>'; }).join('') + '</div></div>';
}
function starterName(r) { var p = ROOT.profiles.filter(function (x) { return x.id === r.starter; })[0]; return p ? p.name : 'Someone'; }

SCREENS.reset = function () {
  var r = S.reset; if (!r) return SCREENS.today();
  var t = today(), ws = weekStart(t), scope = 0, free = 0;
  for (var i = 0; i < 7; i++) { var k = addDays(ws, i); if (k > t || !rsScope(r, k)) continue; scope++; if (r.nights[k] && r.nights[k].r === 'free') free++; }
  var drift = rsWeekNights(r, t, 'drift'), P = rsPhase(r, t);
  var rules = r.rules.filter(function (x) { return x.on; }), fr = r.friction || [];
  return '<div class="screen"><div class="head"><div style="display:flex;align-items:center;gap:14px"><button class="iconbtn" data-a="go" data-to="today" aria-label="Back" style="width:44px;height:44px;background:var(--chip2);border:none">' + icon('back', 20, '#24211D', 2) + '</button><div><div class="sub">' + rsKicker(r, t) + '</div><h1>Your Reset</h1></div></div>' +
    '<div style="display:flex;gap:8px">' + (!rsBud(r) && (P.ph === 'landing' || P.ph === 'reset') ? '<button class="btn" data-a="rsPlanOpen">Plan the week</button>' : '') + '<button class="btn clay" data-a="rsEdit">' + (rsLocked(r) && rsStarted(r) ? icon('lock', 18) : '') + 'Change the Reset</button></div></div>' +
    '<div class="row grow"><div class="card grow' + (rsBud(r) ? ' scroll' : '') + '" style="gap:14px">' +
    '<b style="font-size:26px;letter-spacing:-.4px;line-height:1.2">' + rsTonight(r, t) + '</b>' + (rsBud(r) && P.ph === 'reset' ? rsStrip(r, t) + rsSigHtml(rsSignal(r, t)) : rsPhaseBar(r, t)) +
    '<div class="between" style="margin-top:6px"><span style="font-weight:700">Every evening of your Reset</span><span class="tiny muted">' + shortDate(r.start) + ' – ' + shortDate(rsEnd(r)) + '</span></div>' + rsCraveBars(r) +
    (rsBud(r) && P.ph === 'reset' ? rsBudStats(r, t) : '<div class="rsstats mt-auto"><div><b>' + free + '<span> of ' + scope + '</span></b><span>screen-free this week</span></div><div><b>' + drift + '</b><span>drifted this week</span></div>' +
    (P.ph === 'reset' && r.rest ? '<div><b>' + rsRestLeft(r, t) + '</b><span>rest evening left</span></div>' : P.ph === 'landing' ? '<div><b>' + r.goal + '</b><span>your weekly goal</span></div>' : '') + '</div>') +
    (r.why ? '<div class="rswhy">“' + esc(r.why) + '”</div>' : '') + '</div>' +
    '<div class="col side scroll"><div class="card" style="gap:10px"><span class="kicker">The rules</span>' + (rules.length ? rules.map(function (x) { return '<span class="rsrule">' + icon('check', 16, '#B5532E', 2.4) + esc(x.t) + '</span>'; }).join('') : '<span class="small muted">No rules on. Add some under Change the Reset.</span>') +
    '<span class="tiny muted">' + (rsFreeNames(r) ? 'Free evenings: ' + rsFreeNames(r) + '.' : 'Every evening counts.') + ((r.offDates || []).length ? ' ' + plural(r.offDates.length, 'day off', 'days off') + '.' : '') + (rsBud(r) ? ' Counted: ' + rsCountedNames(r) + ', with ' + plural(r.rest, 'TV evening', 'TV evenings') + ' a week, picked on the night.' : r.rest ? ' ' + plural(r.rest, 'rest evening', 'rest evenings') + ' a week while resetting.' : '') + '</span>' + rsLockLine(r) + '</div>' +
    (r.ifThen ? '<div class="card" style="gap:6px"><span class="kicker">Your plan for the hard moment</span><span style="font-size:16px;line-height:1.4"><b>If</b> ' + esc(lcFirst(r.ifWhen)) + ',<br><b>then</b> ' + esc(lcFirst(r.ifThen)) + '.</span></div>' : '') +
    (fr.length ? '<div class="card" style="gap:8px"><span class="kicker">Make TV harder to reach</span>' + fr.map(function (x, i) { return '<button class="rsfric' + (x.done ? ' on' : '') + '" data-a="rsFricTog" data-i="' + i + '"><span>' + (x.done ? icon('check', 15, '#fff', 2.6) : '') + '</span>' + esc(x.t) + '</button>'; }).join('') + '</div>' : '') +
    '<div class="card" style="gap:10px"><span class="kicker">Tired? Your easy list</span>' + chipEditor('rs.easyLive') + '</div>' +
    '<div class="card" style="gap:10px"><span class="kicker">Things you do instead</span>' + chipEditor('rs.didLive') + '</div></div></div>' + nav('') + '</div>';
};
SCREENS.resetSetup = function (p) {
  var r = p.r, others = ROOT.profiles.filter(function (q) { return q.id !== ROOT.current; });
  function step(k, v) { return '<div class="stepper"><button data-a="rsSet" data-k="' + k + '" data-v="-1" aria-label="Fewer">−</button><b>' + v + '</b><button data-a="rsSet" data-k="' + k + '" data-v="1" aria-label="More">+</button></div>'; }
  function objChips(list, tog, rm, add, addLbl) {
    return '<div class="wrap echips">' + list.map(function (x, i) {
      return '<span class="echip' + (tog ? ' toggle' + (x.on ? ' on' : '') : '') + '">' + (tog ? '<button class="etog" data-a="' + tog + '" data-i="' + i + '" aria-pressed="' + !!x.on + '">' + (x.on ? icon('check', 15, '#fff', 2.6) : '') + esc(x.t) + '</button>' : esc(x.t)) + '<button data-a="' + rm + '" data-i="' + i + '" aria-label="Remove ' + esc(x.t) + '">×</button></span>';
    }).join('') + '<button class="chip add" data-a="' + add + '">+ ' + addLbl + '</button></div>';
  }
  function pickOne(opts, cur, action, own) {
    var all = opts.slice(); if (cur && all.indexOf(cur) < 0) all.push(cur);
    return '<div class="wrap" style="gap:8px">' + all.map(function (o) { return '<button class="chip' + (o === cur ? ' on' : '') + '" data-a="' + action + '" data-v="' + esc(o) + '">' + esc(o) + '</button>'; }).join('') + '<button class="chip add" data-a="' + own + '">+ Your own</button></div>';
  }
  var withId = (r.members || []).filter(function (x) { return x !== ROOT.current; })[0] || '';
  var nextMon = (function () { var t = today(), wd = weekday(t); return wd === 0 ? t : addDays(t, 7 - wd); })();
  var end = rsEnd(r), xmas = [];
  ['12-24', '12-25', '12-26', '12-31', '01-01'].forEach(function (md) { [r.start.slice(0, 4), String(+r.start.slice(0, 4) + 1)].forEach(function (y) { var k = y + '-' + md; if (k >= r.start && k <= end && rsFree(r).indexOf(weekday(k)) < 0 && (r.offDates || []).indexOf(k) < 0) xmas.push(k); }); });
  var cands = p.edit ? [] : rsTvHabits();
  var restIds = p.restIds || (p.restIds = cands.map(function (h) { return h.id; }));
  var bud = rsBud(r), started = p.edit && rsStarted(S.reset);
  function sopt(v, t, d) { var on = (v === 'budget') === bud; return '<button class="' + (on ? 'on' : '') + '" data-a="rsStyle" data-v="' + v + '"><b>' + t + '</b><span>' + d + '</span></button>'; }
  var styleCard = '<div class="card" style="gap:10px"><span class="kicker">How should it run?</span><div class="rsstyle">' + sopt('step', 'Step down', 'Strict weeks first, then land on your goal with a planned week.') + sopt('budget', 'Weekly allowance', 'A few TV evenings a week, used when you want. No planning ahead.') + '</div></div>';
  var lockNote = started ? '<div class="card rslock">' + icon('lock', 22) + '<span><b>A running Reset can be changed once.</b> Saving uses that change, and then it\'s locked. Every evening you\'ve logged is kept.</span></div>' : '';
  var budGoal = '<div class="between" style="gap:12px"><b style="font-size:19px;line-height:1.3"><span style="color:var(--clay)">' + rsTvTxt(r.rest) + '</span> a week, picked on the night</b>' + step('rest', r.rest) + '</div><span class="small muted" style="line-height:1.45">So at least ' + rsGoalFor(r) + ' of the ' + rsCountN(r) + ' counted evenings (' + rsCountedNames(r) + ') are TV-free. Nothing to plan ahead. Past the allowance, an evening is logged as drifted or too tired.</span>';
  var base = '<div class="seg" style="flex-wrap:wrap">' + [0, 1, 2, 3, 4, 5].map(function (n) { return '<button data-a="rsBase" data-v="' + n + '"' + (r.baseline === n ? ' class="on"' : '') + '>' + (n === 5 ? '5+' : n) + '</button>'; }).join('') + '</div>';
  return '<div class="screen"><div class="head"><div style="display:flex;align-items:center;gap:14px"><button class="iconbtn" data-a="go" data-to="' + (p.edit ? 'reset' : 'habits') + '" aria-label="Back" style="width:44px;height:44px;background:var(--chip2);border:none">' + icon('back', 20, '#24211D', 2) + '</button><div><div class="sub">For the harder habits</div><h1>' + (p.edit ? 'Change the Reset' : 'Start a Reset') + '</h1></div></div>' +
    '<span class="small muted" style="max-width:340px;text-align:right">Go further than your goal for a few weeks, then land on the goal on purpose.</span></div>' +
    '<div class="row grow"><div class="col grow scroll" style="gap:12px">' +
    lockNote + styleCard + '<div class="card" style="gap:10px"><span class="kicker">' + (bud ? '1 · The allowance' : '1 · What should still be true in three months?') + '</span>' + (bud ? budGoal : '<div class="between" style="gap:12px"><b style="font-size:19px;line-height:1.3">At least <span style="color:var(--clay)">' + r.goal + '</span> TV-free evenings, every week</b>' + step('goal', r.goal) + '</div>') +
    '<div class="between" style="gap:12px;flex-wrap:wrap"><span class="small">Before this, TV-free evenings in a normal week</span>' + base + '</div></div>' +
    '<div class="card" style="gap:10px"><span class="kicker">' + (bud ? '2 · The rules on TV-free evenings' : '2 · The rules while resetting') + '</span><span class="tiny muted">Tap to switch a rule on or off. Remove any, add your own.</span>' + objChips(r.rules, 'rsRule', 'rsRuleRm', 'rsRuleAdd', 'Add a rule') +
    '<div class="col gap6"><span class="small" style="font-weight:600">' + (bud ? 'Free evenings, outside the count' : 'Free evenings, TV allowed') + '</span><div class="seg" style="align-self:flex-start">' + WD.map(function (w, i) { return '<button data-a="rsFreeDay" data-v="' + i + '"' + (rsFree(r).indexOf(i) >= 0 ? ' class="on"' : '') + '>' + w.slice(0, 3) + '</button>'; }).join('') + '</div><span class="tiny muted">' + (rsFree(r).length ? 'These evenings don\'t count. Planned film nights are fine.' : 'No free evenings: every evening counts.') + '</span></div>' +
    '<div class="col gap6"><span class="small" style="font-weight:600">Days off</span><span class="tiny muted">Holidays and special evenings that don\'t count.</span><div class="wrap echips">' + (r.offDates || []).map(function (k, i) { return '<span class="echip">' + WD[weekday(k)].slice(0, 3) + ' ' + shortDate(k) + '<button data-a="rsOffRm" data-i="' + i + '" aria-label="Remove ' + shortDate(k) + '">×</button></span>'; }).join('') +
    (xmas.length ? '<button class="chip add" data-a="rsXmas" data-v="' + xmas.join(',') + '">+ Christmas and New Year</button>' : '') + '<button class="chip add" data-a="rsOffAdd">+ Add a date</button></div></div></div>' +
    '<div class="card" style="gap:10px"><span class="kicker">3 · Your plan for the hard moment</span><span class="tiny muted">Decided now, so you don\'t have to decide when you\'re tired.</span><span class="small" style="font-weight:700">If…</span>' + pickOne(RS_WHEN, r.ifWhen, 'rsIfWhen', 'rsIfWhenOwn') + '<span class="small" style="font-weight:700">then I…</span>' + pickOne(RS_THEN.concat(r.easy.slice(0, 2)), r.ifThen, 'rsIfThen', 'rsIfThenOwn') + '</div>' +
    '<div class="card" style="gap:10px"><span class="kicker">4 · Make TV harder to reach</span><span class="tiny muted">Do these on day one. A little effort in the way beats willpower.</span>' + objChips(r.friction || [], null, 'rsFricRm', 'rsFricAdd', 'Add your own') + '</div>' +
    '<div class="card" style="gap:10px"><span class="kicker">5 · Your why, and a treat</span><input class="input" data-rsf="why" value="' + esc(r.why) + '" placeholder="Why does this matter? Shown when you drift." maxlength="120"><input class="input" data-rsf="treat" value="' + esc(r.treat || '') + '" placeholder="A treat only for screen-free evenings, e.g. the good tea" maxlength="60"></div>' +
    '<div class="card" style="gap:10px"><span class="kicker">6 · Tired evenings: your easy list</span><span class="tiny muted">Pick for me leans on these late in the evening.</span>' + chipEditor('rs.easy') + '</div></div>' +
    '<div class="col side scroll" style="width:360px;gap:12px"><div class="card" style="gap:12px"><span class="kicker">How it runs · ' + plural(r.noticeWeeks + r.resetWeeks + r.landWeeks, 'week', 'weeks') + '</span>' + rsPhaseBar(r, addDays(r.start, -1)) +
    '<span class="tiny muted">' + shortDate(r.start) + ' – ' + shortDate(end) + '</span>' +
    (bud ? '<div class="between"><span class="small">Weeks</span>' + step('resetWeeks', r.resetWeeks) + '</div><span class="tiny muted" style="line-height:1.45">Then a summary of your evenings, with a suggestion for what to do next.</span></div>' :
    '<div class="between"><span class="small">Notice week first</span><div class="seg"><button data-a="rsNotice" data-v="1"' + (r.noticeWeeks ? ' class="on"' : '') + '>Yes</button><button data-a="rsNotice" data-v="0"' + (r.noticeWeeks ? '' : ' class="on"') + '>Skip</button></div></div>' +
    '<div class="between"><span class="small">Reset weeks</span>' + step('resetWeeks', r.resetWeeks) + '</div>' +
    '<div class="between"><span class="small">Landing weeks</span>' + step('landWeeks', r.landWeeks) + '</div>' +
    '<div class="between"><span class="small">Rest evenings a week<br><span class="tiny muted">Decided ahead, never a drift</span></span>' + step('rest', r.rest) + '</div></div>') +
    (cands.length ? '<div class="card" style="gap:10px"><span class="kicker">Habits that overlap</span><span class="tiny muted">They rest while the Reset runs, so nothing is asked twice. They come back at the end with your new goal.</span>' + cands.map(function (h) { var on = restIds.indexOf(h.id) >= 0; return '<button class="chip' + (on ? ' on' : '') + '" data-a="rsRestHab" data-v="' + h.id + '" style="align-self:flex-start">' + (on ? icon('check', 15, '#8E3F21', 2.6) : '') + 'Rest “' + esc(h.name) + '”</button>'; }).join('') + '</div>' : '') +
    (others.length && !p.edit ? '<div class="card" style="gap:10px"><span class="kicker">Who\'s in</span><div class="seg" style="flex-wrap:wrap"><button data-a="rsWith" data-v=""' + (withId ? '' : ' class="on"') + '>Just me</button>' + others.map(function (q) { return '<button data-a="rsWith" data-v="' + q.id + '"' + (withId === q.id ? ' class="on"' : '') + '>With ' + esc(q.name) + '</button>'; }).join('') + '</div>' +
      (withId ? '<span class="tiny muted">It shows up on their profile too, and they pick their own level: all in, TV-free evenings, or cheering you on.</span>' : '') + '</div>' : '') +
    (p.edit ? '' : '<div class="card" style="gap:10px"><span class="kicker">Start</span><div class="seg"><button data-a="rsStart" data-v="' + nextMon + '"' + (r.start === nextMon ? ' class="on"' : '') + '>' + (nextMon === today() ? 'Today, Monday' : 'Monday ' + shortDate(nextMon)) + '</button>' + (nextMon !== today() ? '<button data-a="rsStart" data-v="' + today() + '"' + (r.start === today() ? ' class="on"' : '') + '>Today</button>' : '') + '</div></div>') +
    '<button class="btn lg clay" data-a="rsSave">' + (p.edit ? 'Save changes' : 'Start the Reset') + '</button>' + (p.edit ? '<button class="btn ghost" data-a="rsEndAsk">End the Reset early…</button>' : '') + '</div></div></div>';
};
function rsTvHabits() { return active().filter(function (h) { return h.icon === 'tv' || /\btv\b|screen/i.test(h.name); }); }
SCREENS.resetPlan = function (p) {
  var r = S.reset; if (!r) return SCREENS.today();
  var ws = p.ws, draft = p.plan || (p.plan = JSON.parse(JSON.stringify(r.plan[ws] || rsDefaultPlan(r, ws)))), free = 0, scope = 0, t = today();
  var tiles = '';
  for (var i = 0; i < 7; i++) {
    var k = addDays(ws, i), inS = rsScope(r, k), v = draft[k], past = k < t;
    if (inS) { scope++; if (v === 'free') free++; }
    tiles += !inS ? '<div class="pt wk"><b>' + WD[i].slice(0, 3) + '</b><span>Free evening</span></div>'
      : '<button class="pt ' + (v === 'free' ? 'free' : 'tv') + (past ? ' past' : '') + '" data-a="rsPlanTog" data-k="' + k + '"' + (past ? ' disabled' : '') + '><b>' + WD[i].slice(0, 3) + '</b>' + icon(v === 'free' ? 'tvoff' : 'screen', 22) + '<span>' + (v === 'free' ? 'TV-free' : 'Screen evening') + '</span></button>';
  }
  var last = r.plan[addDays(ws, -7)];
  return '<div class="screen"><div class="head"><div><div class="sub">' + rsKicker(r, ws < t ? t : ws) + ' · week of ' + shortDate(ws) + '</div><h1>Pick this week\'s screen evenings</h1></div><span class="small muted" style="max-width:300px;text-align:right">Tap a day to switch it. Screens are a plan now, not a default.</span></div>' +
    '<div class="ptiles">' + tiles + '</div>' +
    '<div class="row grow"><div class="card grow" style="gap:8px"><span class="kicker">Your goal</span><div style="display:flex;align-items:baseline;gap:10px"><span style="font-size:40px;font-weight:300;color:' + (free >= r.goal ? 'var(--moss)' : 'var(--clay)') + '">' + free + '</span><b style="font-size:17px">TV-free evenings planned</b></div><span class="small muted">' + (free >= r.goal ? 'Goal: at least ' + r.goal + '.' + (free > r.goal ? ' One to spare.' : '') : 'Goal: at least ' + r.goal + '. Switch ' + (r.goal - free) + ' more to TV-free.') + '</span></div>' +
    '<div class="card grow" style="gap:8px"><span class="kicker">The landing rule</span><span class="small" style="line-height:1.5;color:var(--ink2)">A screen on an unplanned evening counts as drifted. Two drifts in a week, and the next three evenings go back to Reset rules.</span></div></div>' +
    '<div style="display:flex;gap:12px;align-items:center"><button class="btn lg moss" data-a="rsPlanSave">Save the week</button>' + (last ? '<button class="btn lg ghost" data-a="rsPlanSame">Same as last week</button>' : '') + '<button class="btn ghost" data-a="go" data-to="today" style="margin-left:auto">Later</button></div></div>';
};

function rsStats(r, from, to) {
  var days = [], k, s = { free: 0, drift: 0, crave: [], mood: [], closed: [] };
  for (k = from; k <= to; k = addDays(k, 1)) if (rsScope(r, k)) days.push(k);
  days.forEach(function (d) {
    var x = r.nights[d], c = S.checkins[d];
    if (x && x.r === 'free') s.free++; if (x && x.r === 'drift') s.drift++;
    if (x && x.crave != null) s.crave.push(x.crave);
    if (c && c.mood != null) s.mood.push(c.mood); if (c && c.closedAt != null) s.closed.push(c.closedAt);
  });
  var wks = Math.max(1, (daysBetween(from, to) + 1) / 7);
  function avg(a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : null; }
  var cr = avg(s.crave), cl = avg(s.closed);
  return { free: round1(s.free / wks), drift: round1(s.drift / wks), crave: cr == null ? '—' : cr < 0.5 ? 'mostly none' : cr < 1.3 ? 'some' : 'strong most nights', mood: avg(s.mood) == null ? '—' : round1(avg(s.mood)), closed: cl == null ? '—' : pad(Math.floor(cl / 60) % 24) + ':' + pad(Math.round(cl % 60)), any: s.crave.length + s.free + s.drift };
}
function rsTomorrowHtml(t) {           // in Close the day: decide tomorrow evening tonight, while you're not tired
  var r = S.reset; if (!r || r.level === 'cheer') return '';
  var tm = addDays(t, 1), P = rsPhase(r, tm); if (P.ph === 'done') return '';
  var x = r.nights[tm] || {}, inS = rsScope(r, tm), tvPlanned = P.ph === 'landing' && !rsStrict(r, tm) && rsPlanned(r, tm) === 'tv';
  var fr = (r.friction || []).map(function (y, i) { return y.done ? '' : '<button class="chip" data-a="rsFricTog" data-i="' + i + '">' + esc(y.t) + '</button>'; }).join('');
  var pick = inS && !tvPlanned && P.ph !== 'notice' ? '<span class="small" style="font-weight:700">' + (rsBud(r) ? 'If tomorrow is TV-free, what will you do?' : 'What will you do tomorrow evening?') + '</span><div class="wrap" style="gap:8px">' + rsOptions(r).map(function (o) { return '<button class="chip' + (x.plan === o ? ' on' : '') + '" data-a="rsPlanPick" data-day="' + tm + '" data-v="' + esc(o) + '">' + esc(o) + '</button>'; }).join('') +
    '<button class="chip add" data-a="rsPickFor" data-day="' + tm + '">' + icon('dice', 16) + 'Pick for me</button><button class="chip add" data-a="rsIdeas" data-day="' + tm + '" data-lib="1">More ideas</button></div>' : '';
  return '<div class="card rstm"><div class="between"><span class="kicker clay">Tomorrow evening · ' + rsKicker(r, tm) + '</span>' + (r.treat && pick ? '<span class="tiny muted">Treat: ' + esc(r.treat) + '</span>' : '') + '</div>' +
    '<b style="font-size:19px">' + rsWord(rsTonight(r, tm), tm) + '</b>' + pick +
    (r.ifThen && inS && !tvPlanned && P.ph !== 'notice' && P.ph !== 'before' ? '<span class="small muted">If ' + esc(lcFirst(r.ifWhen)) + ': ' + esc(lcFirst(r.ifThen)) + '.</span>' : '') +
    (fr && (P.ph === 'before' || P.ph === 'reset' || P.ph === 'notice') ? '<span class="small" style="font-weight:700;margin-top:4px">Make TV harder to reach · tap when done</span><div class="wrap" style="gap:8px">' + fr + '</div>' : '') + '</div>';
}
function rsWeekRecap(t) {                // Sunday: the week that was, and the week ahead
  var ws = weekStart(t), lws = addDays(ws, -7), out = '', r = S.reset;
  function moodAvg(from) { var a = []; for (var i = 0; i < 7; i++) { var c = S.checkins[addDays(from, i)]; if (c && c.mood != null) a.push(c.mood); } return a.length ? round1(a.reduce(function (x, y) { return x + y; }, 0) / a.length) : null; }
  var m = moodAvg(ws), lm = moodAvg(lws), hs = active();
  var left = '<div class="card dkcard col" style="gap:10px;flex:1"><span class="kicker" style="color:var(--night-muted)">This week</span>' +
    hs.map(function (h) { var c = weekCount(h.id, ws), n = goalN(h); return '<div class="between"><span>' + esc(h.name) + '</span><b style="color:' + (c >= n ? '#9DB8A4' : 'var(--night-ink)') + '">' + c + ' of ' + n + '</b></div>'; }).join('');
  if (r && r.level !== 'cheer' && rsPhase(r, ws).ph !== 'before') {
    var sc = 0, fr = 0, dr = 0, ti = 0, rsN = 0, cr = [];
    for (var i = 0; i < 7; i++) { var k = addDays(ws, i); if (!rsScope(r, k)) continue; sc++; var x = r.nights[k] || {}; if (x.r === 'free') fr++; if (x.r === 'drift') dr++; if (x.r === 'tired') ti++; if (x.r === 'rest') rsN++; if (x.crave != null) cr.push(x.crave); }
    var ca = cr.length ? cr.reduce(function (a, b) { return a + b; }, 0) / cr.length : null;
    left += (rsBud(r) ? '<div class="between"><span>TV-free evenings</span><b>' + fr + ' of ' + Math.max(0, sc - r.rest) + '</b></div>' : '<div class="between"><span>Screen-free evenings</span><b>' + fr + ' of ' + sc + '</b></div>') + (rsBud(r) ? '<div class="between"><span>TV evenings used</span><b>' + rsN + ' of ' + r.rest + '</b></div>' : '') + '<div class="between"><span>Drifted</span><b>' + dr + '</b></div>' + (ti ? '<div class="between"><span>Too tired</span><b>' + ti + '</b></div>' : '') + (ca != null ? '<div class="between"><span>Craving</span><b>' + (ca < 0.5 ? 'mostly none' : ca < 1.3 ? 'some' : 'strong') + '</b></div>' : '');
  }
  left += m != null ? '<div class="between"><span>Mood</span><b>' + m + (lm != null ? ' <span style="font-weight:500;color:var(--night-muted)">(' + (m >= lm ? 'up from ' : 'down from ') + lm + ')</span>' : '') + '</b></div>' : '';
  left += '</div>';
  var right = '';
  if (r && r.level !== 'cheer') {
    var nws = addDays(ws, 7), P = rsPhase(r, nws);
    if (P.ph === 'landing') {
      var plan = r.plan[nws] || rsDefaultPlan(r, nws), f = 0, tiles = '';
      for (var j = 0; j < 7; j++) { var d = addDays(nws, j), inS = rsScope(r, d), v = plan[d]; if (inS && v === 'free') f++;
        tiles += inS ? '<button class="pt sm ' + (v === 'free' ? 'free' : 'tv') + '" data-a="rsWeekTog" data-k="' + d + '"><b>' + WD[j].slice(0, 3) + '</b>' + icon(v === 'free' ? 'tvoff' : 'screen', 18) + '</button>' : '<div class="pt sm wk"><b>' + WD[j].slice(0, 3) + '</b><span>Free</span></div>'; }
      right = '<div class="card dkcard col" style="gap:10px;flex:1.3"><span class="kicker" style="color:var(--night-muted)">Next week · ' + rsKicker(r, nws) + '</span><span class="small" style="color:var(--night-ink)">Tap to choose your screen evenings. ' + f + ' TV-free planned, goal ' + r.goal + '.</span><div class="ptiles sm">' + tiles + '</div></div>';
    } else if (P.ph === 'reset' || P.ph === 'notice') right = '<div class="card dkcard col" style="gap:8px;flex:1.3"><span class="kicker" style="color:var(--night-muted)">Next week · ' + rsKicker(r, nws) + '</span><b style="font-size:18px">' + (P.ph === 'reset' ? (rsBud(r) ? rsTvTxt(r.rest).charAt(0).toUpperCase() + rsTvTxt(r.rest).slice(1) + ' to use, ' + rsCountedNames(r) + '. Pick them on the night.' : 'Every counted evening is screen-free' + (r.rest ? ', with ' + plural(r.rest, 'rest evening', 'rest evenings') + ' to choose ahead.' : '.')) : 'Live as usual, one tap a night.') + '</b>' + rsCraveBars(r, true, true) + rsSigHtml(rsSignal(r, t)) + '</div>';
    else if (P.ph === 'done') right = '<div class="card dkcard col" style="gap:8px;flex:1.3"><span class="kicker" style="color:var(--night-muted)">Your Reset is finished</span><b style="font-size:18px">See how it went on Today, then decide what stays.</b></div>';
  }
  return '<div class="row grow" style="min-height:0">' + left + right + '</div>';
}
function rsWeekRow(ws, cols) {           // the Reset as a row on the Week screen
  var r = S.reset; if (!r || r.level === 'cheer') return '';
  var t = today(), cells = '', planned = 0, any = false;
  for (var i = 0; i < 7; i++) {
    var k = addDays(ws, i), P = rsPhase(r, k), x = r.nights[k] || {}, inS = rsScope(r, k), past = k < t;
    if (P.ph === 'before' || P.ph === 'done') { cells += '<span></span>'; continue; }
    any = true;
    if (!inS) { cells += '<span class="pcell rsc free">' + ((r.offDates || []).indexOf(k) >= 0 ? 'Day off' : isAway(k) ? 'Away' : 'Free') + '</span>'; continue; }
    if (x.r) { cells += '<span class="pcell rsc n' + x.r + '">' + (rsBud(r) ? { free: 'TV-free', drift: 'Drifted', rest: 'TV', chosen: 'TV', tired: 'Too tired' } : { free: 'Kept', drift: 'Drifted', rest: 'Rest', chosen: 'Chosen', tired: 'Too tired' })[x.r] + '</span>'; continue; }
    if (rsBud(r)) { cells += '<span class="pcell rsc open' + (past ? ' past' : '') + '">' + (past ? 'Not logged' : k === t ? 'Tonight' : '') + '</span>'; continue; }
    if (P.ph === 'landing' && !rsStrict(r, k)) {
      var v = (r.plan[ws] || rsDefaultPlan(r, ws))[k]; if (v === 'free') planned++;
      cells += '<button class="pcell rsc ' + (v === 'free' ? 'plfree' : 'pltv') + (past ? ' past' : '') + '" data-a="rsWeekTog" data-k="' + k + '"' + (past ? ' disabled' : '') + '>' + (v === 'free' ? 'TV-free' : 'Screen') + '</button>';
    } else { planned++; cells += '<span class="pcell rsc plfree' + (past ? ' past' : '') + '">TV-free</span>'; }
  }
  if (!any) return '';
  return '<div style="height:1px;background:var(--line)"></div><div class="pgrid" style="grid-template-columns:' + cols + '"><div class="col gap4"><span style="font-size:17px;font-weight:600">Reset</span><span class="tiny" style="font-weight:600;color:var(--clay)">' + (rsBud(r) ? (function () { var w = rsWeekSum(r, ws); return w.free + ' TV-free · ' + Math.max(0, r.rest - w.rest) + ' TV left'; })() : rsPhase(r, ws).ph === 'landing' || rsPhase(r, addDays(ws, 6)).ph === 'landing' ? planned + ' TV-free · goal ' + r.goal : rsKicker(r, ws < t ? t : ws)) + '</span></div>' + cells + '</div>';
}
function rsProgressCard() {              // Progress: screen-free evenings per week since the start
  var r = S.reset; if (!r) return '';
  var t = today(), ws0 = weekStart(r.start), nW = Math.min(8, daysBetween(ws0, weekStart(t)) / 7 + 1), bars = '', labels = '', total = 0, maxV = 5;
  var weeks = [];
  for (var w = 0; w < nW; w++) {
    var ws = addDays(ws0, 7 * w), f = 0, sc = 0;
    for (var i = 0; i < 7; i++) { var k = addDays(ws, i); if (k > t || k < r.start || !rsScope(r, k)) continue; sc++; var x = r.nights[k]; if (x && x.r === 'free') f++; }
    weeks.push({ ws: ws, f: f, sc: sc }); total += f; if (sc > maxV) maxV = sc;
  }
  weeks.forEach(function (x, i) {
    var cur = i === weeks.length - 1;
    bars += '<div title="' + x.f + ' of ' + x.sc + '" style="flex:1;max-width:56px;height:' + Math.max(3, Math.round(x.f / maxV * 100)) + '%;border-radius:8px 8px 0 0;background:#3F6B4E' + (cur ? ';opacity:.6' : '') + '"></div>';
    labels += '<span style="flex:1;max-width:56px;text-align:center;white-space:nowrap">' + (cur ? 'Now' : shortDate(x.ws)) + '</span>';
  });
  return '<div class="card grow" style="gap:12px"><span class="kicker">Reset · screen-free a week</span><div style="display:flex;align-items:baseline;gap:10px"><span style="font-size:42px;font-weight:700;letter-spacing:-1px;color:#3F6B4E">' + total + '</span><span class="small muted">so far · ' + rsKicker(r, t).toLowerCase() + '</span></div>' +
    '<div style="flex:1;position:relative;display:flex;align-items:flex-end;gap:10px;border-bottom:1px solid #E2DACF;min-height:80px"><div style="position:absolute;left:0;right:0;bottom:' + Math.round(r.goal / maxV * 100) + '%;border-top:1.5px dashed #C9BDAE"></div><span class="tiny muted" style="position:absolute;right:0;bottom:calc(' + Math.round(r.goal / maxV * 100) + '% + 4px)">goal ' + r.goal + '</span>' + bars + '</div>' +
    '<div class="tiny muted" style="display:flex;gap:10px">' + labels + '</div><span class="small" style="font-weight:700">Every evening, with craving</span>' + rsCraveBars(r, true) + '</div>';
}
SCREENS.resetDone = function (p) {
  var r = S.reset; if (!r) return SCREENS.today();
  if (rsBud(r)) return rsDoneBud(p);
  var n = r.noticeWeeks * 7, rs = n + r.resetWeeks * 7, landFrom = addDays(r.start, rs), landTo = rsEnd(r);
  var before = n ? rsStats(r, r.start, addDays(r.start, n - 1)) : null, after = rsStats(r, landFrom, landTo);
  var held = 0;
  for (var w = 0; w < r.landWeeks; w++) { var f = 0; for (var i = 0; i < 7; i++) { var k = addDays(landFrom, w * 7 + i), x = r.nights[k]; if (x && x.r === 'free' && rsScope(r, k)) f++; } if (f >= r.goal) held++; }
  var keep = p.keep || (p.keep = []);
  var counts = {}; Object.keys(r.nights).forEach(function (k) { (r.nights[k].did || []).forEach(function (d) { counts[d] = (counts[d] || 0) + 1; }); });
  var cands = r.rules.filter(function (x) { return x.on && !/^no (tv|youtube)/i.test(x.t); }).map(function (x) { return x.t; }).concat(Object.keys(counts).filter(function (d) { return counts[d] >= 3; }).sort(function (a, b) { return counts[b] - counts[a]; }));
  function row(l, a, b) { return '<div class="rsrow"><span>' + l + '</span><span class="muted">' + a + '</span><b>' + b + '</b></div>'; }
  var good = held >= Math.ceil(r.landWeeks / 2), bFree = before ? before.free + ' a week' : r.baseline != null ? (r.baseline === 5 ? '5+' : r.baseline) + ' a week' : '—';
  return '<div class="screen"><div class="head"><div><div class="sub">Reset · ' + plural(rsLen(r) / 7, 'week', 'weeks') + ' · done</div><h1>' + (good ? 'It landed. ' : 'Not quite yet. ') + 'Your goal held ' + held + ' of ' + r.landWeeks + ' weeks.</h1></div></div>' +
    '<div class="row grow"><div class="card grow" style="gap:0"><div class="rsrow head"><span></span><span class="kicker">Before</span><span class="kicker moss">Landing weeks</span></div>' +
    row('TV-free evenings', bFree, after.free + ' a week') + row('Drifted into a screen', before ? before.drift + ' a week' : '—', after.drift + ' a week') + row('Screen craving', before ? before.crave : '—', after.crave) + row('Mood, average', before ? before.mood : '—', after.mood) + row('Closed the day by', before ? before.closed : '—', after.closed) +
    '<span class="small" style="font-weight:700;margin-top:14px">Every evening of the Reset</span>' + rsCraveBars(r) +
    '<span class="tiny muted" style="margin-top:8px">From your own nights. Patterns, not proof.</span></div>' +
    '<div class="col side scroll" style="width:380px"><div class="card" style="gap:10px"><span class="kicker">Did anything else stick?</span><span class="small muted">Tick what you want to keep. Each becomes an extra, just a tick.</span><div class="wrap">' +
    (cands.length ? cands.map(function (c) { var on = keep.indexOf(c) >= 0; return '<button class="chip' + (on ? ' on moss' : '') + '" data-a="rsKeepTog" data-v="' + esc(c) + '">' + (on ? icon('check', 15, '#fff', 2.6) : '') + esc(c) + '</button>'; }).join('') : '<span class="small muted">Nothing tracked often enough yet.</span>') + '</div></div>' +
    '<div class="card" style="gap:10px"><span class="kicker">What now?</span><button class="btn moss" data-a="rsFinish" data-v="keep">Keep it: ' + r.goal + ' TV-free evenings a week</button><div style="display:flex;gap:8px"><button class="btn grow" data-a="rsFinish" data-v="raise">Raise to ' + (r.goal + 1) + '</button><button class="btn grow" data-a="rsFinish" data-v="again">Go again</button></div><button class="btn ghost" data-a="rsFinish" data-v="end">Just end it</button></div></div></div></div>';
};
function rsTvTxt(n) { return n ? plural(n, 'TV evening', 'TV evenings') : 'no TV evenings'; }
function rsBudStats(r, t) {
  var w = rsWeekSum(r, t), left = rsTvLeft(r, t);
  return '<div class="rsstats mt-auto"><div><b>' + w.free + '<span> of ' + w.need + '</span></b><span>TV-free this week, the goal</span></div><div><b>' + left + '<span> of ' + r.rest + '</span></b><span>TV evenings left</span></div><div><b>' + (w.drift + w.tired) + '</b><span>past the allowance' + (w.tired ? ' · ' + w.tired + ' too tired' : '') + '</span></div></div>';
}
function rsLockLine(r) {
  if (!rsStarted(r) || rsPhase(r, today()).ph === 'done') return '';
  return '<span class="tiny rslockline">' + (rsLocked(r) ? icon('lock', 14) + 'Changed once on ' + shortDate(r.changedOn) + '. Locked now.' : 'You can change it once while it runs.') + '</span>';
}
function rsStepBodyBud(p, day) {        // tonight, for the weekly allowance
  var r = S.reset, x = r.nights[day] || {}, tap = x.tap, cls = x.r, lf = rsRestLeft(r, day), wk = rsWeekSum(r, day), out = lf <= 0, when = day === today() ? 'tonight' : 'that evening';
  function big(v, ic, title, sub) { return '<button class="rsbig' + (tap === v ? ' on' : '') + '" data-a="rsTap" data-v="' + v + '" data-day="' + day + '">' + icon(ic, 24) + '<span><b>' + title + '</b><span>' + sub + '</span></span></button>'; }
  function seg(key, act, opts) { return '<div class="scale">' + opts.map(function (o, i) { return '<button' + (x[key] === i ? ' class="on"' : '') + ' data-a="' + act + '" data-v="' + i + '" data-day="' + day + '">' + o + '</button>'; }).join('') + '</div>'; }
  var bigs = big('free', 'tvoff', 'TV-free', 'Counts toward ' + wk.need + ' this week') +
    (!out || tap === 'chosen' ? big('chosen', 'screen', 'TV evening', out ? 'None left: counts as drifted' : 'Uses 1 of ' + r.rest + ' · ' + (lf - 1) + ' left after') : '') +
    (out || tap === 'drift' ? big('drift', 'screen', 'Drifted into it', out ? 'The TV evenings were used up' : 'It just happened') : '') +
    (out || tap === 'tired' ? big('tired', 'moon', 'Too tired tonight', 'An out when you need it. Counts against the week.') : '');
  var left = '<div class="col gap8"><b style="font-size:17px">Screen craving ' + when + '</b>' + seg('crave', 'rsCrave', ['None', 'Some', 'Strong']) + '</div>';
  if (tap) left += '<div class="col gap8"><b style="font-size:17px">How was the evening, really?</b>' + seg('felt', 'rsFelt', ['Flat', 'OK', 'Good']) + '</div>';
  var opts = r.did.slice(); if (x.plan && opts.indexOf(x.plan) < 0) opts.unshift(x.plan);
  if (tap === 'free' || !tap) left += '<div class="col gap8"><b style="font-size:17px">What did you do instead?</b><div class="wrap" style="gap:8px">' + opts.map(function (d) { var on = (x.did || []).indexOf(d) >= 0; return '<button class="chip dkc' + (on ? ' on' : '') + '" data-a="rsDid" data-v="' + esc(d) + '" data-day="' + day + '">' + esc(d) + '</button>'; }).join('') + '<button class="chip add dk" data-a="listAdd" data-l="rs.didLive">+ Add</button></div></div>';
  if (tap === 'drift' || tap === 'tired' || cls === 'drift') left += '<div class="col gap8"><b style="font-size:17px">What pulled you in?</b><div class="wrap" style="gap:8px">' + r.pulls.map(function (d) { var on = (x.pull || []).indexOf(d) >= 0; return '<button class="chip dkc' + (on ? ' on' : '') + '" data-a="rsPull" data-v="' + esc(d) + '" data-day="' + day + '">' + esc(d) + '</button>'; }).join('') + '<button class="chip add dk" data-a="listAdd" data-l="rs.pullsLive">+ Add</button></div></div>';
  var rules = r.rules.filter(function (y) { return y.on && !/^no (tv|youtube)/i.test(y.t); });
  if (tap && rules.length) left += '<div class="col gap8"><b style="font-size:17px">Kept ' + when + '</b><div class="wrap" style="gap:8px">' + rules.map(function (y) { var on = (x.kept || []).indexOf(y.t) >= 0; return '<button class="chip dkc' + (on ? ' on' : '') + '" data-a="rsKept" data-v="' + esc(y.t) + '" data-day="' + day + '">' + esc(y.t) + '</button>'; }).join('') + '</div></div>';
  var right, why = r.why ? '<span class="rswhy dk">“' + esc(r.why) + '”</span>' : '';
  if (cls === 'free') right = '<span class="kicker" style="color:#9DB8A4">TV-free · ' + wk.free + ' of ' + wk.need + ' this week</span><b style="font-size:18px;line-height:1.35">' + (wk.free >= wk.need ? 'The week\'s goal is reached. Anything more is a bonus.' : 'One more evening that was yours.') + '</b>';
  else if (cls === 'rest') right = '<span class="kicker" style="color:#9DB8A4">TV evening</span><b style="font-size:18px;line-height:1.35">Chosen, so enjoy it fully.</b><span class="small" style="color:#C9D3CB">' + plural(rsTvLeft(r, day), 'TV evening', 'TV evenings') + ' left this week.</span>';
  else if (cls === 'tired') right = '<span class="kicker" style="color:#9DB8A4">Too tired</span><b style="font-size:18px;line-height:1.35">Rest. Tomorrow is a new evening.</b><span class="small" style="color:#C9D3CB">Logged as a tired night, so the numbers stay honest.</span>' + why;
  else if (cls === 'drift') right = '<span class="kicker" style="color:#9DB8A4">Drifted</span><b style="font-size:18px;line-height:1.35">Drifting is information, not failure.</b>' + why + (r.ifThen ? '<span class="small" style="color:#C9D3CB">Tomorrow: if ' + esc(lcFirst(r.ifWhen)) + ', ' + esc(lcFirst(r.ifThen)) + '.</span>' : '');
  else right = '<span class="kicker" style="color:#9DB8A4">' + rsKicker(r, day) + '</span><span class="small" style="color:#C9D3CB;line-height:1.5">' + rsTonight(r, day) + '</span>' + (x.plan ? '<span class="small" style="color:#E9E2D8">Planned: ' + esc(x.plan) + '</span>' : '');
  var sig = cls ? rsSignal(r, day) : null;
  if (sig) right += '<span class="small" style="color:#E9C9B5;margin-top:auto">' + sig.b + ' ' + sig.s + '</span>';
  return '<div class="rsbigs">' + bigs + '</div>' +
    '<div class="row grow" style="min-height:0"><div class="card dkcard grow col scroll rsleftc" style="gap:14px">' + left + '</div><div class="card rsnote">' + right + '</div></div>';
}
function rsAnalyze(r) {                 // everything the end summary needs, from the evenings themselves
  var end = rsEnd(r), weeks = [], a = { free: 0, rest: 0, drift: 0, tired: 0, logged: 0, scope: 0 }, wd = [0, 0, 0, 0, 0, 0, 0];
  var pulls = {}, did = {}, feltF = [], feltR = [], cr1 = [], cr2 = [], sleepT = [], sleepAll = [], kept = {}, keptN = 0, mid = addDays(r.start, Math.floor(rsLen(r) / 2));
  for (var ws = weekStart(r.start); ws <= end; ws = addDays(ws, 7)) {
    var s = rsWeekSum(r, ws); if (!s.scope) continue; s.ws = ws; weeks.push(s);
    ['free', 'rest', 'drift', 'tired', 'logged', 'scope'].forEach(function (k) { a[k] += s[k]; });
  }
  Object.keys(r.nights).sort().forEach(function (k) {
    if (k < r.start || k > end || !rsScope(r, k)) return;
    var x = r.nights[k]; if (!x || !x.r) return;
    if (x.r === 'drift' || x.r === 'tired') wd[weekday(k)]++;
    (x.pull || []).forEach(function (q) { pulls[q] = (pulls[q] || 0) + 1; });
    if (x.r === 'free') (x.did || []).forEach(function (q) { did[q] = (did[q] || 0) + 1; });
    if (x.felt != null) { if (x.r === 'free') feltF.push(x.felt); else if (x.r === 'rest') feltR.push(x.felt); }
    if (x.crave != null) (k < mid ? cr1 : cr2).push(x.crave);
    var c = S.checkins[k]; if (c && c.sleep != null) { sleepAll.push(c.sleep); if (x.r === 'tired') sleepT.push(c.sleep); }
    if (x.kept) { keptN++; x.kept.forEach(function (q) { kept[q] = (kept[q] || 0) + 1; }); }
  });
  function top(o) { var b = null; Object.keys(o).forEach(function (k) { if (!b || o[k] > o[b]) b = k; }); return b ? { k: b, n: o[b] } : null; }
  function avg(l) { return l.length ? l.reduce(function (p, q) { return p + q; }, 0) / l.length : null; }
  var n = weeks.length, held = weeks.filter(function (w) { return w.held; }).length, slips = a.drift + a.tired;
  var heavy = (pulls.Tired || 0) + (pulls.Stressed || 0), habitual = (pulls['Just habit'] || 0) + (pulls.Bored || 0) + (pulls['Nothing planned'] || 0);
  var hard = -1; wd.forEach(function (v, i) { if (v >= 2 && (hard < 0 || v > wd[hard])) hard = i; });
  var thin = !n || a.logged < a.scope / 2, rec;
  if (thin) rec = 'same';
  else if (held === n && slips <= 1) rec = r.backTo != null && r.backTo < r.rest ? 'back' : r.confirm ? 'habit' : 'confirm';
  else if (held >= Math.ceil(n / 2) && !(n >= 3 && !weeks[n - 1].held && !weeks[n - 2].held)) rec = 'same';   // mostly held, and not sliding at the end
  else if (a.tired >= a.drift || heavy > habitual) rec = r.rest < rsCountN(r) ? 'gentler' : 'same';
  else rec = r.rest > 0 ? 'stricter' : 'same';
  return ext(a, { weeks: weeks, n: n, held: held, slips: slips, topPull: top(pulls), topDid: top(did), hard: hard, feltF: avg(feltF), feltR: avg(feltR), cr1: avg(cr1), cr2: avg(cr2), sleepT: avg(sleepT), sleepAll: avg(sleepAll), kept: kept, keptN: keptN, thin: thin, rec: rec });
}
function rsDoneBud(p) {                 // the end of a weekly-allowance Reset: what happened, and a suggestion for what's next
  var r = S.reset, Z = rsAnalyze(r), keep = p.keep || (p.keep = []), FW = ['flat', 'OK', 'good'];
  function fw(v) { return FW[Math.max(0, Math.min(2, Math.round(v)))]; }
  var rows = Z.weeks.map(function (w) { return '<div class="rsrow5"><span>' + shortDate(w.ws) + '</span><b class="' + (w.held ? 'ok' : '') + '">' + w.free + ' of ' + w.need + '</b><span>' + w.rest + '</span><span>' + w.drift + '</span><span>' + w.tired + '</span></div>'; }).join('');
  var notes = [];
  if (Z.hard >= 0) notes.push('Hardest evening: <b>' + WD[Z.hard] + '</b>.');
  if (Z.topPull) notes.push('What pulled most: <b>' + esc(Z.topPull.k.toLowerCase()) + '</b> (' + Z.topPull.n + '×).');
  if (Z.topDid) notes.push('Done most instead: <b>' + esc(Z.topDid.k.toLowerCase()) + '</b> (' + Z.topDid.n + '×).');
  if (Z.feltF != null) notes.push('TV-free evenings felt <b>' + fw(Z.feltF) + '</b>' + (Z.feltR != null ? ', TV evenings <b>' + fw(Z.feltR) + '</b>' : '') + '.');
  if (Z.cr1 != null && Z.cr2 != null) notes.push('Craving ' + (Z.cr2 < Z.cr1 - 0.2 ? 'went <b>down</b>' : Z.cr2 > Z.cr1 + 0.2 ? 'went <b>up</b>' : 'stayed about <b>the same</b>') + ' from the first half to the second.');
  if (Z.tired && Z.sleepT != null && Z.sleepAll != null && Z.sleepT < Z.sleepAll - 0.4) notes.push('Too-tired nights followed <b>worse sleep</b> than usual.');
  Object.keys(Z.kept).sort(function (a, b) { return Z.kept[b] - Z.kept[a]; }).slice(0, 2).forEach(function (k) { notes.push(esc(k) + ': <b>' + Z.kept[k] + ' of ' + Z.keptN + '</b> logged evenings.'); });
  var up = function (t) { return t.charAt(0).toUpperCase() + t.slice(1); };
  var REC = {
    confirm: ['Two more weeks, same rules', 'It held. Log two more weeks with the same rules, to make sure it sticks when life gets busy.', 'next-confirm'],
    habit: ['Make it how you live', 'It held two rounds in a row. Make it a weekly habit: at least ' + r.goal + ' TV-free evenings.', 'keep'],
    back: ['Back to ' + rsTvTxt(r.backTo), 'The gentler weeks held. Time to go back to the plan: two weeks with ' + rsTvTxt(r.backTo) + '.', 'next-back'],
    same: [Z.thin ? 'Same again, and log every night' : 'Same again, ' + plural(r.resetWeeks, 'week', 'weeks'), Z.thin ? 'Too few evenings were logged to say much. Run it again and tap every night, the TV ones too.' : 'Close. Go again with ' + rsTvTxt(r.rest) + (Z.hard >= 0 ? ', and make ' + WD[Z.hard] + ' easier: choose its activity in the Sunday recap.' : '.'), 'next-same'],
    gentler: ['Gentler for two weeks: ' + rsTvTxt(r.rest + 1), 'Life has been heavy' + (Z.tired ? ' (' + plural(Z.tired, 'too-tired night', 'too-tired nights') + ')' : '') + '. Ease off for two weeks and keep logging, then come back to ' + r.rest + '.', 'next-gentler'],
    stricter: ['Stricter for two weeks: ' + rsTvTxt(r.rest - 1), 'The pull looks like habit more than tiredness. Fewer chances quiet the craving faster. Two weeks, then see.', 'next-stricter']
  };
  var rec = REC[Z.rec];
  var others = [['next-same', 'Same again'], ['next-confirm', 'Two more weeks'], ['next-stricter', 'Stricter: ' + rsTvTxt(r.rest - 1)], ['next-gentler', 'Gentler: ' + rsTvTxt(r.rest + 1)], ['keep', 'Make it a habit']].filter(function (o) {
    return o[0] !== rec[2] && !(o[0] === 'next-stricter' && r.rest < 1) && !(o[0] === 'next-gentler' && r.rest >= rsCountN(r));
  });
  var cands = r.rules.filter(function (x) { return x.on && !/^no (tv|youtube)/i.test(x.t); }).map(function (x) { return x.t; });
  return '<div class="screen"><div class="head"><div><div class="sub">Reset · ' + plural(Z.n, 'week', 'weeks') + ' · done</div><h1>' + (Z.n && Z.held === Z.n ? 'It held every week.' : 'It held ' + Z.held + ' of ' + plural(Z.n, 'week', 'weeks') + '.') + '</h1></div></div>' +
    '<div class="row grow"><div class="card grow scroll" style="gap:10px"><div class="rsrow5 head"><span class="kicker">Week of</span><span class="kicker moss">TV-free</span><span class="kicker">TV</span><span class="kicker">Drifted</span><span class="kicker">Too tired</span></div>' + rows +
    '<span class="small" style="font-weight:700;margin-top:10px">Every evening of the Reset</span>' + rsCraveBars(r, true) +
    (notes.length ? '<div class="rsnotes">' + notes.map(function (n) { return '<span>' + n + '</span>'; }).join('') + '</div>' : '') +
    '<span class="tiny muted">From your own evenings. Patterns, not proof.</span></div>' +
    '<div class="col side scroll" style="width:380px"><div class="card" style="gap:10px"><span class="kicker">What now?</span><div class="rsrec"><span class="kicker moss">Suggested, from your evenings</span><b>' + up(rec[0]) + '</b><span class="small" style="line-height:1.45">' + rec[1] + '</span><button class="btn moss" data-a="rsFinish" data-v="' + rec[2] + '">' + up(rec[0]) + '</button></div>' +
    '<span class="tiny muted">Or choose yourself</span><div class="wrap" style="gap:8px">' + others.map(function (o) { return '<button class="btn sm" data-a="rsFinish" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div><button class="btn ghost" data-a="rsFinish" data-v="end">Just end it</button></div>' +
    (cands.length ? '<div class="card" style="gap:10px"><span class="kicker">Keep a rule as its own habit?</span><span class="small muted">Tick what you want to keep. Each becomes an extra, just a tick.</span><div class="wrap">' + cands.map(function (c) { var on = keep.indexOf(c) >= 0; return '<button class="chip' + (on ? ' on moss' : '') + '" data-a="rsKeepTog" data-v="' + esc(c) + '">' + (on ? icon('check', 15, '#fff', 2.6) : '') + esc(c) + '</button>'; }).join('') + '</div></div>' : '') +
    '</div></div></div>';
}
function rsStepBody(p, day) {
  if (rsBud(S.reset) && rsPhase(S.reset, day).ph === 'reset') return rsStepBodyBud(p, day);
  var r = S.reset, x = r.nights[day] || {}, P = rsPhase(r, day), tap = x.tap, cls = x.r;
  var chosenSub = P.ph === 'notice' || !rsScope(r, day) ? 'A film night you picked' : P.ph === 'reset' ? (rsRestLeft(r, day) > 0 ? 'Uses your rest evening' : r.rest ? 'Rest evening already used' : 'Counts as drifted while resetting') : rsStrict(r, day) ? 'Strict evenings: counts as drifted' : rsPlanned(r, day) === 'tv' ? 'Planned for tonight' : 'Not planned: counts as drifted';
  function big(v, ic, title, sub) { return '<button class="rsbig' + (tap === v ? ' on' : '') + '" data-a="rsTap" data-v="' + v + '" data-day="' + day + '">' + icon(ic, 24) + '<span><b>' + title + '</b><span>' + sub + '</span></span></button>'; }
  var crave = '<div class="col gap8"><b style="font-size:17px">Screen craving ' + (day === today() ? 'tonight' : 'that evening') + '</b><div class="scale">' + ['None', 'Some', 'Strong'].map(function (o, i) { return '<button' + (x.crave === i ? ' class="on"' : '') + ' data-a="rsCrave" data-v="' + i + '" data-day="' + day + '">' + o + '</button>'; }).join('') + '</div></div>';
  var left = crave, right = '';
  var opts = r.did.slice(); if (x.plan && opts.indexOf(x.plan) < 0) opts.unshift(x.plan);
  if (tap === 'free' || !tap) left += '<div class="col gap8"><b style="font-size:17px">What did you do instead?</b><div class="wrap" style="gap:8px">' + opts.map(function (d) { var on = (x.did || []).indexOf(d) >= 0; return '<button class="chip dkc' + (on ? ' on' : '') + '" data-a="rsDid" data-v="' + esc(d) + '" data-day="' + day + '">' + esc(d) + '</button>'; }).join('') + '<button class="chip add dk" data-a="listAdd" data-l="rs.didLive">+ Add</button></div></div>';
  if (tap === 'drift' || cls === 'drift') left += '<div class="col gap8"><b style="font-size:17px">What pulled you in?</b><div class="wrap" style="gap:8px">' + r.pulls.map(function (d) { var on = (x.pull || []).indexOf(d) >= 0; return '<button class="chip dkc' + (on ? ' on' : '') + '" data-a="rsPull" data-v="' + esc(d) + '" data-day="' + day + '">' + esc(d) + '</button>'; }).join('') + '<button class="chip add dk" data-a="listAdd" data-l="rs.pullsLive">+ Add</button></div></div>';
  if (cls === 'drift') right = '<span class="kicker" style="color:#9DB8A4">Drifted</span><b style="font-size:18px;line-height:1.35">Drifting is information, not failure.</b>' + (r.why ? '<span class="rswhy dk">“' + esc(r.why) + '”</span>' : '') + (rsStrict(r, addDays(day, 1)) && P.ph === 'landing' ? '<span class="small" style="color:#C9D3CB">Two drifts this week, so the next three evenings go back to Reset rules. Not starting over, just steadying.</span>' : r.ifThen ? '<span class="small" style="color:#C9D3CB">Tomorrow: if ' + esc(lcFirst(r.ifWhen)) + ', ' + esc(lcFirst(r.ifThen)) + '.</span>' : '');
  else if (cls === 'rest') right = '<span class="kicker" style="color:#9DB8A4">Rest evening</span><b style="font-size:18px;line-height:1.35">Chosen, so enjoy it fully.</b><span class="small" style="color:#C9D3CB">' + (r.rest > 1 ? plural(rsRestLeft(r, day), 'rest evening', 'rest evenings') + ' left this week.' : 'Back to screen-free tomorrow.') + '</span>';
  else if (cls === 'free') right = '<span class="kicker" style="color:#9DB8A4">' + (P.ph === 'reset' ? 'Reset day ' + P.d + ' kept' : 'Screen-free') + '</span><b style="font-size:18px;line-height:1.35">' + (P.ph === 'reset' && P.d >= 14 ? 'This is usually where it starts to feel normal.' : 'One more evening that was yours.') + '</b>';
  else if (cls === 'chosen') right = '<span class="kicker" style="color:#9DB8A4">Chosen</span><b style="font-size:18px;line-height:1.35">Planned and chosen. That\'s the whole idea.</b>';
  else right = '<span class="kicker" style="color:#9DB8A4">' + rsKicker(r, day) + '</span><span class="small" style="color:#C9D3CB;line-height:1.5">' + rsTonight(r, day) + '</span>' + (x.plan ? '<span class="small" style="color:#E9E2D8">Planned: ' + esc(x.plan) + '</span>' : '');
  return '<div class="rsbigs">' + big('free', 'tvoff', 'Screen-free', P.ph === 'reset' ? 'Reset day ' + P.d : 'Screens stayed off') + big('chosen', 'screen', 'Chosen screen', chosenSub) + big('drift', 'screen', 'Drifted into it', 'It just happened') + '</div>' +
    '<div class="row grow" style="min-height:0"><div class="card dkcard grow col" style="gap:14px">' + left + '</div><div class="card rsnote">' + right + '</div></div>';
}
(function () {
  var X = {
    listAdd: function (d) { var L = LISTS[d.l]; addSheet(L.title, L.ph, '<button class="btn moss" data-a="listSave" data-l="' + d.l + '">Add</button><button class="btn ghost" data-a="listCancel" data-l="' + d.l + '">Cancel</button>'); },
    listSave: function (d) {
      var L = LISTS[d.l], v = listValue(); if (!v) { toast('Type something first.'); return; }
      var a = L.get(); if (a.indexOf(v) < 0) a.push(v); L.set(a); save();
      if (d.l === 'rs.didLive' && view.name === 'review') { var day = rvDay(view.p), x = S.reset.nights[day] = S.reset.nights[day] || {}; x.did = (x.did || []).concat([v]); save(); }
      if (d.l === 'rs.pullsLive' && view.name === 'review') { var day2 = rvDay(view.p), y = S.reset.nights[day2] = S.reset.nights[day2] || {}; y.pull = (y.pull || []).concat([v]); save(); }
      if (L.back) L.back(); else closeSheet();
    },
    listCancel: function (d) { var L = LISTS[d.l]; if (L.back) L.back(); else closeSheet(); },
    listRm: function (d) { var L = LISTS[d.l], a = L.get(); a.splice(+d.i, 1); L.set(a); save(); if (sheet && L.back) L.back(); else render(); },
    // questions
    qNew: function (d) {
      var ty = (d && d.ty) || 'scale';
      addSheet('Your own question', 'e.g. Laughed today', '<button class="btn moss" data-a="qNewSave" data-ty="' + ty + '">Add</button><button class="btn ghost" data-a="qSheet">Cancel</button>',
        '<div class="seg" style="align-self:flex-start">' + [['scale', '1 to 5'], ['choice', 'No · A bit · Yes'], ['yesno', 'Yes or no']].map(function (x) { return '<button data-a="qNewType" data-v="' + x[0] + '"' + (ty === x[0] ? ' class="on"' : '') + '>' + x[1] + '</button>'; }).join('') + '</div>');
    },
    qNewType: function (d) { var v = listValue(); X.qNew({ ty: d.v }); var i = document.getElementById('listInput'); if (i) i.value = v; },
    qNewSave: function (d) {
      var v = listValue(); if (!v) { toast('Type the question first.'); return; }
      var q = { k: 'c_' + uid(), label: v, on: true, page: 4 };
      if (d.ty === 'scale') { q.type = 'scale'; q.hint = 'low to high'; } else { q.type = 'choice'; q.opts = d.ty === 'yesno' ? ['No', 'Yes'] : ['No', 'A bit', 'Yes']; }
      S.set.customQ = (S.set.customQ || []).concat([q]); save(); A.qSheet();
    },
    bedNew: function () { addSheet('Your own before-bed item', 'e.g. Lay out clothes for tomorrow', '<button class="btn moss" data-a="bedSave">Add</button><button class="btn ghost" data-a="qSheet">Cancel</button>'); },
    bedSave: function () {
      var v = listValue(); if (!v) { toast('Type something first.'); return; }
      S.set.customQ = (S.set.customQ || []).concat([{ k: 'b_' + uid(), label: v, text: v, sub: 'Your own', icon: 'check', type: 'tick', on: true, page: 'bed' }]); save(); A.qSheet();
    },
    qDel: function (d) { S.set.customQ = (S.set.customQ || []).filter(function (q) { return q.k !== d.k; }); save(); A.qSheet(); },
    // ideas
    ideaNew: function (d) {
      var e = (d && d.e) || 'low';
      addSheet('Your own evening idea', 'e.g. Plan the summer trip', '<button class="btn moss" data-a="ideaNewSave" data-e="' + e + '">Add</button><button class="btn ghost" data-a="moreIdeas">Cancel</button>',
        '<div class="seg" style="align-self:flex-start"><button data-a="ideaNewE" data-v="low"' + (e === 'low' ? ' class="on"' : '') + '>Low energy</button><button data-a="ideaNewE" data-v="high"' + (e === 'high' ? ' class="on"' : '') + '>High energy</button></div>');
    },
    ideaNewE: function (d) { var v = listValue(); X.ideaNew({ e: d.v }); var i = document.getElementById('listInput'); if (i) i.value = v; },
    ideaNewSave: function (d) { var v = listValue(); if (!v) { toast('Type the idea first.'); return; } S.set.myIdeas = (S.set.myIdeas || []).concat([{ t: v, e: d.e, w: 'either', g: 'Mine' }]); save(); A.moreIdeas(); },
    ideaEdit: function () { view.p.ideaEdit = !view.p.ideaEdit; A.moreIdeas(); },
    ideaHide: function (d) {
      var mine = (S.set.myIdeas || []).filter(function (x) { return x.t === d.t; }).length;
      if (mine) S.set.myIdeas = S.set.myIdeas.filter(function (x) { return x.t !== d.t; }); else S.set.hiddenIdeas = (S.set.hiddenIdeas || []).concat([d.t]);
      save(); A.moreIdeas();
    },
    ideaUnhide: function () { S.set.hiddenIdeas = []; save(); A.moreIdeas(); },
    // reset: set up and change
    rsNewGo: function () { if (S.reset) { go('reset'); return; } go('resetSetup', { r: rsNew() }); },
    rsEdit: function () {
      var r = S.reset;
      if (rsLocked(r) && rsStarted(r)) {
        openSheet('<span class="kicker">' + icon('lock', 16) + ' Locked</span><b style="font-size:22px">This Reset was changed once, on ' + shortDate(r.changedOn) + '. It\'s locked now.</b><span class="small muted">That keeps the rules honest while it runs. To change them, end it and set up a new one. Every evening stays in the history.</span><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn clay" data-a="rsFinish" data-v="again">End it and set up a new one</button><button class="btn ghost" data-a="closeSheet">Keep going</button></div>');
        return;
      }
      go('resetSetup', { r: JSON.parse(JSON.stringify(r)), edit: true });
    },
    rsStyle: function (d) {
      var p = view.p, r = p.r;
      if (d.v === 'budget' && !rsBud(r)) {
        p.prevStep = { noticeWeeks: r.noticeWeeks, resetWeeks: r.resetWeeks, landWeeks: r.landWeeks, rest: r.rest, goal: r.goal, freeDays: rsFree(r).slice() };
        r.style = 'budget'; r.noticeWeeks = 0; r.landWeeks = 0; r.resetWeeks = p.prevBud ? p.prevBud.resetWeeks : 4; r.freeDays = p.prevBud ? p.prevBud.freeDays.slice() : [4, 5, 6];
        r.rest = Math.min(p.prevBud ? p.prevBud.rest : 2, rsCountN(r)); r.goal = rsGoalFor(r);
      } else if (d.v === 'step' && rsBud(r)) {
        var b = p.prevStep || { noticeWeeks: 0, resetWeeks: 3, landWeeks: 4, rest: 1, goal: 2, freeDays: [5, 6] };
        p.prevBud = { resetWeeks: r.resetWeeks, rest: r.rest, freeDays: rsFree(r).slice() };
        delete r.style; r.noticeWeeks = b.noticeWeeks; r.resetWeeks = b.resetWeeks; r.landWeeks = b.landWeeks || 4; r.rest = Math.min(b.rest, 3); r.goal = b.goal || 2; r.freeDays = b.freeDays.slice();
      }
      render();
    },
    rsSet: function (d) {
      var r = view.p.r, bud = rsBud(r), lim = { goal: [1, 7], resetWeeks: [1, bud ? 12 : 8], landWeeks: [1, 8], rest: [0, bud ? rsCountN(r) : 3] }[d.k];
      r[d.k] = clamp(r[d.k] + +d.v, lim[0], lim[1]); if (bud) r.goal = rsGoalFor(r); render();
    },
    rsRule: function (d) { var x = view.p.r.rules[+d.i]; x.on = !x.on; render(); },
    rsRuleRm: function (d) { view.p.r.rules.splice(+d.i, 1); render(); },
    rsRuleAdd: function () { addSheet('Your own rule', 'e.g. No phone on the sofa', '<button class="btn moss" data-a="rsRuleSave">Add</button><button class="btn ghost" data-a="closeSheet">Cancel</button>'); },
    rsRuleSave: function () { var v = listValue(); if (!v) { toast('Type the rule first.'); return; } view.p.r.rules.push({ t: v, on: true }); closeSheet(); },
    rsFreeDay: function (d) { var r = view.p.r, a = rsFree(r).slice(), i = a.indexOf(+d.v); if (i >= 0) a.splice(i, 1); else a.push(+d.v); r.freeDays = a.sort(); if (rsBud(r)) { r.rest = Math.min(r.rest, rsCountN(r)); r.goal = rsGoalFor(r); } render(); },
    rsBase: function (d) { var r = view.p.r; r.baseline = r.baseline === +d.v ? null : +d.v; render(); },
    rsOffRm: function (d) { view.p.r.offDates.splice(+d.i, 1); render(); },
    rsOffAdd: function () {
      var r = view.p.r;
      openSheet('<span class="kicker">Day off</span><b style="font-size:20px">Which evening doesn\'t count?</b><input class="input" type="date" id="offDate" min="' + r.start + '" max="' + rsEnd(r) + '" style="width:220px"><div style="display:flex;gap:8px"><button class="btn moss" data-a="rsOffSave">Add</button><button class="btn ghost" data-a="closeSheet">Cancel</button></div>');
    },
    rsOffSave: function () { var el = document.getElementById('offDate'), r = view.p.r; if (!el || !el.value) { toast('Pick a date first.'); return; } r.offDates = r.offDates || []; if (r.offDates.indexOf(el.value) < 0) r.offDates.push(el.value); r.offDates.sort(); closeSheet(); },
    rsXmas: function (d) { var r = view.p.r; r.offDates = (r.offDates || []).concat(d.v.split(',')).filter(function (k, i, a) { return a.indexOf(k) === i; }).sort(); toast('Christmas and New Year don\'t count.'); render(); },
    rsIfWhen: function (d) { view.p.r.ifWhen = d.v; render(); },
    rsIfThen: function (d) { view.p.r.ifThen = d.v; render(); },
    rsIfWhenOwn: function () { addSheet('If…', 'e.g. I come home late', '<button class="btn moss" data-a="rsIfOwnSave" data-k="ifWhen">Use it</button><button class="btn ghost" data-a="closeSheet">Cancel</button>'); },
    rsIfThenOwn: function () { addSheet('…then I', 'e.g. go for a short walk', '<button class="btn moss" data-a="rsIfOwnSave" data-k="ifThen">Use it</button><button class="btn ghost" data-a="closeSheet">Cancel</button>'); },
    rsIfOwnSave: function (d) { var v = listValue(); if (!v) { toast('Type it first.'); return; } view.p.r[d.k] = v.charAt(0).toUpperCase() + v.slice(1); closeSheet(); },
    rsFricRm: function (d) { view.p.r.friction.splice(+d.i, 1); render(); },
    rsFricAdd: function () { addSheet('Make TV harder to reach', 'e.g. Cover the TV with a blanket', '<button class="btn moss" data-a="rsFricSave">Add</button><button class="btn ghost" data-a="closeSheet">Cancel</button>'); },
    rsFricSave: function () { var v = listValue(); if (!v) { toast('Type it first.'); return; } view.p.r.friction = (view.p.r.friction || []).concat([{ t: v, done: false }]); closeSheet(); },
    rsFricTog: function (d) {
      var r = S.reset, x = r.friction[+d.i]; x.done = !x.done;
      rsMirror(function (y) { if (y.friction && y.friction[+d.i] && y.friction[+d.i].t === x.t) y.friction[+d.i].done = x.done; });
      save(); render(); if (x.done) toast('Done. One less thing in the way.');
    },
    rsRestHab: function (d) { var a = view.p.restIds, i = a.indexOf(d.v); if (i >= 0) a.splice(i, 1); else a.push(d.v); render(); },
    rsPlanPick: function (d) {
      var r = S.reset, x = r.nights[d.day] = r.nights[d.day] || {}; x.plan = x.plan === d.v ? undefined : d.v;
      rsMirror(function (y) { var m = y.nights[d.day] = y.nights[d.day] || {}; m.plan = x.plan; });
      save(); if (sheet) closeSheet(); else render();
    },
    rsPickFor: function (d) {
      var r = S.reset, day = d.day || today(), prev = r.nights[addDays(day, -1)] || {}, pool = rsOptions(r);
      var late = day === today() && minutesNow() >= 20 * 60, weights = pool.map(function (o) { return (r.easy.indexOf(o) >= 0 && late ? 3 : 1) * (o === prev.plan || (prev.did || []).indexOf(o) >= 0 ? 0.15 : 1); });
      var tot = weights.reduce(function (a, b) { return a + b; }, 0), x = Math.random() * tot, pick = pool[0];
      for (var i = 0; i < pool.length; i++) { x -= weights[i]; if (x <= 0) { pick = pool[i]; break; } }
      if (pool.length > 1 && pick === (r.nights[day] || {}).plan) pick = pool[(pool.indexOf(pick) + 1) % pool.length];
      X.rsPlanPick({ day: day, v: pick }); toast('How about: ' + pick + '?');
    },
    rsIdeas: function (d) {
      var r = S.reset, day = d.day || today(), x = r.nights[day] || {}, lib = d.lib;
      var mine = rsOptions(r), more = ideaLib().filter(function (y) { return mine.indexOf(y.t) < 0; });
      openSheet('<span class="kicker">' + (day === today() ? 'Tonight' : 'Tomorrow evening') + '</span><b style="font-size:22px">What will you do?</b>' +
        '<div class="wrap" style="gap:8px">' + mine.map(function (o) { return '<button class="chip' + (x.plan === o ? ' on' : '') + '" data-a="rsPlanPick" data-day="' + day + '" data-v="' + esc(o) + '">' + esc(o) + '</button>'; }).join('') + '</div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" data-a="rsPickFor" data-day="' + day + '">' + icon('dice', 18) + 'Pick for me</button>' + (lib ? '' : '<button class="btn sm ghost" data-a="rsIdeas" data-day="' + day + '" data-lib="1">Show the idea library</button>') + '</div>' +
        (lib ? '<span class="kicker" style="margin-top:4px">From the idea library · tap to add it</span><div class="wrap idea-lib">' + more.map(function (y) { return '<button class="chip" data-a="rsLibAdd" data-day="' + day + '" data-v="' + esc(y.t) + '" data-e="' + y.e + '">' + esc(y.t) + '</button>'; }).join('') + '</div>' : '') +
        '<button class="btn ghost" data-a="closeSheet">Close</button>');
    },
    rsLibAdd: function (d) {
      var r = S.reset, key = d.e === 'low' ? 'easy' : 'did';
      if (r[key].indexOf(d.v) < 0) { r[key].push(d.v); rsMirror(function (y) { if (y[key].indexOf(d.v) < 0) y[key].push(d.v); }); }
      X.rsPlanPick({ day: d.day, v: d.v });
    },
    rsWeekTog: function (d) {
      var r = S.reset, ws = weekStart(d.k), plan = r.plan[ws] || rsDefaultPlan(r, ws);
      plan[d.k] = plan[d.k] === 'free' ? 'tv' : 'free'; r.plan[ws] = plan;
      rsMirror(function (y) { y.plan[ws] = JSON.parse(JSON.stringify(plan)); }); save(); render();
    },
    noteAdd: function () { addSheet('A note for later', 'What would make the app better?', '<button class="btn moss" data-a="noteSave">Save</button><button class="btn ghost" data-a="closeSheet">Cancel</button>'); var i = document.getElementById('listInput'); if (i) i.maxLength = 400; },
    noteSave: function () { var el = document.getElementById('listInput'), v = el ? el.value.trim() : ''; if (!v) { toast('Type the note first.'); return; } ROOT.device.notes = (ROOT.device.notes || []).concat([{ d: today(), t: v, who: prof() ? prof().name : '' }]); save(); closeSheet(); toast('Noted.'); },
    noteRm: function (d) { ROOT.device.notes.splice(+d.i, 1); save(); render(); },
    devTog: function (d) { ROOT.device[d.k] = d.v === '1'; save(); render(); },
    rsNotice: function (d) { view.p.r.noticeWeeks = +d.v; render(); },
    rsWith: function (d) { view.p.r.members = d.v ? [ROOT.current, d.v] : [ROOT.current]; render(); },
    rsStart: function (d) { view.p.r.start = d.v; render(); },
    rsSave: function (d) {
      var r = view.p.r, edit = view.p.edit;
      if (rsBud(r)) { r.noticeWeeks = 0; r.landWeeks = 0; r.goal = rsGoalFor(r); r.strict = null; }
      if (edit) {
        var o = S.reset, keys = ['style', 'start', 'noticeWeeks', 'resetWeeks', 'landWeeks', 'goal', 'rest', 'freeDays', 'offDates', 'friction', 'ifWhen', 'ifThen', 'treat', 'why', 'rules', 'easy', 'did', 'pulls'];
        var same = keys.every(function (k) { return JSON.stringify(k === 'freeDays' ? rsFree(o) : o[k]) === JSON.stringify(k === 'freeDays' ? rsFree(r) : r[k]); });
        if (same) { toast('Nothing changed.'); go('reset'); return; }
        if (rsStarted(o) && !o.changedOn && !(d && d.ok)) {
          openSheet('<span class="kicker">' + icon('lock', 16) + ' One change</span><b style="font-size:22px">Save, and lock the Reset?</b><span class="small muted">This is the one change a running Reset gets. After this, changing it means ending it and starting a new one. Every evening you\'ve logged is kept.</span><div style="display:flex;gap:8px"><button class="btn clay" data-a="rsSave" data-ok="1">Save and lock</button><button class="btn ghost" data-a="closeSheet">Keep editing</button></div>');
          return;
        }
      }
      if (!edit) {
        S.reset = r;
        (view.p.restIds || []).forEach(function (id) { var h = hab(id); if (h) h.resting = r.id; });
        (r.members || []).forEach(function (pid) {
          if (pid === ROOT.current) return;
          asPerson(pid, function () { var c = JSON.parse(JSON.stringify(r)); c.why = ''; c.level = 'free'; c.levelSet = false; c.nights = {}; S.reset = c; });
        });
        save(); toast(r.start === today() ? 'Day one. You\'ve got this.' : 'Set. It starts ' + WD[weekday(r.start)] + '.'); go('today'); return;
      }
      var old = S.reset, keepNights = old.nights, keepPlan = old.plan, first = rsStarted(old) && !old.changedOn;
      if (first) r.changedOn = today();
      if (first || old.before) r.before = old.before || { on: today(), style: old.style || 'step', noticeWeeks: old.noticeWeeks, resetWeeks: old.resetWeeks, landWeeks: old.landWeeks, rest: old.rest, goal: old.goal, freeDays: rsFree(old).slice(), rules: JSON.parse(JSON.stringify(old.rules)) };
      r.nights = keepNights; r.plan = keepPlan; S.reset = r; rsReclassAll(r);
      rsMirror(function (x) { ['style', 'changedOn', 'before', 'start', 'noticeWeeks', 'resetWeeks', 'landWeeks', 'goal', 'rest', 'freeDays', 'offDates', 'friction', 'ifWhen', 'ifThen', 'treat', 'rules', 'easy', 'did', 'pulls'].forEach(function (k) { if (r[k] === undefined) delete x[k]; else x[k] = JSON.parse(JSON.stringify(r[k])); }); rsReclassAll(x); });
      save(); toast(first ? 'Saved. That was this Reset\'s one change, so it\'s locked now.' : 'Saved.'); go('reset');
    },
    rsEndAsk: function () { openSheet('<span class="kicker">End early</span><b style="font-size:22px">End the Reset now?</b><span class="small muted">Your nights are kept in the history. Nothing else changes.</span><div style="display:flex;gap:8px"><button class="btn clay" data-a="rsFinish" data-v="end">End it</button><button class="btn ghost" data-a="closeSheet">Keep going</button></div>'); },
    rsLevel: function (d) { S.reset.level = d.v; S.reset.levelSet = true; save(); render(); },
    // reset: each evening
    rsTap: function (d) {
      var r = S.reset, k = d.day || today(), x = r.nights[k] = r.nights[k] || {};
      if (x.tap === d.v) { delete x.tap; delete x.r; } else {
        x.tap = d.v; x.r = rsClassify(r, k, d.v); x.own = true; if (d.v === 'free' && x.plan && !(x.did || []).length) x.did = [x.plan];
        if (d.v === 'tired' && r.pulls.indexOf('Tired') >= 0 && (x.pull || []).indexOf('Tired') < 0) x.pull = (x.pull || []).concat(['Tired']);
      }
      rsReweek(r, k);
      rsMirror(function (y) { var m = y.nights[k] = y.nights[k] || {}; if (!m.own || !m.tap) { if (x.tap) { m.tap = x.tap; m.r = x.r; } else { delete m.tap; delete m.r; } } rsReweek(y, k); });
      if (x.r === 'drift' && rsPhase(r, k).ph === 'landing' && !rsStrict(r, addDays(k, 1)) && rsWeekNights(r, k, 'drift') >= 2) {
        var c = 0, e = k; while (c < 3) { e = addDays(e, 1); if (rsScope(r, e)) c++; }
        r.strict = e; rsMirror(function (y) { y.strict = e; });
      }
      save(); render();
      if (x.tap === 'free') { var bb = document.querySelector('.rsbig.on'); if (bb) bb.classList.add('pulse'); }
    },
    rsFelt: function (d) { var x = S.reset.nights[d.day] = S.reset.nights[d.day] || {}; x.felt = x.felt === +d.v ? undefined : +d.v; save(); render(); },
    rsKept: function (d) { var x = S.reset.nights[d.day] = S.reset.nights[d.day] || {}, a = x.kept = (x.kept || []).slice(), i = a.indexOf(d.v); if (i >= 0) a.splice(i, 1); else a.push(d.v); save(); render(); },
    rsNight: function (d) {           // log or change any counted evening, up to tonight
      var r = S.reset, k = d.day; if (!r || k > today()) return;
      var x = r.nights[k] || {}, lf = rsRestLeft(r, k), out = lf <= 0;
      function b(v, l, sub) { return '<button class="rsopt' + (x.tap === v ? ' on' : '') + '" data-a="rsNightSet" data-day="' + k + '" data-v="' + v + '"><b>' + l + '</b><span>' + sub + '</span></button>'; }
      openSheet('<span class="kicker">' + WD[weekday(k)] + ' ' + shortDate(k) + (k === today() ? ' · tonight' : '') + '</span><b style="font-size:22px">How was that evening?</b><div class="rsopts">' +
        b('free', 'TV-free', 'Counts toward the week') + (!out || x.tap === 'chosen' ? b('chosen', 'TV evening', out ? 'None left: counts as drifted' : 'Uses 1 of ' + r.rest + ' that week') : '') +
        (out || x.tap === 'drift' ? b('drift', 'Drifted into it', 'It just happened') : '') + (out || x.tap === 'tired' ? b('tired', 'Too tired', 'An out. Counts against the week.') : '') + '</div>' +
        '<div style="display:flex;gap:8px">' + (x.tap ? '<button class="btn ghost" data-a="rsNightSet" data-day="' + k + '" data-v="clear">Clear it</button>' : '') + '<button class="btn ghost" data-a="closeSheet">Close</button></div>');
    },
    rsNightSet: function (d) {
      var x = S.reset.nights[d.day] || {};
      if (d.v === 'clear') { if (x.tap) X.rsTap({ day: d.day, v: x.tap }); }
      else if (x.tap !== d.v) X.rsTap({ day: d.day, v: d.v });
      closeSheet(); toast('Saved.');
    },
    snapAsk: function () { openSheet('<span class="kicker">Before Alpha 0.2</span><b style="font-size:20px">Go back to the copy from before the update?</b><span class="small muted">Everything on this tablet becomes exactly as it was when Alpha 0.2 first opened. What\'s here now is kept as another copy.</span><div style="display:flex;gap:10px"><button class="btn clay" data-a="snapGo">Go back</button><button class="btn ghost" data-a="closeSheet">Cancel</button></div>'); },
    snapGo: function () {
      try { var raw = localStorage.getItem(SNAP); if (!raw) throw 0; localStorage.setItem(KEY2 + '.beforeSnapBack', JSON.stringify(ROOT)); ROOT = fixRoot(JSON.parse(raw)); useProfile(ROOT.current); save(); toast('Back to the copy from before the update.'); go(ROOT.profiles.length > 1 ? 'who' : 'today'); }
      catch (e) { toast('No copy found.'); }
    },
    rsCrave: function (d) { var x = S.reset.nights[d.day] = S.reset.nights[d.day] || {}; x.crave = x.crave === +d.v ? undefined : +d.v; save(); render(); },
    rsDid: function (d) { var x = S.reset.nights[d.day] = S.reset.nights[d.day] || {}, a = x.did = (x.did || []).slice(), i = a.indexOf(d.v); if (i >= 0) a.splice(i, 1); else a.push(d.v); save(); render(); },
    rsPull: function (d) { var x = S.reset.nights[d.day] = S.reset.nights[d.day] || {}, a = x.pull = (x.pull || []).slice(), i = a.indexOf(d.v); if (i >= 0) a.splice(i, 1); else a.push(d.v); save(); render(); },
    rsRest: function () {
      var r = S.reset, t = today();
      if (!rsRestLeft(r, t)) { toast('The rest evening is used this week.'); return; }
      openSheet('<span class="kicker">Rest evening</span><b style="font-size:22px">Make tonight a rest evening?</b><span class="small muted">A screen evening you choose now, not one that just happens. ' + plural(r.rest, 'rest evening', 'rest evenings') + ' a week.</span><div style="display:flex;gap:8px"><button class="btn clay" data-a="rsRestGo">Yes, rest tonight</button><button class="btn ghost" data-a="closeSheet">No, keep going</button></div>');
    },
    rsRestGo: function () { var r = S.reset, t = today(), x = r.nights[t] = r.nights[t] || {}; x.tap = 'chosen'; x.r = 'rest'; x.own = true; save(); closeSheet(); toast('Rest evening. Enjoy it, fully.'); },
    rsPick: function () {
      var r = S.reset, low = minutesNow() >= 20 * 60 || ((S.checkins[today()] || {}).energy || 3) <= 2;
      var pool = low ? r.easy.concat(r.easy).concat(r.did) : r.did.concat(r.easy);
      if (!pool.length) { toast('Add a few things to your lists first.'); return; }
      var last = view.p.rsPicked, pick = pool[Math.floor(Math.random() * pool.length)];
      if (pool.length > 1 && pick === last) pick = pool[(pool.indexOf(pick) + 1) % pool.length];
      view.p.rsPicked = pick; toast('How about: ' + pick + '?');
    },
    // reset: landing plan
    rsPlanOpen: function () { var t = today(), ws = weekStart(t); if (weekday(t) >= 5) ws = addDays(ws, 7); go('resetPlan', { ws: ws }); },
    rsPlanTog: function (d) { var p = view.p; p.plan[d.k] = p.plan[d.k] === 'free' ? 'tv' : 'free'; render(); },
    rsPlanSame: function () { var p = view.p, r = S.reset, last = r.plan[addDays(p.ws, -7)] || {}; Object.keys(last).forEach(function (k) { var n = addDays(k, 7); if (n >= today()) p.plan[n] = last[k]; }); render(); },
    rsPlanSave: function () {
      var p = view.p, r = S.reset, plan = JSON.parse(JSON.stringify(p.plan));
      r.plan[p.ws] = plan; rsMirror(function (y) { y.plan[p.ws] = JSON.parse(JSON.stringify(plan)); }); save(); toast('Week planned.'); go('today');
    },
    // reset: the end
    rsKeepTog: function (d) { var a = view.p.keep, i = a.indexOf(d.v); if (i >= 0) a.splice(i, 1); else a.push(d.v); render(); },
    rsFinish: function (d) {
      var r = S.reset; if (!r) return;
      var keep = (view.p && view.p.keep) || [], added = 0, full = 0, rested = S.habits.filter(function (h) { return h.resting === r.id; });
      rested.forEach(function (h) { delete h.resting; });
      if (d.v === 'keep' || d.v === 'raise') {
        var n = Math.min(7, r.goal + (d.v === 'raise' ? 1 : 0)), ex = rested.filter(function (h) { return !h.archived; })[0] || rsTvHabits()[0];
        if (ex) { ex.freq = { type: 'week', n: n }; }
        else {
          var f = draftFrom(PRESETS.notv), asExtra = mains().length >= MAIN_SLOTS;
          if (asExtra && extras().length >= EXTRA_SLOTS) full++;
          else S.habits.push({ id: uid(), name: 'TV-free evenings', icon: 'tv', color: 'clay', flow: asExtra ? 'check' : 'evening', freq: { type: 'week', n: n }, options: [], plan: f.plan || '', tiny: f.tiny || '', why: r.why || f.why || '', identity: f.identity || '', pair: f.pair || '', cue: f.cue || '19:00', prep: asExtra ? [] : (f.prep || []), acts: { high: r.did.slice(0, 4), low: r.easy.slice(0, 4) }, skips: 1, created: today(), established: false, archived: false, lowDays: [], extra: asExtra });
        }
      }
      keep.forEach(function (t) {
        if (extras().length >= EXTRA_SLOTS) { full++; return; }
        S.habits.push({ id: uid(), name: t, icon: 'leaf', color: 'moss', flow: 'check', freq: { type: 'week', n: 5 }, options: [], plan: '', tiny: '', why: '', identity: '', pair: '', cue: '19:00', prep: [], acts: { high: [], low: [] }, skips: 1, created: today(), established: false, archived: false, lowDays: [], extra: true });
        added++;
      });
      var an = rsBud(r) ? rsAnalyze(r) : null;
      S.resetsPast = (S.resetsPast || []).concat([ext(r, { ended: today(), outcome: d.v, summary: an ? { weeks: an.n, held: an.held, free: an.free, rest: an.rest, drift: an.drift, tired: an.tired, suggested: an.rec } : undefined })]);
      var nx = { same: {}, confirm: { resetWeeks: 2, confirm: true }, stricter: { rest: Math.max(0, r.rest - 1), resetWeeks: 2 }, gentler: { rest: Math.min(rsCountN(r), r.rest + 1), resetWeeks: 2, backTo: r.rest }, back: { rest: r.backTo, resetWeeks: 2 } };
      var again = d.v === 'again' ? rsCarry(r) : /^next-/.test(d.v) ? rsCarry(r, ext(nx[d.v.slice(5)] || {}, { style: 'budget' })) : null;
      if (again && rsBud(again)) again.goal = rsGoalFor(again);
      S.reset = null; save(); sheet = null;
      if (again) { go('resetSetup', { r: again }); return; }
      toast(d.v === 'end' ? 'Reset ended.' : 'Kept.' + (added ? ' ' + plural(added, 'extra', 'extras') + ' added.' : '') + (full ? ' Some slots were full.' : ''));
      go('today');
    }
  };
  for (var k in X) A[k] = X[k];
})();

/* ---------------------------------------------------------------- start */
/* The layout is drawn for about 1024 x 600. On a bigger screen (an 11" tablet) everything is scaled up evenly. */
function fitScreen() {
  var w = window.innerWidth, h = window.innerHeight, z = Math.min(w / 1024, h / 600);
  document.documentElement.style.zoom = z > 1.08 ? z.toFixed(3) : '';
}
fitScreen();
window.addEventListener('resize', function () { fitScreen(); });
ROOT = loadRoot();
useProfile(ROOT.current);
askPersist();
if (!ROOT.profiles.length) view = { name: 'who', p: {} };
else if (ROOT.profiles.length > 1) view = { name: 'idle', p: {} };
else if (S.session) view = { name: 'evening', p: {} };
render();
setInterval(tick, 1000);
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(function () { });
window.__habit = { get state() { return S; }, get root() { return ROOT; }, go: go, today: today, useProfile: useProfile, save: save };
})();
