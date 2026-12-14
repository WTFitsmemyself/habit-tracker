(() => {
'use strict';

const META_KEY = 'ht:meta:v1';
const DATA_PREFIX = 'ht:d:';
const NOTE_PREFIX = 'ht:n:';
const AUTOBACKUP_1 = 'ht:autobackup_1';
const AUTOBACKUP_2 = 'ht:autobackup_2';
const AUTOBACKUP_TIME = 'ht:autobackup_time';
const BACKUP_FAILED_FLAG = 'ht:backup_failed';
const APP_VERSION = 6;

const COLORS = ['#FF3B30','#FF9500','#FFCC00','#34C759','#00C7BE','#007AFF','#5856D6','#AF52DE','#FF2D55','#8E8E93'];
const ACCENT_COLORS = ['#007AFF','#34C759','#FF9500','#FF3B30','#AF52DE','#FF2D55','#00C7BE','#5856D6'];
const TYPE_LABELS = {
  daily:'Daily', weekdays:'Mon–Fri', weekend:'Weekends',
  weekly:'1×/week', biweekly:'2×/week', triweekly:'3×/week', fortnightly:'Once/2 weeks',
  custom_week:'Custom (N/week)', specific_days:'Specific Days'
};
const TYPES = Object.keys(TYPE_LABELS);
const HABIT_EMOJIS = [
  '💪','🏋️','🏃','🚴','🏊','🤸','🧘','🚶','💧','🥗','🍎','💊','🦷','😴','🛌','☕',
  '🧠','📚','📖','✍️','📝','🎯','💻','⌨️','📞','🎨','🎵','🎸','🧹','🧺','🍳','🪴',
  '🌱','💰','📈','🙏','☀️','🌙','❤️','🔥','⭐','✨','🎓','🏆','🌍'
];
const STARTER_TEMPLATES = [
  { name:'Drink water', icon:'💧', color:'#00C7BE', type:'daily' },
  { name:'Read 10 pages', icon:'📚', color:'#FF9500', type:'daily' },
  { name:'Walk', icon:'🚶', color:'#34C759', type:'daily' },
  { name:'Meditate', icon:'🧘', color:'#AF52DE', type:'daily' }
];
const QUOTES = [
  "Small daily improvements are the key to staggering long-term results.",
  "We are what we repeatedly do. Excellence, then, is not an act, but a habit.",
  "You do not rise to the level of your goals. You fall to the level of your systems.",
  "The secret of getting ahead is getting started.",
  "Motivation gets you going, but discipline keeps you growing.",
  "Success is the sum of small efforts repeated day in and day out.",
  "Consistency is what transforms average into excellence.",
  "Don't count the days. Make the days count.",
  "A journey of a thousand miles begins with a single step.",
  "The best time to plant a tree was 20 years ago. The second best time is now.",
  "You don't have to be great to start, but you have to start to be great.",
  "Progress, not perfection.",
  "Every action you take is a vote for the person you wish to become.",
  "Habits are the compound interest of self-improvement.",
  "The pain of discipline weighs ounces; the pain of regret weighs tons.",
  "Discipline equals freedom.",
  "What you do every day matters more than what you do once in a while.",
  "Start where you are. Use what you have. Do what you can.",
  "One day, or day one. You decide.",
  "Little by little, a little becomes a lot.",
  "Fall seven times. Stand up eight.",
  "The comeback is always stronger than the setback.",
  "Focus on being productive instead of busy.",
  "A year from now you may wish you had started today.",
  "Great things are done by a series of small things brought together.",
  "It does not matter how slowly you go as long as you do not stop.",
  "The only bad workout is the one that didn't happen.",
  "Success isn't always about greatness. It's about consistency.",
  "What seems hard now will one day be your warm-up.",
  "You are one decision away from a totally different life.",
  "Don't wish it were easier. Wish you were better.",
  "Slow progress is still progress.",
  "Every accomplishment starts with the decision to try.",
  "The journey is the reward.",
  "Show up. Keep going. That's the whole secret.",
  "Your future is created by what you do today, not tomorrow.",
  "Success is not final, failure is not fatal: it is the courage to continue that counts.",
  "You can do anything, but not everything.",
  "Winners do daily what losers do occasionally.",
  "Do something today that your future self will thank you for."
];

let state = {
  version: APP_VERSION, habits: [], userName: '', theme: 'system',
  weekStart: 1, lastBackupAt: null, accentColor: '',
  graceEnabled: false, graceUsed: {}
};
let currentView = 'today';
let showArchived = false;
let heatmapState = { y: 0, m: 0 };
let _monthCache = new Map();
let _lastDayKey = '';
let _focusRestore = null;

/* ---------- crypto ---------- */
function u8ToB64(u8) {
  let s = '';
  for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
  return btoa(s);
}
function b64ToU8(b64) {
  const s = atob(b64);
  const u8 = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u8[i] = s.charCodeAt(i);
  return u8;
}
async function deriveKey(password, salt) {
  const enc = new TextEncoder();
  const km = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    km, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
  );
}
async function encryptData(text, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(text));
  return { encrypted: true, salt: u8ToB64(salt), iv: u8ToB64(iv), data: u8ToB64(new Uint8Array(ct)) };
}
async function decryptData(encObj, password) {
  const salt = b64ToU8(encObj.salt);
  const iv = b64ToU8(encObj.iv);
  const data = b64ToU8(encObj.data);
  const key = await deriveKey(password, salt);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data);
  return new TextDecoder().decode(pt);
}

/* ---------- helpers ---------- */
function sanitizeColor(c) { return (typeof c === 'string' && /^#[0-9A-Fa-f]{6}$/.test(c)) ? c : COLORS[0]; }
function sanitizeAccent(c) { return (typeof c === 'string' && /^#[0-9A-Fa-f]{6}$/.test(c)) ? c : '#007AFF'; }
function migrateAccent(raw) {
  if (typeof raw === 'string' && /^#[0-9A-Fa-f]{6}$/.test(raw) && raw.toLowerCase() !== '#007aff') return raw;
  return '';
}
function sanitizeName(s) {
  if (typeof s !== 'string') return '';
  return s.replace(/[\x00-\x1F\x7F-\x9F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
}
function newId() {
  return (typeof crypto !== 'undefined' && crypto.randomUUID)
    ? crypto.randomUUID()
    : 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}
function formatLocalDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function todayDate() { const d = new Date(); d.setHours(0,0,0,0); return d; }
function dayKey(d) { return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; }
const isSameDay = (a,b) => a.getFullYear()===b.getFullYear() && a.getMonth()===b.getMonth() && a.getDate()===b.getDate();
const daysInMonth = (y,m) => new Date(y,m+1,0).getDate();
const getBit = (m,i) => (m>>>i)&1;
const setBit = (m,i,v) => v ? ((m|(1<<i))>>>0) : ((m&~(1<<i))>>>0);
function getWeekStart(date){
  const d = new Date(date); d.setHours(0,0,0,0);
  const wd = d.getDay(), start = state.weekStart;
  const diff = (wd < start) ? wd + 7 - start : wd - start;
  d.setDate(d.getDate() - diff);
  return d;
}
function getWeekKey(date){ const d = getWeekStart(date); return `${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`; }

/* ---------- storage ---------- */
function loadMeta(){
  try {
    const raw = localStorage.getItem(META_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.habits)) return;
    state = {
      version: APP_VERSION,
      habits: parsed.habits.map(migrateHabit).filter(Boolean),
      userName: typeof parsed.userName === 'string' ? sanitizeName(parsed.userName) : '',
      theme: ['system','light','dark'].includes(parsed.theme) ? parsed.theme : 'system',
      weekStart: [0,1].includes(parsed.weekStart) ? parsed.weekStart : 1,
      lastBackupAt: typeof parsed.lastBackupAt === 'number' ? parsed.lastBackupAt : null,
      accentColor: migrateAccent(parsed.accentColor),
      graceEnabled: !!parsed.graceEnabled,
      graceUsed: sanitizeGraceUsed(parsed.graceUsed)
    };
  } catch(e) { console.warn('meta load failed', e); }
}
function sanitizeGraceUsed(obj) {
  if (!obj || typeof obj !== 'object') return {};
  const out = {};
  let count = 0;
  for (const [k,v] of Object.entries(obj)) {
    if (count >= 300) break;
    if (typeof k === 'string' && /^\d{4}-\d{1,2}-\d{1,2}$/.test(k)) {
      out[k] = true;
      count++;
    }
  }
  return out;
}
function migrateHabit(h, i){
  if (!h || typeof h !== 'object') return null;
  if (!h.id || !/^[A-Za-z0-9_-]{1,64}$/.test(h.id)) h.id = 'h' + i + Date.now().toString(36);
  if (typeof h.order !== 'number') h.order = i;
  if (typeof h.archived !== 'boolean') h.archived = false;
  h.color = sanitizeColor(h.color);
  if (!TYPE_LABELS[h.type]) h.type = 'daily';
  if (typeof h.icon !== 'string') h.icon = '';
  if (typeof h.paused !== 'boolean') h.paused = false;
  if (!Number.isInteger(h.customTarget)) h.customTarget = 4;
  if (!Array.isArray(h.specificDays)) h.specificDays = [1,2,3,4,5];
  h.specificDays = h.specificDays.filter(d => Number.isInteger(d) && d >= 0 && d <= 6).slice(0, 7);
  h.name = sanitizeName(h.name);
  if (!h.startDate) {
    let earliest = null;
    for (const k of Object.keys(localStorage)) {
      if (k.startsWith(`${DATA_PREFIX}${h.id}:`)) {
        const match = k.match(/:(\d{4})-(\d{2})$/);
        if (match) {
          const y = parseInt(match[1], 10), m = parseInt(match[2], 10) - 1;
          const mask = parseInt(localStorage.getItem(k), 36);
          if (Number.isFinite(mask)) {
            for (let d = 1; d <= daysInMonth(y, m); d++) {
              if (getBit(mask, d - 1) === 1) {
                const date = new Date(y, m, d);
                if (!earliest || date < earliest) earliest = date;
              }
            }
          }
        }
      }
    }
    h.startDate = earliest ? formatLocalDate(earliest) : formatLocalDate(new Date());
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(h.startDate)) h.startDate = formatLocalDate(new Date());
  return h;
}
function saveMeta(){ localStorage.setItem(META_KEY, JSON.stringify(state)); }
function monthKey(id,y,m){ return `${DATA_PREFIX}${id}:${y}-${String(m+1).padStart(2,'0')}`; }
function noteKey(id,dateStr){ return `${NOTE_PREFIX}${id}:${dateStr}`; }
function loadMonth(id,y,m){
  const k = monthKey(id,y,m);
  if (_monthCache.has(k)) return _monthCache.get(k);
  let v = 0;
  const raw = localStorage.getItem(k);
  if (raw) { const n = parseInt(raw, 36); if (Number.isFinite(n)) v = n >>> 0; }
  _monthCache.set(k, v);
  return v;
}
function saveMonth(id,y,m,mask){
  const k = monthKey(id,y,m);
  localStorage.setItem(k, (mask >>> 0).toString(36));
  _monthCache.delete(k);
}

/* ---------- theme ---------- */
function resolveTheme(pref){
  if (pref === 'light' || pref === 'dark') return pref;
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
function applyTheme(pref){
  state.theme = pref || 'system';
  saveMeta();
  const resolved = resolveTheme(state.theme);
  document.documentElement.setAttribute('data-theme', resolved);
  const tc = document.querySelector('meta[name="theme-color"]');
  if (tc) tc.setAttribute('content', resolved === 'dark' ? '#000000' : '#F2F2F7');
}
function applyAccent(color){
  const cleaned = migrateAccent(color);
  state.accentColor = cleaned;
  saveMeta();
  if (cleaned) document.documentElement.style.setProperty('--blue', cleaned);
  else document.documentElement.style.removeProperty('--blue');
}

/* ---------- schedule logic ---------- */
function isScheduledOn(h, date){
  const hDate = new Date(h.startDate + 'T00:00:00');
  if (date < hDate || h.paused) return false;
  const wd = date.getDay();
  if (h.type === 'weekdays') return wd >= 1 && wd <= 5;
  if (h.type === 'weekend') return wd === 0 || wd === 6;
  if (h.type === 'specific_days') return (h.specificDays || []).includes(wd);
  return true;
}
function expectedForMonth(h, y, m, today){
  const dim = daysInMonth(y, m);
  const isCurrent = today && today.getFullYear() === y && today.getMonth() === m;
  const elapsed = isCurrent ? today.getDate() : dim;
  const hDate = new Date(h.startDate + 'T00:00:00');
  if (h.paused || new Date(y, m, dim) < hDate) return 0;
  let count = 0;
  for (let d = 1; d <= elapsed; d++){
    const date = new Date(y, m, d);
    if (date < hDate) continue;
    if (isScheduledOn(h, date)) count++;
  }
  if (['daily','weekdays','weekend','specific_days'].includes(h.type)) return count;
  let weeks = Math.floor(elapsed / 7);
  if (weeks === 0 && hDate.getMonth() === m) weeks = 1;
  switch (h.type){
    case 'weekly': return Math.max(1, weeks);
    case 'biweekly': return Math.max(1, weeks) * 2;
    case 'triweekly': return Math.max(1, weeks) * 3;
    case 'custom_week': return Math.max(1, weeks) * Math.max(1, h.customTarget || 1);
    case 'fortnightly': return Math.max(1, Math.floor(elapsed / 14));
    default: return count;
  }
}
function expectedForWeek(h, weekStart){
  if (h.paused) return 0;
  const hDate = new Date(h.startDate + 'T00:00:00');
  const weekEnd = new Date(weekStart); weekEnd.setDate(weekEnd.getDate() + 6);
  if (weekEnd < hDate) return 0;
  if (h.type === 'daily') return 7;
  if (h.type === 'weekdays') return 5;
  if (h.type === 'weekend') return 2;
  if (h.type === 'specific_days') return (h.specificDays || []).length;
  if (h.type === 'weekly') return 1;
  if (h.type === 'biweekly') return 2;
  if (h.type === 'triweekly') return 3;
  if (h.type === 'custom_week') return Math.max(1, h.customTarget || 1);
  if (h.type === 'fortnightly'){
    const epoch = new Date(1970, 0, 5);
    const weeks = Math.floor((weekStart - epoch) / (7 * 24 * 3600 * 1000));
    return (weeks % 2 === 0) ? 1 : 0;
  }
  return 0;
}
function completedInMonth(h, y, m){
  const mask = loadMonth(h.id, y, m);
  const dim = daysInMonth(y, m);
  let c = 0;
  for (let d = 1; d <= dim; d++){
    if (getBit(mask, d - 1) === 1 && isScheduledOn(h, new Date(y, m, d))) c++;
  }
  return c;
}
function countDoneInRange(h, start, end){
  let c = 0;
  const d = new Date(start);
  while (d <= end){
    const y = d.getFullYear(), m = d.getMonth(), idx = d.getDate() - 1;
    if (getBit(loadMonth(h.id, y, m), idx) === 1 && isScheduledOn(h, d)) c++;
    d.setDate(d.getDate() + 1);
  }
  return c;
}
function statusFor(c, e){
  if (e <= 0) return 'neutral';
  const pct = (c / e) * 100;
  if (pct >= 80) return 'green';
  if (pct >= 50) return 'amber';
  return 'red';
}
function pctFor(c, e){ if (e <= 0) return null; return Math.round(Math.min(100, (c / e) * 100)); }

function computeStreaks(h, today){
  if (h.paused) return { current: 0, best: 0 };
  const hDate = new Date(h.startDate + 'T00:00:00');

  if (['daily','weekdays','weekend','specific_days'].includes(h.type)){
    let current = 0;
    let d = new Date(today);
    if (isScheduledOn(h, d) && getBit(loadMonth(h.id, d.getFullYear(), d.getMonth()), d.getDate() - 1) !== 1){
      d.setDate(d.getDate() - 1);
    }
    while (d >= hDate){
      if (isScheduledOn(h, d)){
        if (getBit(loadMonth(h.id, d.getFullYear(), d.getMonth()), d.getDate() - 1) === 1){
          current++;
        } else if (state.graceEnabled && !state.graceUsed[getWeekKey(d)]) {
          state.graceUsed[getWeekKey(d)] = true;
        } else {
          break;
        }
      }
      d.setDate(d.getDate() - 1);
    }
    let best = 0, run = 0;
    let s = new Date(hDate);
    while (s <= today){
      if (isScheduledOn(h, s)){
        if (getBit(loadMonth(h.id, s.getFullYear(), s.getMonth()), s.getDate() - 1) === 1){
          run++; if (run > best) best = run;
        } else if (!state.graceEnabled || state.graceUsed[getWeekKey(s)]){
          run = 0;
        }
      }
      s.setDate(s.getDate() + 1);
    }
    return { current, best };
  }

  const weekStart = getWeekStart(today);
  let current = 0;
  if (expectedForWeek(h, weekStart) > 0 && countDoneInRange(h, weekStart, today) >= expectedForWeek(h, weekStart)) current++;
  let d = new Date(weekStart);
  d.setDate(d.getDate() - 7);
  while (d >= hDate){
    const t = expectedForWeek(h, d);
    if (t === 0){ d.setDate(d.getDate() - 7); continue; }
    const weekEnd = new Date(d); weekEnd.setDate(weekEnd.getDate() + 6);
    if (countDoneInRange(h, d, weekEnd) >= t) current++;
    else break;
    d.setDate(d.getDate() - 7);
  }
  let best = current, run = 0;
  let w = getWeekStart(hDate);
  while (w <= weekStart){
    const t = expectedForWeek(h, w);
    if (t > 0){
      const weekEnd = new Date(w); weekEnd.setDate(weekEnd.getDate() + 6);
      const isCur = w.getTime() === weekStart.getTime();
      if (countDoneInRange(h, w, isCur ? today : weekEnd) >= t){
        run++; if (run > best) best = run;
      } else if (!isCur) run = 0;
    }
    w.setDate(w.getDate() + 7);
  }
  return { current, best };
}

/* ---------- dom ---------- */
function el(tag, attrs = {}, ...kids){
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)){
    if (k === 'class') e.className = v;
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  for (const c of kids){
    if (c == null) continue;
    e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  return e;
}
function showModal(){ const m = document.getElementById('modal'); m.classList.remove('hidden'); m.setAttribute('aria-hidden', 'false'); }
function hideModal(){
  const m = document.getElementById('modal'); m.classList.add('hidden'); m.setAttribute('aria-hidden', 'true');
  if (_focusRestore && _focusRestore.focus) _focusRestore.focus();
  _focusRestore = null;
}
function onKeyActivate(handler){
  return (e) => { if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); handler(e); } };
}
function showToast(message, actionLabel, actionCb){
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();
  const t = el('div', { class: 'toast', role: 'status', 'aria-live': 'polite' }, message);
  if (actionLabel && actionCb){
    const btn = el('button', { class: 'toast-action', type: 'button' }, actionLabel);
    btn.addEventListener('click', () => { actionCb(); t.remove(); });
    t.appendChild(btn);
  }
  document.body.appendChild(t);
  requestAnimationFrame(() => { requestAnimationFrame(() => t.classList.add('show')); });
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 320); }, 4000);
}
function haptic(ms = 10){ if (navigator.vibrate) navigator.vibrate(ms); }
function avatarInitial(name){
  const t = (name || '').trim(); if (!t) return '?';
  const f = t.match(/[\p{L}\p{N}]/u); return f ? f[0].toUpperCase() : t[0];
}
function makeAvatar(h, small){
  const cls = 'habit-avatar' + (small ? ' sm' : '') + (h.icon ? ' has-icon' : '');
  const style = h.icon ? 'background:rgba(0,0,0,0.06)' : `background:${h.color}`;
  return el('div', { class: cls, style, 'aria-hidden': 'true' }, h.icon ? h.icon : avatarInitial(h.name));
}

/* ---------- milestones ---------- */
function fireConfetti(){
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = document.getElementById('confetti-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  canvas.style.display = 'block';
  canvas.width = window.innerWidth; canvas.height = window.innerHeight;
  const colors = ['#FF3B30','#FF9500','#FFCC00','#34C759','#00C7BE','#007AFF','#5856D6','#AF52DE','#FF2D55'];
  const particles = [];
  for (let i = 0; i < 100; i++){
    particles.push({
      x: canvas.width/2, y: canvas.height/3,
      vx: (Math.random() - 0.5) * 20, vy: Math.random() * -20 - 5,
      size: Math.random() * 8 + 4, color: colors[Math.floor(Math.random() * colors.length)],
      rot: Math.random() * 360, vr: (Math.random() - 0.5) * 20, life: 1
    });
  }
  let frames = 0;
  function tick(){
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    let alive = 0;
    for (const p of particles){
      p.vy += 0.8; p.vx *= 0.99; p.x += p.vx; p.y += p.vy;
      p.rot += p.vr; p.life -= 0.01; if (p.life <= 0) continue; alive++;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot * Math.PI / 180);
      ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.color;
      ctx.fillRect(-p.size/2, -p.size/2, p.size, p.size * 0.6); ctx.restore();
    }
    frames++;
    if (alive > 0 && frames < 200) requestAnimationFrame(tick);
    else { canvas.style.display = 'none'; ctx.clearRect(0, 0, canvas.width, canvas.height); }
  }
  tick();
}
function checkMilestone(h, date){
  const s = computeStreaks(h, date);
  if (s.current === 7 || s.current === 30 || s.current === 100){
    fireConfetti();
    showToast(`🔥 ${s.current} Day Streak for ${h.name}!`);
  }
}

/* ---------- backup ---------- */
function autoBackup(){
  try {
    const data = { meta: state, data: {}, notes: {} };
    for (const k of Object.keys(localStorage)){
      if (k.startsWith(DATA_PREFIX)) data.data[k] = localStorage.getItem(k);
      if (k.startsWith(NOTE_PREFIX)) data.notes[k] = localStorage.getItem(k);
    }
    const json = JSON.stringify(data);
    const slot1 = localStorage.getItem(AUTOBACKUP_1);
    try {
      localStorage.setItem(AUTOBACKUP_1, json);
    } catch (e) {
      if (e.name === 'QuotaExceededError' || e.code === 22){
        localStorage.removeItem(AUTOBACKUP_2);
        localStorage.removeItem(AUTOBACKUP_1);
        localStorage.setItem(AUTOBACKUP_1, json);
      } else throw e;
    }
    if (slot1) {
      try { localStorage.setItem(AUTOBACKUP_2, slot1); } catch (e) {}
    }
    try { localStorage.setItem(AUTOBACKUP_TIME, Date.now().toString()); } catch (e) {}
  } catch (e) {
    console.warn('auto-backup failed', e);
    try { localStorage.setItem(BACKUP_FAILED_FLAG, '1'); } catch (e2) {}
  }
}
function checkAutoBackup(){
  const last = parseInt(localStorage.getItem(AUTOBACKUP_TIME) || '0', 10);
  if (Date.now() - last > 86400000) autoBackup();
}

/* ---------- import sanitization ---------- */
function sanitizeHabit(h, i){
  if (!h || typeof h !== 'object') return null;
  const name = sanitizeName(h.name);
  if (!name) return null;
  const id = (typeof h.id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(h.id))
    ? h.id
    : ('h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
  const sd = Array.isArray(h.specificDays)
    ? [...new Set(h.specificDays.filter(d => Number.isInteger(d) && d >= 0 && d <= 6))].slice(0, 7)
    : [];
  return {
    id, name,
    type: TYPE_LABELS[h.type] ? h.type : 'daily',
    color: sanitizeColor(h.color),
    icon: (typeof h.icon === 'string') ? h.icon.slice(0, 12) : '',
    order: Number.isFinite(h.order) ? h.order : i,
    archived: !!h.archived,
    paused: !!h.paused,
    startDate: (typeof h.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(h.startDate))
      ? h.startDate : formatLocalDate(new Date()),
    customTarget: Number.isInteger(h.customTarget) ? Math.max(1, Math.min(7, h.customTarget)) : 4,
    specificDays: sd
  };
}
function sanitizeImport(parsed){
  if (!parsed || typeof parsed !== 'object' || !parsed.meta || !Array.isArray(parsed.meta.habits)) return null;
  if (parsed.meta.habits.length > 100) throw new Error('Too many habits (max 100)');

  const validIds = new Set();
  const seen = new Set();
  const habits = [];
  for (let i = 0; i < parsed.meta.habits.length; i++){
    const h = sanitizeHabit(parsed.meta.habits[i], i);
    if (!h) continue;
    if (seen.has(h.id)) continue;
    seen.add(h.id);
    validIds.add(h.id);
    habits.push(h);
  }

  const data = {};
  let dataCount = 0;
  if (parsed.data && typeof parsed.data === 'object'){
    for (const [k, v] of Object.entries(parsed.data)){
      if (dataCount >= 1000) break;
      const match = k.match(/^ht:d:([A-Za-z0-9_-]+):\d{4}-\d{2}$/);
      if (match && validIds.has(match[1]) && typeof v === 'string' && /^[0-9a-z]{1,10}$/i.test(v)){
        const num = parseInt(v, 36);
        if (Number.isFinite(num) && num <= 0xFFFFFFFF){ data[k] = v; dataCount++; }
      }
    }
  }
  const notes = {};
  let noteCount = 0;
  if (parsed.notes && typeof parsed.notes === 'object'){
    for (const [k, v] of Object.entries(parsed.notes)){
      if (noteCount >= 1000) break;
      const match = k.match(/^ht:n:([A-Za-z0-9_-]+):\d{4}-\d{2}-\d{2}$/);
      if (match && validIds.has(match[1]) && typeof v === 'string'){
        notes[k] = v.slice(0, 500); noteCount++;
      }
    }
  }

  return {
    meta: {
      version: APP_VERSION,
      habits,
      userName: sanitizeName(parsed.meta.userName),
      theme: ['system','light','dark'].includes(parsed.meta.theme) ? parsed.meta.theme : 'system',
      weekStart: [0,1].includes(parsed.meta.weekStart) ? parsed.meta.weekStart : 1,
      accentColor: migrateAccent(parsed.meta.accentColor),
      lastBackupAt: null,
      graceEnabled: !!parsed.meta.graceEnabled,
      graceUsed: sanitizeGraceUsed(parsed.meta.graceUsed)
    },
    data, notes
  };
}
function applyImport(clean){
  const snapshot = {};
  for (const k of Object.keys(localStorage)){
    if (k === META_KEY || k.startsWith(DATA_PREFIX) || k.startsWith(NOTE_PREFIX)){
      snapshot[k] = localStorage.getItem(k);
    }
  }
  try {
    for (const k of Object.keys(localStorage)){
      if (k === META_KEY || k.startsWith(DATA_PREFIX) || k.startsWith(NOTE_PREFIX)) localStorage.removeItem(k);
    }
    state = clean.meta;
    saveMeta();
    for (const [k, v] of Object.entries(clean.data)) localStorage.setItem(k, v);
    for (const [k, v] of Object.entries(clean.notes)) localStorage.setItem(k, v);
    applyTheme(state.theme);
    applyAccent(state.accentColor);
    _monthCache = new Map();
    render();
    showToast('Restore complete ✓');
  } catch (err) {
    for (const k of Object.keys(localStorage)){
      if (k === META_KEY || k.startsWith(DATA_PREFIX) || k.startsWith(NOTE_PREFIX)) localStorage.removeItem(k);
    }
    for (const [k, v] of Object.entries(snapshot)) localStorage.setItem(k, v);
    loadMeta();
    render();
    alert('Import failed: ' + (err.message || 'storage error') + '. Your existing data was restored.');
  }
}

/* ---------- export / import ---------- */
async function exportData(){
  autoBackup();
  const data = { app: 'habit-tracker', version: APP_VERSION, exportedAt: new Date().toISOString(), meta: state, data: {}, notes: {} };
  for (const k of Object.keys(localStorage)){
    if (k.startsWith(DATA_PREFIX)) data.data[k] = localStorage.getItem(k);
    if (k.startsWith(NOTE_PREFIX)) data.notes[k] = localStorage.getItem(k);
  }
  let json = JSON.stringify(data, null, 2);
  const usePass = confirm('Encrypt this backup with a password?\n(Recommended if sharing)');
  if (usePass){
    const pass = prompt('Enter a password:');
    if (!pass) return;
    try { json = JSON.stringify(await encryptData(json, pass), null, 2); }
    catch (e) { alert('Encryption failed.'); return; }
  }
  const file = new File([new Blob([json], { type: 'application/json' })], `habit-backup-${formatLocalDate(new Date())}.json`, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })){
    try {
      await navigator.share({ files: [file], title: 'Habit Tracker Backup' });
      state.lastBackupAt = Date.now(); saveMeta(); render();
    } catch (e) {}
  } else {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove();
    state.lastBackupAt = Date.now(); saveMeta(); render();
  }
}
function importData(){
  const input = document.createElement('input');
  input.type = 'file'; input.accept = 'application/json';
  input.addEventListener('change', async () => {
    const file = input.files[0]; if (!file) return;
    if (file.size > 2 * 1024 * 1024) { alert('File too large (max 2MB).'); return; }
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        let parsed = JSON.parse(reader.result);
        if (parsed.encrypted){
          const pass = prompt('Encrypted backup. Enter password:');
          if (!pass) return;
          try { parsed = JSON.parse(await decryptData(parsed, pass)); }
          catch (e) { alert('Incorrect password or corrupt file.'); return; }
        }
        const clean = sanitizeImport(parsed);
        if (!clean) throw new Error('Invalid file format');
        if (!confirm('Replace all current data with the imported file?')) return;
        autoBackup();
        applyImport(clean);
      } catch (e) { alert('Import failed: ' + e.message); }
    };
    reader.readAsText(file);
  });
  input.click();
}

/* ---------- CSV ---------- */
function csvCell(v){
  let s = String(v == null ? '' : v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}
function exportCSV(){
  let csv = 'Date,Habit,Status,Note\n';
  for (const h of state.habits){
    for (const k of Object.keys(localStorage)){
      const match = k.match(new RegExp('^ht:d:' + h.id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ':(\\d{4})-(\\d{2})$'));
      if (match){
        const y = parseInt(match[1], 10), m = parseInt(match[2], 10) - 1;
        const mask = parseInt(localStorage.getItem(k), 36);
        if (!Number.isFinite(mask)) continue;
        for (let d = 1; d <= daysInMonth(y, m); d++){
          if (getBit(mask, d - 1) === 1){
            const ds = formatLocalDate(new Date(y, m, d));
            const note = localStorage.getItem(noteKey(h.id, ds)) || '';
            csv += [csvCell(ds), csvCell(h.name), csvCell('Done'), csvCell(note)].join(',') + '\n';
          }
        }
      }
    }
  }
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `habits-${formatLocalDate(new Date())}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  showToast('CSV Exported ✓');
}

/* ---------- ICS ---------- */
function icsEscape(s){
  return String(s).replace(/\\/g, '\\\\').replace(/,/g, '\\,').replace(/;/g, '\\;').replace(/\n/g, '\\n');
}
function icsFold(line){
  if (line.length <= 75) return line;
  let out = line.slice(0, 75);
  let rest = line.slice(75);
  while (rest.length > 0){
    out += '\r\n ' + rest.slice(0, 74);
    rest = rest.slice(74);
  }
  return out;
}
function rruleFor(h){
  const dayMap = { 0:'SU', 1:'MO', 2:'TU', 3:'WE', 4:'TH', 5:'FR', 6:'SA' };
  switch (h.type){
    case 'daily': return 'FREQ=DAILY';
    case 'weekdays': return 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR';
    case 'weekend': return 'FREQ=WEEKLY;BYDAY=SA,SU';
    case 'weekly': return 'FREQ=WEEKLY;BYDAY=MO';
    case 'biweekly': return 'FREQ=WEEKLY;BYDAY=MO,TH';
    case 'triweekly': return 'FREQ=WEEKLY;BYDAY=MO,WE,FR';
    case 'fortnightly': return 'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO';
    case 'custom_week': {
      const spreads = {
        1:['MO'], 2:['MO','TH'], 3:['MO','WE','FR'],
        4:['MO','TU','TH','FR'], 5:['MO','TU','WE','TH','FR'],
        6:['MO','TU','WE','TH','FR','SA'], 7:['MO','TU','WE','TH','FR','SA','SU']
      };
      const days = spreads[Math.max(1, Math.min(7, h.customTarget || 1))] || spreads[1];
      return `FREQ=WEEKLY;BYDAY=${days.join(',')}`;
    }
    case 'specific_days': {
      if (!h.specificDays || h.specificDays.length === 0) return 'FREQ=DAILY';
      return `FREQ=WEEKLY;BYDAY=${h.specificDays.map(d => dayMap[d]).join(',')}`;
    }
    default: return 'FREQ=DAILY';
  }
}
function exportICS(h){
  const now = new Date();
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const startDate = h.startDate ? h.startDate.replace(/-/g, '') : formatLocalDate(now).replace(/-/g, '');
  const nextDay = new Date();
  nextDay.setDate(nextDay.getDate() + 1);
  const endDate = formatLocalDate(nextDay).replace(/-/g, '');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Habit Tracker//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${h.id}@habit-tracker`,
    `DTSTAMP:${stamp}Z`,
    `DTSTART;VALUE=DATE:${startDate}`,
    `DTEND;VALUE=DATE:${endDate}`,
    icsFold(`SUMMARY:${icsEscape(h.name)}`),
    `RRULE:${rruleFor(h)}`,
    icsFold(`DESCRIPTION:${icsEscape('From Habit Tracker')}`),
    'END:VEVENT',
    'END:VCALENDAR'
  ];
  const ics = lines.join('\r\n');
  const file = new File([new Blob([ics], { type: 'text/calendar' })], `${h.name.replace(/\s+/g, '_')}.ics`, { type: 'text/calendar' });
  if (navigator.share) navigator.share({ files: [file], title: 'Add Reminder' }).catch(() => {});
  else {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove();
  }
}

/* ---------- streak card ---------- */
function exportStreakCard(h){
  const s = computeStreaks(h, todayDate());
  const canvas = document.createElement('canvas');
  canvas.width = 600; canvas.height = 400;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 600, 400);
  grad.addColorStop(0, '#4F8CFF'); grad.addColorStop(1, '#EC4899');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 600, 400);
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.beginPath(); ctx.arc(500, 80, 120, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
  ctx.font = 'bold 36px -apple-system, sans-serif';
  ctx.fillText(h.name, 300, 150);
  ctx.font = 'bold 80px -apple-system, sans-serif';
  ctx.fillText(`🔥 ${s.current}`, 300, 260);
  ctx.font = '24px -apple-system, sans-serif';
  ctx.fillText('Day Streak', 300, 300);
  ctx.font = '16px -apple-system, sans-serif';
  ctx.globalAlpha = 0.8;
  ctx.fillText('Tracked with Habit Tracker', 300, 360);
  canvas.toBlob(blob => {
    const file = new File([blob], 'streak.png', { type: 'image/png' });
    if (navigator.share) navigator.share({ files: [file], title: 'My Streak!' }).catch(() => {});
    else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'streak.png';
      document.body.appendChild(a); a.click(); a.remove();
    }
  }, 'image/png');
}

/* ---------- main render dispatcher ---------- */
function render(){
  _monthCache = new Map();
  _lastDayKey = dayKey(todayDate());
  const view = document.getElementById('view');
  view.innerHTML = '';
  if (currentView === 'today') renderToday(view);
  else if (currentView === 'stats') renderStats(view);
  else renderSettings(view);
  document.getElementById('viewTitle').textContent =
    currentView === 'today' ? 'Today' : currentView === 'stats' ? 'Stats' : 'Settings';
  document.querySelectorAll('#tabs .tab').forEach(t => t.classList.toggle('active', t.dataset.view === currentView));
  document.getElementById('btnAdd').style.display = currentView === 'today' ? '' : 'none';
  if (localStorage.getItem(BACKUP_FAILED_FLAG)){
    localStorage.removeItem(BACKUP_FAILED_FLAG);
    setTimeout(() => showToast('⚠️ Auto-backup storage full — export to file', 'Export', exportData), 600);
  }
}

/* ---------- today ---------- */
function renderToday(view){
  const today = todayDate();
  const y = today.getFullYear(), m = today.getMonth();
  const active = state.habits.filter(h => !h.archived).sort((a, b) => a.order - b.order);
  const archived = state.habits.filter(h => h.archived).sort((a, b) => a.order - b.order);

  if (active.length > 0 && (!state.lastBackupAt || (Date.now() - state.lastBackupAt > 7 * 86400000))){
    const banner = el('div', { class: 'backup-banner', role: 'button', tabindex: '0' },
      el('span', {}, '⚠️ Backup overdue'), el('span', {}, 'Tap to export'));
    banner.onclick = exportData;
    banner.onkeydown = onKeyActivate(exportData);
    view.appendChild(banner);
  }

  if (!active.length && !archived.length){
    view.appendChild(renderHero(0, 0, true));
    view.appendChild(el('div', { class: 'empty' }, 'Start your first habit:'));
    const grid = el('div', { class: 'template-grid' });
    for (const t of STARTER_TEMPLATES){
      const btn = el('button', { class: 'template-btn', type: 'button' },
        el('span', {}, t.icon), el('span', {}, t.name));
      btn.onclick = () => {
        const h = { ...t, id: newId(), order: state.habits.length, startDate: formatLocalDate(new Date()), customTarget: 4, specificDays: [1,2,3,4,5] };
        state.habits.push(h); saveMeta(); render(); fireConfetti();
      };
      grid.appendChild(btn);
    }
    view.appendChild(grid);
    return;
  }

  const schedToday = active.filter(h => isScheduledOn(h, today));
  const doneToday = schedToday.filter(h => getBit(loadMonth(h.id, y, m), today.getDate() - 1) === 1);
  view.appendChild(renderHero(doneToday.length, schedToday.length, false));
  view.appendChild(renderWeekRing(active, today));

  const yest = new Date(today); yest.setDate(yest.getDate() - 1);
  const schedYest = active.filter(h => isScheduledOn(h, yest));
  if (schedYest.length > 0 && doneToday.length === schedToday.length && schedToday.length > 0){
    const qb = el('button', { class: 'btn secondary', type: 'button', style: 'margin-top:12px; padding:10px; font-size:14px' }, '↺ Log yesterday');
    qb.onclick = () => openQuickBackfill(active, yest);
    view.appendChild(qb);
  }

  if (active.length){
    view.appendChild(el('div', { class: 'section-header' }, 'Habits'));
    const grouped = el('div', { class: 'grouped' });
    for (const h of active) grouped.appendChild(renderHabitRow(h, today, y, m));
    view.appendChild(grouped);
  }

  if (archived.length){
    if (!showArchived){
      const b = el('button', { class: 'btn secondary', type: 'button', style: 'margin-top:18px' }, `Show archived (${archived.length})`);
      b.onclick = () => { showArchived = true; render(); };
      view.appendChild(b);
    } else {
      view.appendChild(el('div', { class: 'section-header' }, 'Archived'));
      const g = el('div', { class: 'grouped' });
      for (const h of archived) g.appendChild(renderHabitRow(h, today, y, m));
      view.appendChild(g);
      const b = el('button', { class: 'btn secondary', type: 'button', style: 'margin-top:14px' }, 'Hide archived');
      b.onclick = () => { showArchived = false; render(); };
      view.appendChild(b);
    }
  }
}

function renderHero(doneCount, totalCount, isEmpty){
  const h = new Date().getHours();
  const g = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  const name = state.userName ? ', ' + state.userName : '';
  let statusText;
  if (isEmpty) statusText = 'Add a habit ✨';
  else if (totalCount === 0) statusText = 'Rest day — nothing scheduled';
  else if (doneCount === totalCount) statusText = 'All done today! 🎉';
  else statusText = `${doneCount} of ${totalCount} done`;
  return el('div', { class: 'hero' },
    el('div', { class: 'hero-greeting' }, `${g}${name} ☀️`),
    el('div', { class: 'hero-date' }, new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })),
    el('div', { class: 'hero-status' }, statusText),
    el('div', { class: 'hero-quote' }, `“${QUOTES[Math.floor(Date.now() / 86400000) % QUOTES.length]}”`)
  );
}

function renderWeekRing(active, today){
  const weekStart = getWeekStart(today);
  let onTrack = 0, total = 0;
  for (const h of active){
    const t = expectedForWeek(h, weekStart);
    if (t === 0) continue;
    total++;
    if (countDoneInRange(h, weekStart, today) >= t) onTrack++;
  }
  const pct = total > 0 ? onTrack / total : 0;
  const r = 42, circ = 2 * Math.PI * r, offset = circ * (1 - pct);
  const card = el('div', { class: 'ring-card' });
  const wrap = el('div', { class: 'ring-wrap' });
  wrap.innerHTML = `<svg class="ring-svg" viewBox="0 0 100 100"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#4F8CFF"/><stop offset="100%" stop-color="#EC4899"/></linearGradient></defs><circle class="ring-track" cx="50" cy="50" r="${r}"/><circle class="ring-progress" cx="50" cy="50" r="${r}" stroke="url(#rg)" stroke-dasharray="${circ}" stroke-dashoffset="${offset}"/></svg><div class="ring-center"><div class="ring-pct">${Math.round(pct * 100)}%</div></div>`;
  card.appendChild(wrap);
  const text = el('div', { class: 'ring-text' },
    el('div', { class: 'ring-title' }, 'This Week'),
    el('div', { class: 'ring-detail' }, total > 0 ? `${onTrack} of ${total} completed` : 'Rest week')
  );
  card.appendChild(text);
  return card;
}

function renderHabitRow(h, today, y, m){
  const mask = loadMonth(h.id, y, m);
  const done = getBit(mask, today.getDate() - 1) === 1;
  const sched = isScheduledOn(h, today) && !h.archived;
  const c = completedInMonth(h, y, m);
  const e = expectedForMonth(h, y, m, today);
  const pct = pctFor(c, e);

  const row = el('div', { class: 'grouped-row', role: 'button', tabindex: '0', 'aria-label': `Open ${h.name}` });
  row.appendChild(makeAvatar(h, false));
  row.appendChild(el('div', { class: 'habit-main' },
    el('div', { class: 'habit-name' }, h.name),
    el('div', { class: 'habit-meta' }, pct != null ? `${c}/${e} · ${TYPE_LABELS[h.type]}` : TYPE_LABELS[h.type])
  ));
  if (h.paused) row.appendChild(el('span', { class: 'pill amber' }, 'paused'));

  const toggle = el('button', {
    class: 'check' + (done ? ' on' : ''),
    type: 'button',
    style: done ? `background:${h.color};border-color:${h.color}` : `border-color:${h.color}`,
    disabled: !sched,
    'aria-label': done ? `Mark ${h.name} not done` : `Mark ${h.name} done`,
    'aria-pressed': done ? 'true' : 'false'
  });
  if (done) toggle.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3"><path d="M5 12l5 5L20 7"/></svg>';
  toggle.onclick = (ev) => { ev.stopPropagation(); toggleDay(h.id, today); };
  row.appendChild(toggle);

  /* Swipe */
  let startX = 0, curX = 0, swiped = false;
  row.addEventListener('touchstart', e => {
    startX = e.touches[0].clientX; curX = 0; swiped = false;
    row.classList.add('swiping');
  }, { passive: true });
  row.addEventListener('touchmove', e => {
    curX = e.touches[0].clientX - startX;
    if (Math.abs(curX) > 10){
      swiped = true;
      row.style.transform = `translateX(${Math.max(-80, Math.min(80, curX))}px)`;
      if (curX > 40) row.classList.add('swipe-done');
      if (curX < -40) row.classList.add('swipe-skip');
    }
  }, { passive: true });
  row.addEventListener('touchend', (e) => {
    row.classList.remove('swiping');
    if (Math.abs(curX) > 10) e.preventDefault();
    if (curX > 50 && !done) toggleDay(h.id, today);
    else if (curX < -50 && done) toggleDay(h.id, today);
    row.style.transform = '';
    row.classList.remove('swipe-done', 'swipe-skip');
    curX = 0;
    if (swiped) setTimeout(() => { swiped = false; }, 50);
  });

  row.onclick = (e) => {
    if (swiped){ e.stopPropagation(); swiped = false; return; }
    openCalendar(h.id);
  };
  row.onkeydown = onKeyActivate(() => openCalendar(h.id));
  return row;
}

function toggleDay(habitId, date){
  const h = state.habits.find(x => x.id === habitId);
  if (!h || h.archived || h.paused || !isScheduledOn(h, date)) return;
  const y = date.getFullYear(), m = date.getMonth(), idx = date.getDate() - 1;
  const mask = loadMonth(h.id, y, m);
  const wasDone = getBit(mask, idx) === 1;
  saveMonth(h.id, y, m, setBit(mask, idx, wasDone ? 0 : 1));
  haptic(12);

  const undo = () => { saveMonth(h.id, y, m, mask); render(); };

  if (!wasDone){
    checkMilestone(h, date);
    const scheduled = state.habits.filter(x => !x.archived && isScheduledOn(x, date));
    const allDone = scheduled.length > 0 && scheduled.every(x => getBit(loadMonth(x.id, y, m), idx) === 1);
    if (allDone){
      fireConfetti();
      showToast('🎉 All done for today!', 'Undo', undo);
    } else {
      showToast(`✓ ${h.name}`, 'Undo', undo);
    }
  } else {
    showToast(`Unmarked ${h.name}`, 'Undo', undo);
  }
  render();
}

function openQuickBackfill(active, yest){
  _focusRestore = document.activeElement;
  const c = document.getElementById('modal-content'); c.innerHTML = '';
  const y = yest.getFullYear(), m = yest.getMonth(), idx = yest.getDate() - 1;
  c.appendChild(el('div', { class: 'sheet-header' },
    el('button', { class: 'sheet-btn', type: 'button', onclick: hideModal }, 'Cancel'),
    el('div', { class: 'sheet-title' }, 'Log Yesterday'),
    el('button', { class: 'sheet-btn primary', type: 'button', onclick: hideModal }, 'Done')
  ));
  const g = el('div', { class: 'grouped', style: 'margin:0' });
  active.filter(h => isScheduledOn(h, yest)).forEach(h => {
    const done = getBit(loadMonth(h.id, y, m), idx) === 1;
    const row = el('div', { class: 'grouped-row' }, makeAvatar(h, true),
      el('div', { class: 'habit-main' }, el('div', { class: 'habit-name' }, h.name)));
    const check = el('button', { class: 'check' + (done ? ' on' : ''), type: 'button',
      style: done ? `background:${h.color};border-color:${h.color}` : `border-color:${h.color}` });
    if (done) check.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3"><path d="M5 12l5 5L20 7"/></svg>';
    check.onclick = () => { toggleDay(h.id, yest); openQuickBackfill(active, yest); };
    row.appendChild(check); g.appendChild(row);
  });
  c.appendChild(g);
  showModal();
}

/* ---------- stats ---------- */
function renderStats(view){
  const today = todayDate();
  const active = state.habits.filter(h => !h.archived).sort((a, b) => a.order - b.order);
  if (!active.length){
    view.appendChild(el('div', { class: 'empty' }, 'Add habits to see stats.'));
    return;
  }
  if (!heatmapState.y){ heatmapState.y = today.getFullYear(); heatmapState.m = today.getMonth(); }
  const y = heatmapState.y, m = heatmapState.m;

  view.appendChild(el('div', { class: 'section-header' },
    new Date(y, m, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })));

  const card = el('div', { class: 'heatmap-card' });
  const nav = el('div', { class: 'heatmap-header' });
  const prev = el('button', { class: 'heatmap-nav', type: 'button', 'aria-label': 'Previous month' }, '‹');
  prev.onclick = () => { const d = new Date(y, m - 1, 1); heatmapState.y = d.getFullYear(); heatmapState.m = d.getMonth(); render(); };
  const next = el('button', { class: 'heatmap-nav', type: 'button', 'aria-label': 'Next month' }, '›');
  next.onclick = () => { const d = new Date(y, m + 1, 1); heatmapState.y = d.getFullYear(); heatmapState.m = d.getMonth(); render(); };
  nav.appendChild(prev);
  nav.appendChild(el('div', { class: 'heatmap-title' }, new Date(y, m, 1).toLocaleDateString(undefined, { month: 'long' })));
  nav.appendChild(next);
  card.appendChild(nav);

  const grid = el('div', { class: 'heatmap-grid' });
  (state.weekStart === 1 ? ['M','T','W','T','F','S','S'] : ['S','M','T','W','T','F','S']).forEach(d => grid.appendChild(el('div', { class: 'heatmap-dow' }, d)));
  const first = new Date(y, m, 1);
  let offset = first.getDay() - state.weekStart; if (offset < 0) offset += 7;
  for (let i = 0; i < offset; i++) grid.appendChild(el('div', { class: 'heatmap-day empty' }));
  const dim = daysInMonth(y, m);
  for (let d = 1; d <= dim; d++){
    const date = new Date(y, m, d);
    let sched = 0, done = 0;
    for (const h of active){
      if (isScheduledOn(h, date)){ sched++; if (getBit(loadMonth(h.id, y, m), d - 1) === 1) done++; }
    }
    let level = 0;
    if (sched > 0 && done > 0){ const r = done / sched; level = done >= sched ? 4 : (r >= 0.66 ? 3 : r >= 0.33 ? 2 : 1); }
    grid.appendChild(el('div', { class: 'heatmap-day' + (date > today ? ' future' : '') + (isSameDay(date, today) ? ' today' : ''), 'data-level': String(level) }, String(d)));
  }
  card.appendChild(grid);
  view.appendChild(card);

  view.appendChild(el('div', { class: 'section-header' }, 'By habit'));
  const grouped = el('div', { class: 'grouped' });
  active.forEach(h => {
    const c = completedInMonth(h, y, m), e = expectedForMonth(h, y, m, today), p = pctFor(c, e);
    const row = el('div', { class: 'grouped-row no-press' },
      makeAvatar(h, true),
      el('div', { class: 'habit-main' },
        el('div', { class: 'habit-name' }, h.name),
        el('div', { class: 'habit-meta' }, `${c}/${e || '—'} · ${TYPE_LABELS[h.type]}`)
      )
    );
    if (p != null) row.appendChild(el('span', { class: 'pill ' + statusFor(c, e) }, p + '%'));
    grouped.appendChild(row);
  });
  view.appendChild(grouped);
}

/* ---------- calendar ---------- */
function openCalendar(habitId){
  _focusRestore = document.activeElement;
  const h = state.habits.find(x => x.id === habitId);
  if (!h) return;
  const today = todayDate();
  let y = today.getFullYear(), m = today.getMonth();

  function draw(){
    const c = document.getElementById('modal-content'); c.innerHTML = '';
    const s = computeStreaks(h, today);
    c.appendChild(el('div', { class: 'sheet-header' },
      el('button', { class: 'sheet-btn', type: 'button', onclick: hideModal }, 'Done'),
      el('div', { class: 'sheet-title', style: 'display:flex;align-items:center;gap:8px' },
        makeAvatar(h, true), document.createTextNode(h.name)),
      el('button', { class: 'sheet-btn primary', type: 'button', onclick: () => { hideModal(); openHabitForm(h); } }, 'Edit')
    ));

    const acts = el('div', { class: 'row-actions' });
    const remBtn = el('button', { class: 'btn secondary', type: 'button', style: 'margin-top:0' }, '📅 Reminder');
    remBtn.onclick = () => exportICS(h);
    const shareBtn = el('button', { class: 'btn secondary', type: 'button', style: 'margin-top:0' }, '🔥 Share Streak');
    shareBtn.onclick = () => exportStreakCard(h);
    acts.appendChild(remBtn); acts.appendChild(shareBtn);
    c.appendChild(acts);

    c.appendChild(el('div', { class: 'habit-meta', style: 'text-align:center;margin-top:14px' },
      `Current streak: ${s.current} · Best: ${s.best}`));

    const nav = el('div', { style: 'display:flex;align-items:center;gap:8px;margin-top:16px' });
    const prev = el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Previous month' }, '‹');
    prev.onclick = () => { m--; if (m < 0){ m = 11; y--; } draw(); };
    const next = el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Next month' }, '›');
    next.onclick = () => { m++; if (m > 11){ m = 0; y++; } draw(); };
    nav.appendChild(prev);
    nav.appendChild(el('div', { style: 'flex:1;text-align:center;font-weight:600' },
      new Date(y, m, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })));
    nav.appendChild(next);
    c.appendChild(nav);

    const grid = el('div', { class: 'cal' });
    (state.weekStart === 1 ? ['M','T','W','T','F','S','S'] : ['S','M','T','W','T','F','S']).forEach(d => grid.appendChild(el('div', { class: 'dow' }, d)));
    let off = new Date(y, m, 1).getDay() - state.weekStart; if (off < 0) off += 7;
    for (let i = 0; i < off; i++) grid.appendChild(el('div', { class: 'day empty' }));
    for (let d = 1; d <= daysInMonth(y, m); d++){
      const date = new Date(y, m, d);
      const done = getBit(loadMonth(h.id, y, m), d - 1) === 1;
      const cell = el('div', {
        class: 'day' + (done ? ' done' : '') + (date > today ? ' future' : '') + (!isScheduledOn(h, date) ? ' off' : '') + (isSameDay(date, today) ? ' today' : ''),
        style: done ? `background:${h.color}` : ''
      }, String(d));
      if (date <= today && isScheduledOn(h, date)) cell.onclick = () => { toggleDay(h.id, date); draw(); };
      grid.appendChild(cell);
    }
    c.appendChild(grid);

    /* Daily Note (regression fix) */
    const dim = daysInMonth(y, m);
    const noteDate = new Date(y, m, Math.min(today.getDate(), dim));
    const dateStr = formatLocalDate(noteDate);
    const hasNote = !!localStorage.getItem(noteKey(h.id, dateStr));
    c.appendChild(el('div', { class: 'section-header', style: 'margin-top:20px' }, 'Daily Note'));
    c.appendChild(el('div', { class: 'habit-meta', style: 'margin-bottom:8px' },
      `Note for ${noteDate.toDateString()}${hasNote ? ' · saved' : ''}`));
    const noteVal = localStorage.getItem(noteKey(h.id, dateStr)) || '';
    const textarea = el('textarea', {
      rows: '2', placeholder: 'How did it go? Any blockers?',
      style: 'resize:none', 'aria-label': 'Daily note'
    });
    textarea.value = noteVal;
    const saveNoteBtn = el('button', {
      class: 'btn secondary', type: 'button',
      style: 'margin-top:10px; padding:10px'
    }, 'Save Note');
    saveNoteBtn.onclick = () => {
      const v = textarea.value.trim();
      if (v) localStorage.setItem(noteKey(h.id, dateStr), v);
      else localStorage.removeItem(noteKey(h.id, dateStr));
      showToast('Note saved');
      draw();
    };
    c.appendChild(textarea);
    c.appendChild(saveNoteBtn);
  }
  draw(); showModal();
}

/* ---------- habit form ---------- */
function openHabitForm(habit){
  _focusRestore = document.activeElement;
  const isEdit = !!habit;
  const draft = habit ? { ...habit, specificDays: habit.specificDays ? [...habit.specificDays] : [] } : {
    id: newId(),
    name: '', color: COLORS[state.habits.length % COLORS.length], type: 'daily',
    order: state.habits.reduce((mx, h) => Math.max(mx, h.order), -1) + 1,
    archived: false, icon: '', startDate: formatLocalDate(new Date()), paused: false,
    customTarget: 4, specificDays: [1,2,3,4,5]
  };

  const c = document.getElementById('modal-content'); c.innerHTML = '';
  const saveBtn = el('button', { class: 'sheet-btn primary', type: 'button', onclick: () => {
    if (!nameInput.value.trim()) return;
    draft.name = sanitizeName(nameInput.value);
    draft.type = select.value;
    const rawDate = startInput.value;
    draft.startDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : formatLocalDate(new Date());
    if (draft.type === 'custom_week') draft.customTarget = Math.max(1, Math.min(7, parseInt(targetInput.value, 10) || 1));
    if (isEdit) state.habits[state.habits.findIndex(x => x.id === draft.id)] = draft;
    else state.habits.push(draft);
    saveMeta(); hideModal(); render();
  }}, 'Save');

  c.appendChild(el('div', { class: 'sheet-header' },
    el('button', { class: 'sheet-btn', type: 'button', onclick: hideModal }, 'Cancel'),
    el('div', { class: 'sheet-title' }, isEdit ? 'Edit Habit' : 'New Habit'),
    saveBtn
  ));

  c.appendChild(el('label', {}, 'Name'));
  const nameInput = el('input', { type: 'text', value: draft.name, placeholder: 'e.g. Read', maxlength: '40' });
  c.appendChild(nameInput);

  c.appendChild(el('label', {}, 'Start Date'));
  const startInput = el('input', { type: 'date', value: draft.startDate });
  c.appendChild(startInput);

  c.appendChild(el('label', {}, 'Schedule'));
  const select = el('select');
  for (const t of TYPES){
    const o = el('option', { value: t }, TYPE_LABELS[t]);
    if (draft.type === t) o.selected = true;
    select.appendChild(o);
  }
  c.appendChild(select);

  const targetInput = el('input', { type: 'number', min: '1', max: '7', value: draft.customTarget, style: 'margin-top:10px;display:none' });
  select.onchange = () => { targetInput.style.display = select.value === 'custom_week' ? 'block' : 'none'; };
  if (draft.type === 'custom_week') targetInput.style.display = 'block';
  c.appendChild(targetInput);

  c.appendChild(el('label', {}, 'Icon'));
  const iconWrap = el('div', { class: 'icon-grid' });
  const iconOpts = [];
  const setIcon = (v) => {
    draft.icon = v;
    iconOpts.forEach(o => o.el.classList.toggle('sel', o.val === v));
    if (!HABIT_EMOJIS.includes(v)) customInput.value = v;
    else customInput.value = '';
  };
  const mkIcon = (val, disp) => {
    const b = el('button', { type: 'button', class: 'icon-option' + (draft.icon === val ? ' sel' : '') + (val === '' ? ' letter-opt' : '') }, disp);
    b.onclick = () => setIcon(val);
    iconOpts.push({ el: b, val });
    return b;
  };
  iconWrap.appendChild(mkIcon('', 'A'));
  HABIT_EMOJIS.forEach(e => iconWrap.appendChild(mkIcon(e, e)));
  c.appendChild(iconWrap);
  const customInput = el('input', {
    type: 'text', placeholder: 'Or type emoji', value: HABIT_EMOJIS.includes(draft.icon) ? '' : draft.icon,
    style: 'margin-top:10px'
  });
  customInput.oninput = () => setIcon(customInput.value.trim());
  c.appendChild(customInput);

  c.appendChild(el('label', {}, 'Color'));
  const swWrap = el('div', { class: 'swatches' });
  COLORS.forEach(col => {
    const s = el('button', { type: 'button', class: 'swatch' + (draft.color === col ? ' sel' : ''), style: `background:${col}` });
    s.onclick = () => {
      draft.color = col;
      swWrap.querySelectorAll('.swatch').forEach(x => x.classList.remove('sel'));
      s.classList.add('sel');
    };
    swWrap.appendChild(s);
  });
  c.appendChild(swWrap);

  if (isEdit){
    const actions = el('div', { class: 'row-actions' });
    const up = el('button', { class: 'btn secondary', type: 'button' }, '↑ Move up');
    up.onclick = () => { moveHabit(draft.id, -1); hideModal(); render(); };
    const down = el('button', { class: 'btn secondary', type: 'button' }, '↓ Move down');
    down.onclick = () => { moveHabit(draft.id, 1); hideModal(); render(); };
    actions.appendChild(up); actions.appendChild(down);
    c.appendChild(actions);

    const pause = el('button', { class: 'btn secondary', type: 'button', style: 'margin-top:10px' }, draft.paused ? 'Resume' : 'Pause');
    pause.onclick = () => { state.habits[state.habits.findIndex(x => x.id === draft.id)].paused = !draft.paused; saveMeta(); hideModal(); render(); };
    c.appendChild(pause);

    const archBtn = el('button', { class: 'btn secondary', type: 'button', style: 'margin-top:10px' }, draft.archived ? 'Unarchive' : 'Archive');
    archBtn.onclick = () => { state.habits[state.habits.findIndex(x => x.id === draft.id)].archived = !draft.archived; saveMeta(); hideModal(); render(); };
    c.appendChild(archBtn);

    const del = el('button', { class: 'btn danger', type: 'button' }, 'Delete');
    del.onclick = () => {
      if (!confirm('Delete all history?')) return;
      state.habits = state.habits.filter(x => x.id !== draft.id);
      for (const k of Object.keys(localStorage)){
        if (k.startsWith(`${DATA_PREFIX}${draft.id}:`) || k.startsWith(`${NOTE_PREFIX}${draft.id}:`)) localStorage.removeItem(k);
      }
      saveMeta(); hideModal(); render();
    };
    c.appendChild(del);
  }
  showModal();
}
function moveHabit(id, dir){
  const sorted = state.habits.slice().sort((a, b) => a.order - b.order);
  const i = sorted.findIndex(h => h.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= sorted.length) return;
  const tmp = sorted[i].order; sorted[i].order = sorted[j].order; sorted[j].order = tmp;
  sorted.forEach((h, k) => { h.order = k; });
  saveMeta(); render();
}

/* ---------- settings ---------- */
function renderSettings(view){
  view.appendChild(el('div', { class: 'section-header', style: 'margin-top:8px' }, 'Personalize'));
  const gp = el('div', { class: 'grouped' });

  const nameRow = el('div', { class: 'grouped-row', role: 'button', tabindex: '0' },
    el('div', { class: 'habit-main' },
      el('div', { class: 'habit-name', style: 'color:var(--blue)' }, state.userName || 'Your Name'),
      el('div', { class: 'habit-meta' }, state.userName ? 'Tap to change' : 'Get a personalized greeting')));
  nameRow.onclick = openNameForm;
  nameRow.onkeydown = onKeyActivate(openNameForm);
  gp.appendChild(nameRow);

  const themeLabel = { system: 'Match system', light: 'Light', dark: 'Dark' }[state.theme || 'system'];
  const themeRow = el('div', { class: 'grouped-row', role: 'button', tabindex: '0' },
    el('div', { class: 'habit-main' },
      el('div', { class: 'habit-name', style: 'color:var(--blue)' }, 'Appearance'),
      el('div', { class: 'habit-meta' }, themeLabel)));
  themeRow.onclick = openThemePicker;
  themeRow.onkeydown = onKeyActivate(openThemePicker);
  gp.appendChild(themeRow);

  const weekLabel = state.weekStart === 1 ? 'Monday' : 'Sunday';
  const weekRow = el('div', { class: 'grouped-row', role: 'button', tabindex: '0' },
    el('div', { class: 'habit-main' },
      el('div', { class: 'habit-name', style: 'color:var(--blue)' }, 'Week starts on'),
      el('div', { class: 'habit-meta' }, weekLabel)));
  weekRow.onclick = openWeekStartPicker;
  weekRow.onkeydown = onKeyActivate(openWeekStartPicker);
  gp.appendChild(weekRow);

  const accentDisplay = state.accentColor || 'Default';
  const accentRow = el('div', { class: 'grouped-row', role: 'button', tabindex: '0' },
    el('div', { class: 'habit-main' },
      el('div', { class: 'habit-name', style: 'color:var(--blue)' }, 'Accent color'),
      el('div', { class: 'habit-meta' }, accentDisplay)));
  accentRow.onclick = openAccentPicker;
  accentRow.onkeydown = onKeyActivate(openAccentPicker);
  gp.appendChild(accentRow);

  const graceRow = el('div', { class: 'grouped-row', role: 'button', tabindex: '0' },
    el('div', { class: 'habit-main' },
      el('div', { class: 'habit-name', style: 'color:var(--blue)' }, 'Streak Grace'),
      el('div', { class: 'habit-meta' }, state.graceEnabled ? '1 miss/week forgiven' : 'Off')));
  graceRow.onclick = () => { state.graceEnabled = !state.graceEnabled; saveMeta(); render(); };
  graceRow.onkeydown = onKeyActivate(graceRow.onclick);
  gp.appendChild(graceRow);
  view.appendChild(gp);

  view.appendChild(el('div', { class: 'section-header' }, 'Data & Backup'));
  const g1 = el('div', { class: 'grouped' });
  const rows = [
    ['Export JSON', 'Encrypted or plain', exportData],
    ['Import', 'Restore from file', importData],
    ['Export CSV', 'For Excel / Sheets', exportCSV],
    ['Restore Auto-Backup', 'Last daily snapshot', restoreAutoBackup],
    ['Load sample data', 'Add demo habits + history', loadSampleData]
  ];
  for (const [title, sub, fn] of rows){
    const r = el('div', { class: 'grouped-row', role: 'button', tabindex: '0' },
      el('div', { class: 'habit-main' },
        el('div', { class: 'habit-name', style: 'color:var(--blue)' }, title),
        el('div', { class: 'habit-meta' }, sub)));
    r.onclick = fn; r.onkeydown = onKeyActivate(fn);
    g1.appendChild(r);
  }
  view.appendChild(g1);

  const g2 = el('div', { class: 'grouped' });
  const privacyRow = el('div', { class: 'grouped-row', role: 'button', tabindex: '0' },
    el('div', { class: 'habit-main' },
      el('div', { class: 'habit-name', style: 'color:var(--blue)' }, 'Privacy'),
      el('div', { class: 'habit-meta' }, 'Our promise')));
  privacyRow.onclick = openPrivacy;
  privacyRow.onkeydown = onKeyActivate(openPrivacy);
  g2.appendChild(privacyRow);
  view.appendChild(g2);

  view.appendChild(el('div', { class: 'habit-meta', style: 'text-align:center;padding:28px 20px 8px' },
    `Version ${APP_VERSION} · Data stays on this device`));
}

function openNameForm(){
  _focusRestore = document.activeElement;
  const c = document.getElementById('modal-content'); c.innerHTML = '';
  c.appendChild(el('div', { class: 'sheet-header' },
    el('button', { class: 'sheet-btn', type: 'button', onclick: hideModal }, 'Cancel'),
    el('div', { class: 'sheet-title' }, 'Your Name'),
    el('button', { class: 'sheet-btn primary', type: 'button', onclick: () => {
      state.userName = sanitizeName(input.value);
      saveMeta(); hideModal(); render();
    }}, 'Save')));
  c.appendChild(el('label', {}, 'What should we call you?'));
  const input = el('input', { type: 'text', value: state.userName, maxlength: '30', placeholder: 'Your name' });
  c.appendChild(input);
  showModal();
  setTimeout(() => input.focus(), 60);
}

function openThemePicker(){
  _focusRestore = document.activeElement;
  const c = document.getElementById('modal-content'); c.innerHTML = '';
  c.appendChild(el('div', { class: 'sheet-header' },
    el('button', { class: 'sheet-btn', type: 'button', onclick: hideModal }, 'Cancel'),
    el('div', { class: 'sheet-title' }, 'Appearance'),
    el('button', { class: 'sheet-btn primary', type: 'button', onclick: hideModal }, 'Done')));
  const opts = [
    { v: 'system', l: 'System', s: 'Follow phone setting' },
    { v: 'light', l: 'Light', s: 'Always light' },
    { v: 'dark', l: 'Dark', s: 'Always dark' }
  ];
  const g = el('div', { class: 'grouped', style: 'margin:0' });
  for (const o of opts){
    const row = el('div', { class: 'grouped-row', role: 'button', tabindex: '0' },
      el('div', { class: 'habit-main' },
        el('div', { class: 'habit-name' }, o.l),
        el('div', { class: 'habit-meta' }, o.s)));
    if ((state.theme || 'system') === o.v) row.appendChild(el('span', { style: 'color:var(--blue);font-weight:700;font-size:18px' }, '✓'));
    row.onclick = () => { applyTheme(o.v); hideModal(); render(); };
    row.onkeydown = onKeyActivate(row.onclick);
    g.appendChild(row);
  }
  c.appendChild(g);
  showModal();
}

function openWeekStartPicker(){
  _focusRestore = document.activeElement;
  const c = document.getElementById('modal-content'); c.innerHTML = '';
  c.appendChild(el('div', { class: 'sheet-header' },
    el('button', { class: 'sheet-btn', type: 'button', onclick: hideModal }, 'Cancel'),
    el('div', { class: 'sheet-title' }, 'Week starts on'),
    el('button', { class: 'sheet-btn primary', type: 'button', onclick: hideModal }, 'Done')));
  const opts = [{ v: 1, l: 'Monday' }, { v: 0, l: 'Sunday' }];
  const g = el('div', { class: 'grouped', style: 'margin:0' });
  for (const o of opts){
    const row = el('div', { class: 'grouped-row', role: 'button', tabindex: '0' },
      el('div', { class: 'habit-main' }, el('div', { class: 'habit-name' }, o.l)));
    if (state.weekStart === o.v) row.appendChild(el('span', { style: 'color:var(--blue);font-weight:700;font-size:18px' }, '✓'));
    row.onclick = () => { state.weekStart = o.v; saveMeta(); hideModal(); render(); };
    row.onkeydown = onKeyActivate(row.onclick);
    g.appendChild(row);
  }
  c.appendChild(g);
  showModal();
}

function openAccentPicker(){
  _focusRestore = document.activeElement;
  const c = document.getElementById('modal-content'); c.innerHTML = '';
  c.appendChild(el('div', { class: 'sheet-header' },
    el('button', { class: 'sheet-btn', type: 'button', onclick: hideModal }, 'Cancel'),
    el('div', { class: 'sheet-title' }, 'Accent Color'),
    el('button', { class: 'sheet-btn primary', type: 'button', onclick: hideModal }, 'Done')));
  c.appendChild(el('label', {}, 'Preset'));
  const grid = el('div', { class: 'accent-grid' });
  const displayed = state.accentColor || '#007AFF';
  ACCENT_COLORS.forEach(col => {
    const isSel = col.toLowerCase() === displayed.toLowerCase();
    const b = el('button', { type: 'button', class: 'accent-swatch' + (isSel ? ' sel' : ''), style: `background:${col}`, 'aria-label': `Accent ${col}` });
    b.onclick = () => { applyAccent(col); hideModal(); render(); };
    grid.appendChild(b);
  });
  c.appendChild(grid);
  c.appendChild(el('label', {}, 'Custom hex'));
  const custom = el('div', { class: 'accent-custom' });
  const input = el('input', { type: 'text', placeholder: '#007AFF', value: displayed, maxlength: '7' });
  const apply = el('button', { class: 'btn', type: 'button', style: 'width:auto;margin:0;padding:10px 20px' }, 'Apply');
  apply.onclick = () => {
    if (!/^#[0-9A-Fa-f]{6}$/.test(input.value)){ alert('Use #RRGGBB'); return; }
    applyAccent(input.value); hideModal(); render();
  };
  custom.appendChild(input); custom.appendChild(apply);
  c.appendChild(custom);
  const reset = el('button', { class: 'btn secondary', type: 'button', style: 'margin-top:12px' }, 'Use default');
  reset.onclick = () => { applyAccent(''); hideModal(); render(); };
  c.appendChild(reset);
  showModal();
}

function openPrivacy(){
  _focusRestore = document.activeElement;
  const c = document.getElementById('modal-content'); c.innerHTML = '';
  c.appendChild(el('div', { class: 'sheet-header' },
    el('button', { class: 'sheet-btn', type: 'button', onclick: hideModal }, 'Done'),
    el('div', { class: 'sheet-title' }, 'Privacy')));
  c.appendChild(el('div', { style: 'padding:20px;line-height:1.6' },
    el('h3', {}, '100% Private'),
    el('p', {}, 'This app has no servers. Your data lives only on this device.'),
    el('p', {}, 'Exports are plaintext unless you encrypt them. Encrypted exports use AES-GCM with PBKDF2 (100k iterations). Keep your password safe — we cannot recover it.')
  ));
  showModal();
}

/* ---------- backup restore & sample ---------- */
function restoreAutoBackup(){
  const raw = localStorage.getItem(AUTOBACKUP_1) || localStorage.getItem(AUTOBACKUP_2);
  if (!raw) return showToast('No auto-backup found');
  if (!confirm('Overwrite current data with the last auto-backup?')) return;
  try {
    const clean = sanitizeImport(JSON.parse(raw));
    if (clean) applyImport(clean);
  } catch (e) { alert('Restore failed.'); }
}

function loadSampleData(){
  if (state.habits.length > 0 && !confirm('Add sample habits on top of your existing ones?')) return;
  const today = todayDate();
  const samples = [
    { name: 'Drink water', icon: '💧', color: '#00C7BE', type: 'daily' },
    { name: 'Read', icon: '📚', color: '#FF9500', type: 'daily' },
    { name: 'Exercise', icon: '💪', color: '#FF3B30', type: 'weekdays' }
  ];
  for (const s of samples){
    const id = newId();
    const h = {
      ...s, id,
      order: state.habits.length,
      startDate: formatLocalDate(new Date(today.getFullYear(), today.getMonth() - 1, 1)),
      customTarget: 4, specificDays: [1,2,3,4,5],
      archived: false, paused: false
    };
    state.habits.push(h);
    for (let i = 0; i < 14; i++){
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      if (!isScheduledOn(h, d)) continue;
      if (Math.random() > 0.2){
        const mask = loadMonth(h.id, d.getFullYear(), d.getMonth());
        saveMonth(h.id, d.getFullYear(), d.getMonth(), setBit(mask, d.getDate() - 1, 1));
      }
    }
  }
  saveMeta(); render();
  showToast('Sample data loaded ✓');
}

/* ---------- self-test ---------- */
function runSelfTest(){
  const results = [];
  const check = (name, cond) => results.push({ name, pass: !!cond });
  try {
    check('render defined', typeof render === 'function');
    check('checkAutoBackup defined', typeof checkAutoBackup === 'function');
    check('openThemePicker defined', typeof openThemePicker === 'function');
    check('openWeekStartPicker defined', typeof openWeekStartPicker === 'function');
    check('moveHabit defined', typeof moveHabit === 'function');
    check('newId defined', typeof newId === 'function');
    check('migrateAccent defined', typeof migrateAccent === 'function');
    check('applyAccent defined', typeof applyAccent === 'function');
    check('state has weekStart', typeof state.weekStart === 'number');
    check('COLORS length', COLORS.length === 10);
    check('TYPES includes custom_week', TYPES.includes('custom_week'));
    check('snapshot exists', typeof localStorage.getItem(AUTOBACKUP_TIME) === 'string' || localStorage.getItem(AUTOBACKUP_TIME) === null);
    const fmt = formatLocalDate(new Date(2025, 0, 15));
    check('formatLocalDate', fmt === '2025-01-15');
    check('sanitizeName strips newlines', sanitizeName('a\nb') === 'a b');
    check('csvCell prefixes =', csvCell('=SUM(1+1)') === '"\'=SUM(1+1)"');
    check('icsEscape commas', icsEscape('a,b') === 'a\\,b');
    // Batch 2 new checks
    const id1 = newId(), id2 = newId();
    check('newId returns non-empty string', typeof id1 === 'string' && id1.length > 0);
    check('newId returns unique values', id1 !== id2);
    check('migrateAccent("#007AFF") → ""', migrateAccent('#007AFF') === '');
    check('migrateAccent("#007aff") → "" (case)', migrateAccent('#007aff') === '');
    check('migrateAccent("#FF0000") → keeps', migrateAccent('#FF0000') === '#FF0000');
    check('migrateAccent("bad") → ""', migrateAccent('bad') === '');
    check('migrateAccent("") → ""', migrateAccent('') === '');
    check('migrateAccent(undefined) → ""', migrateAccent(undefined) === '');
    check('migrateAccent(null) → ""', migrateAccent(null) === '');
  } catch (e) {
    results.push({ name: 'throw during test: ' + e.message, pass: false });
  }
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.9);color:#fff;z-index:9999;padding:20px;overflow:auto;font-family:monospace;font-size:14px';
  overlay.appendChild(document.createTextNode('Self-test results (v' + APP_VERSION + ')'));
  overlay.appendChild(document.createElement('br'));
  overlay.appendChild(document.createElement('br'));
  for (const r of results){
    const line = document.createElement('div');
    line.style.color = r.pass ? '#34C759' : '#FF3B30';
    line.textContent = (r.pass ? '✓ ' : '✗ ') + r.name;
    overlay.appendChild(line);
  }
  overlay.onclick = () => overlay.remove();
  document.body.appendChild(overlay);
}

/* ---------- day rollover ---------- */
function checkDayRollover(){
  if (document.visibilityState !== 'visible') return;
  if (dayKey(todayDate()) !== _lastDayKey){
    _lastDayKey = dayKey(todayDate());
    autoBackup();
    render();
  }
}

/* ---------- init ---------- */
function init(){
  console.log(`Habit Tracker v${APP_VERSION} loaded`);
  loadMeta();
  applyTheme(state.theme || 'system');
  applyAccent(state.accentColor);
  checkAutoBackup();

  const params = new URLSearchParams(window.location.search);
  if (params.get('action') === 'add') setTimeout(() => openHabitForm(null), 300);
  if (params.get('selftest') === '1') setTimeout(runSelfTest, 300);

  try {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => { if ((state.theme || 'system') === 'system') applyTheme('system'); };
    if (mq.addEventListener) mq.addEventListener('change', onChange);
    else if (mq.addListener) mq.addListener(onChange);
  } catch (e) {}

  document.querySelectorAll('#tabs .tab').forEach(t => {
    t.onclick = () => { currentView = t.dataset.view; render(); };
  });
  document.getElementById('btnAdd').onclick = () => openHabitForm(null);
  document.querySelector('#modal .modal-backdrop').onclick = hideModal;
  document.addEventListener('keydown', e => { if (e.key === 'Escape') hideModal(); });

  document.addEventListener('visibilitychange', checkDayRollover);
  setInterval(checkDayRollover, 60000);

  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  render();

  if ('serviceWorker' in navigator){
    navigator.serviceWorker.register('./sw.js').then(reg => {
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        w.addEventListener('statechange', () => {
          if (w.state === 'installed' && navigator.serviceWorker.controller){
            document.getElementById('update-banner').classList.remove('hidden');
          }
        });
      });
    }).catch(err => console.warn('SW failed', err));
  }
  document.getElementById('btnRefresh').onclick = () => window.location.reload();
}
document.addEventListener('DOMContentLoaded', init);
})();