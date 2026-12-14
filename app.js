(() => {
'use strict';

const META_KEY = 'ht:meta:v1';
const DATA_PREFIX = 'ht:d:';
const NOTE_PREFIX = 'ht:n:';
const AUTOBACKUP_1 = 'ht:autobackup_1';
const AUTOBACKUP_2 = 'ht:autobackup_2';
const AUTOBACKUP_TIME = 'ht:autobackup_time';
const APP_VERSION = 5;
const COLORS = ['#FF3B30','#FF9500','#FFCC00','#34C759','#00C7BE','#007AFF','#5856D6','#AF52DE','#FF2D55','#8E8E93'];
const TYPE_LABELS = {
  daily:'Daily', weekdays:'Mon–Fri', weekend:'Weekends',
  weekly:'1×/week', biweekly:'2×/week', triweekly:'3×/week', fortnightly:'Once/2 weeks',
  custom_week:'Custom (N/week)', specific_days:'Specific Days'
};
const TYPES = Object.keys(TYPE_LABELS);
const HABIT_EMOJIS = [
  '💪','🏋️','🏃','🚴','🏊','🤸','🧘','🚶',
  '💧','🥗','🍎','💊','🦷','😴','🛌','☕',
  '🧠','📚','📖','✍️','📝','🎯',
  '💻','⌨️','📞','🎨','🎵','🎸',
  '🧹','🧺','🍳','🪴','🌱',
  '💰','📈','🙏','☀️','🌙','❤️',
  '🔥','⭐','✨','🎓','🏆','🌍'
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
  weekStart: 1, lastBackupAt: null, accentColor: '#007AFF', graceEnabled: false,
  graceUsed: {} 
};
let currentView = 'today';
let showArchived = false;
let calState = { habitId:null, y:0, m:0 };
let heatmapState = { y:0, m:0 };
let _monthCache = new Map();
let _lastDayKey = '';
let _focusRestore = null;

/* ---------- Crypto & Helpers ---------- */
async function deriveKey(password, salt) {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" }, keyMaterial, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
async function encryptData(text, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt);
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(text));
  return { encrypted: true, salt: btoa(String.fromCharCode(...salt)), iv: btoa(String.fromCharCode(...iv)), data: btoa(String.fromCharCode(...new Uint8Array(ciphertext))) };
}
async function decryptData(encObj, password) {
  const salt = new Uint8Array(atob(encObj.salt).split('').map(c=>c.charCodeAt(0)));
  const iv = new Uint8Array(atob(encObj.iv).split('').map(c=>c.charCodeAt(0)));
  const data = new Uint8Array(atob(encObj.data).split('').map(c=>c.charCodeAt(0)));
  const key = await deriveKey(password, salt);
  const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, data);
  return new TextDecoder().decode(plaintext);
}

function sanitizeColor(c) { return (typeof c === 'string' && /^#[0-9A-Fa-f]{6}$/.test(c)) ? c : COLORS[0]; }
function formatLocalDate(d) { 
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; 
}
function todayDate(){ const d=new Date(); d.setHours(0,0,0,0); return d; }
function dayKey(d){ return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; }
const isSameDay = (a,b) => a.getFullYear()===b.getFullYear() && a.getMonth()===b.getMonth() && a.getDate()===b.getDate();
const daysInMonth = (y,m) => new Date(y,m+1,0).getDate();
const getBit = (m,i) => (m>>>i)&1;
const setBit = (m,i,v) => v ? ((m|(1<<i))>>>0) : ((m&~(1<<i))>>>0);

function getWeekStart(date){
  const d = new Date(date); d.setHours(0,0,0,0);
  const wd = d.getDay();
  const start = state.weekStart;
  const diff = (wd < start) ? wd + 7 - start : wd - start;
  d.setDate(d.getDate() - diff);
  return d;
}
function getWeekKey(date) {
  const d = getWeekStart(date);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

/* ---------- Storage ---------- */
function loadMeta(){
  try{
    const raw = localStorage.getItem(META_KEY);
    if(!raw) return;
    const parsed = JSON.parse(raw);
    if(!parsed || !Array.isArray(parsed.habits)) return;
    
    state = { 
      version: APP_VERSION, 
      habits: parsed.habits.map(migrateHabit).filter(Boolean), 
      userName: typeof parsed.userName === 'string' ? parsed.userName : '', 
      theme: ['system','light','dark'].includes(parsed.theme) ? parsed.theme : 'system',
      weekStart: [0,1].includes(parsed.weekStart) ? parsed.weekStart : 1,
      lastBackupAt: parsed.lastBackupAt || null,
      accentColor: sanitizeColor(parsed.accentColor || '#007AFF'),
      graceEnabled: !!parsed.graceEnabled,
      graceUsed: (parsed.graceUsed && typeof parsed.graceUsed === 'object') ? parsed.graceUsed : {}
    };
  }catch(e){ console.warn('meta load failed', e); }
}
function migrateHabit(h, i){
  if(!h || typeof h !== 'object') return null;
  if(!h.id) h.id = 'h'+i+Date.now().toString(36);
  if(typeof h.order !== 'number') h.order = i;
  if(typeof h.archived !== 'boolean') h.archived = false;
  h.color = sanitizeColor(h.color);
  if(!TYPE_LABELS[h.type]) h.type = 'daily';
  if(typeof h.icon !== 'string') h.icon = '';
  if(typeof h.paused !== 'boolean') h.paused = false;
  
  if(!h.startDate) {
    // Migration: Infer start date from earliest history bitmask
    let earliest = null;
    for(const k of Object.keys(localStorage)) {
      if(k.startsWith(`${DATA_PREFIX}${h.id}:`)) {
        const match = k.match(/:(\d{4})-(\d{2})$/);
        if(match) {
          const y = parseInt(match[1]), m = parseInt(match[2]) - 1;
          const mask = parseInt(localStorage.getItem(k), 36);
          for(let d = 1; d <= daysInMonth(y, m); d++) {
            if(getBit(mask, d-1) === 1) {
              const date = new Date(y, m, d);
              if(!earliest || date < earliest) earliest = date;
            }
          }
        }
      }
    }
    h.startDate = earliest ? formatLocalDate(earliest) : formatLocalDate(new Date());
  }
  return h;
}
function saveMeta(){ localStorage.setItem(META_KEY, JSON.stringify(state)); }
function monthKey(id,y,m){ return `${DATA_PREFIX}${id}:${y}-${String(m+1).padStart(2,'0')}`; }
function noteKey(id,dateStr){ return `${NOTE_PREFIX}${id}:${dateStr}`; }
function loadMonth(id,y,m){
  const k = monthKey(id,y,m);
  if(_monthCache.has(k)) return _monthCache.get(k);
  let v = 0;
  const raw = localStorage.getItem(k);
  if(raw){ const n = parseInt(raw,36); if(Number.isFinite(n)) v = n>>>0; }
  _monthCache.set(k, v);
  return v;
}
function saveMonth(id,y,m,mask){
  const k = monthKey(id,y,m);
  localStorage.setItem(k,(mask>>>0).toString(36));
  _monthCache.delete(k);
}

/* ---------- Theme & UI ---------- */
function resolveTheme(pref){ return pref === 'system' ? (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : pref; }
function applyTheme(pref){
  state.theme = pref || 'system'; saveMeta();
  const resolved = resolveTheme(state.theme);
  document.documentElement.setAttribute('data-theme', resolved);
  document.querySelector('meta[name="theme-color"]').setAttribute('content', resolved === 'dark' ? '#000000' : '#F2F2F7');
}
function applyAccent(color) {
  state.accentColor = sanitizeColor(color); saveMeta();
  document.documentElement.style.setProperty('--blue', state.accentColor);
}

/* ---------- Logic Engine ---------- */
function isScheduledOn(h,date){
  const hDate = new Date(h.startDate + 'T00:00:00'); 
  if (date < hDate || h.paused) return false;
  const wd = date.getDay();
  if(h.type==='weekdays') return wd>=1 && wd<=5;
  if(h.type==='weekend')  return wd===0 || wd===6;
  if(h.type==='specific_days') return (h.specificDays || []).includes(wd);
  return true;
}
function expectedForMonth(h,y,m,today){
  const dim = daysInMonth(y,m);
  const isCurrent = today && today.getFullYear()===y && today.getMonth()===m;
  const elapsed = isCurrent ? today.getDate() : dim;
  const hDate = new Date(h.startDate + 'T00:00:00');
  if (h.paused || (new Date(y,m,dim) < hDate)) return 0;
  let count = 0;
  for(let d=1;d<=elapsed;d++){
    const date = new Date(y,m,d);
    if (date < hDate) continue;
    if(isScheduledOn(h,date)) count++;
  }
  if (['daily','weekdays','weekend','specific_days'].includes(h.type)) return count;
  let weeks = Math.floor(elapsed/7);
  if(weeks === 0 && hDate.getMonth() === m) weeks = 1; 
  switch(h.type){
    case 'weekly': return Math.max(1, weeks);
    case 'biweekly': return Math.max(1, weeks) * 2;
    case 'triweekly': return Math.max(1, weeks) * 3;
    case 'custom_week': return Math.max(1, weeks) * (h.customTarget || 1);
    case 'fortnightly': return Math.max(1, Math.floor(elapsed/14));
    default: return count;
  }
}
function expectedForWeek(h,weekStart){
  if (h.paused) return 0;
  const hDate = new Date(h.startDate + 'T00:00:00');
  const weekEnd = new Date(weekStart); weekEnd.setDate(weekEnd.getDate()+6);
  if (weekEnd < hDate) return 0;
  if(h.type==='daily') return 7;
  if(h.type==='weekdays') return 5;
  if(h.type==='weekend') return 2;
  if(h.type==='specific_days') return (h.specificDays||[]).length;
  if(h.type==='weekly') return 1;
  if(h.type==='biweekly') return 2;
  if(h.type==='triweekly') return 3;
  if(h.type==='custom_week') return h.customTarget || 1;
  if(h.type==='fortnightly'){
    const epochMonday = new Date(1970,0,5);
    const weeks = Math.floor((weekStart-epochMonday)/(7*24*3600*1000));
    return (weeks % 2 === 0) ? 1 : 0;
  }
  return 0;
}
function completedInMonth(h,y,m){
  const mask = loadMonth(h.id,y,m);
  const dim = daysInMonth(y,m);
  let c=0;
  for(let d=1;d<=dim;d++){
    if(getBit(mask,d-1)===1 && isScheduledOn(h,new Date(y,m,d))) c++;
  }
  return c;
}
function countDoneInRange(h,start,end){
  let c=0;
  const d = new Date(start);
  while(d<=end){
    const y=d.getFullYear(), m=d.getMonth(), idx=d.getDate()-1;
    if(getBit(loadMonth(h.id,y,m),idx)===1 && isScheduledOn(h,d)) c++;
    d.setDate(d.getDate()+1);
  }
  return c;
}
function statusFor(c,e){
  if(e<=0) return 'neutral';
  const pct=(c/e)*100;
  if(pct>=80) return 'green';
  if(pct>=50) return 'amber';
  return 'red';
}
function pctFor(c,e){ if(e<=0) return null; return Math.round(Math.min(100,(c/e)*100)); }

function computeStreaks(h,today){
  if (h.paused) return { current: 0, best: 0 };
  const hDate = new Date(h.startDate + 'T00:00:00');

  if(['daily', 'weekdays', 'weekend', 'specific_days'].includes(h.type)){
    let current=0;
    let d=new Date(today);
    if(isScheduledOn(h,d) && getBit(loadMonth(h.id,d.getFullYear(),d.getMonth()), d.getDate()-1) !== 1) {
      d.setDate(d.getDate()-1);
    }
    while(d >= hDate){
      if(isScheduledOn(h,d)){
        if(getBit(loadMonth(h.id,d.getFullYear(),d.getMonth()),d.getDate()-1)===1) {
          current++;
        } else {
          // Streak Grace Logic
          if (state.graceEnabled) {
            const wk = getWeekKey(d);
            if (!state.graceUsed[wk]) {
              state.graceUsed[wk] = true; // Mark grace used for this week
              // Don't break, just continue (acts as forgiven)
            } else {
              break;
            }
          } else {
            break;
          }
        }
      }
      d.setDate(d.getDate()-1);
    }
    let best=0, run=0;
    let s = new Date(hDate);
    while(s <= today){
      if(isScheduledOn(h,s)){
        if(getBit(loadMonth(h.id,s.getFullYear(),s.getMonth()),s.getDate()-1)===1){
          run++; if(run>best) best=run;
        } else {
          if (!state.graceEnabled || state.graceUsed[getWeekKey(s)]) {
            run = 0;
          }
        }
      }
      s.setDate(s.getDate()+1);
    }
    return { current, best };
  }

  const weekStart = getWeekStart(today);
  let current = 0;
  const curTarget = expectedForWeek(h, weekStart);
  if(curTarget > 0 && countDoneInRange(h, weekStart, today) >= curTarget) current++;
  
  let d = new Date(weekStart);
  d.setDate(d.getDate() - 7);
  while(d >= hDate){
    const t = expectedForWeek(h, d);
    if(t === 0){ d.setDate(d.getDate()-7); continue; }
    const weekEnd = new Date(d); weekEnd.setDate(weekEnd.getDate()+6);
    if(countDoneInRange(h, d, weekEnd) >= t) current++;
    else break;
    d.setDate(d.getDate()-7);
  }
  
  let best = current, run = 0;
  let s = new Date(hDate); s = getWeekStart(s);
  let w = new Date(s);
  while(w <= weekStart){
    const t = expectedForWeek(h, w);
    if(t > 0){
      const weekEnd = new Date(w); weekEnd.setDate(weekEnd.getDate()+6);
      const endClamped = (w.getTime() === weekStart.getTime()) ? today : weekEnd;
      if(countDoneInRange(h, w, endClamped) >= t){
        run++; if(run>best) best=run;
      } else if(w.getTime() !== weekStart.getTime()) {
        run = 0;
      }
    }
    w.setDate(w.getDate() + 7);
  }
  return { current, best };
}

/* ---------- DOM Helpers ---------- */
function el(tag,attrs={},...kids){
  const e=document.createElement(tag);
  for(const [k,v] of Object.entries(attrs)){
    if(k==='class') e.className=v;
    else if(k.startsWith('on') && typeof v==='function') e.addEventListener(k.slice(2),v);
    else if(v===true) e.setAttribute(k,'');
    else if(v!==false && v!=null) e.setAttribute(k,v);
  }
  for(const c of kids){
    if(c==null) continue;
    e.appendChild(typeof c==='string' ? document.createTextNode(c) : c);
  }
  return e;
}
function showModal(){ const m=document.getElementById('modal'); m.classList.remove('hidden'); m.setAttribute('aria-hidden','false'); }
function hideModal(){ 
  const m=document.getElementById('modal'); m.classList.add('hidden'); m.setAttribute('aria-hidden','true'); 
  if(_focusRestore && _focusRestore.focus) _focusRestore.focus();
  _focusRestore = null;
}
function onKeyActivate(handler){ return (e) => { if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); handler(e); } }; }

function showToast(message, actionLabel, actionCb){
  const existing = document.querySelector('.toast');
  if(existing) existing.remove();
  const t = el('div',{class:'toast',role:'status','aria-live':'polite'}, message);
  if (actionLabel && actionCb) {
    const btn = el('button', {class:'toast-action', type:'button'}, actionLabel);
    btn.addEventListener('click', () => { actionCb(); t.remove(); });
    t.appendChild(btn);
  }
  document.body.appendChild(t);
  requestAnimationFrame(()=>{ requestAnimationFrame(()=>t.classList.add('show')); });
  setTimeout(()=>{ t.classList.remove('show'); setTimeout(()=>t.remove(), 320); }, 4000);
}
function haptic(ms=10){ if(navigator.vibrate) navigator.vibrate(ms); }
function avatarInitial(name){ const t = (name||'').trim(); if(!t) return '?'; const f = t.match(/[\p{L}\p{N}]/u); return f ? f[0].toUpperCase() : t[0]; }
function makeAvatar(h, small){
  const cls = 'habit-avatar'+(small?' sm':'')+(h.icon?' has-icon':'');
  const style = h.icon ? `background:rgba(0,0,0,0.06)` : `background:${h.color}`;
  return el('div',{class:cls,style,'aria-hidden':'true'}, h.icon ? h.icon : avatarInitial(h.name));
}

/* ---------- Milestones & Confetti ---------- */
function fireConfetti() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = document.getElementById('confetti-canvas');
  const ctx = canvas.getContext('2d');
  canvas.style.display = 'block';
  canvas.width = window.innerWidth; canvas.height = window.innerHeight;
  const particles = [];
  const colors = ['#FF3B30','#FF9500','#FFCC00','#34C759','#00C7BE','#007AFF','#5856D6','#AF52DE','#FF2D55'];
  for(let i=0; i<100; i++) {
    particles.push({
      x: canvas.width/2, y: canvas.height/3,
      vx: (Math.random()-0.5)*20, vy: Math.random()*-20 - 5,
      size: Math.random()*8+4, color: colors[Math.floor(Math.random()*colors.length)],
      rot: Math.random()*360, vr: (Math.random()-0.5)*20, life: 1
    });
  }
  let frames = 0;
  function tick() {
    ctx.clearRect(0,0,canvas.width,canvas.height);
    let alive = 0;
    for(const p of particles) {
      p.vy += 0.8; p.vx *= 0.99; p.x += p.vx; p.y += p.vy;
      p.rot += p.vr; p.life -= 0.01; if(p.life <= 0) continue; alive++;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot * Math.PI/180);
      ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.color;
      ctx.fillRect(-p.size/2, -p.size/2, p.size, p.size*0.6); ctx.restore();
    }
    frames++;
    if(alive > 0 && frames < 200) requestAnimationFrame(tick);
    else { canvas.style.display = 'none'; ctx.clearRect(0,0,canvas.width,canvas.height); }
  }
  tick();
}
function checkMilestone(h, date) {
  const s = computeStreaks(h, date);
  if (s.current === 7 || s.current === 30 || s.current === 100) {
    fireConfetti();
    showToast(`🔥 ${s.current} Day Streak for ${h.name}! Keep it up!`);
  }
}

/* ---------- Auto Backup & Atomic Import ---------- */
function autoBackup() {
  try {
    const data = { meta: state, data: {}, notes: {} };
    for(const k of Object.keys(localStorage)){
      if(k.startsWith(DATA_PREFIX)) data.data[k] = localStorage.getItem(k);
      if(k.startsWith(NOTE_PREFIX)) data.notes[k] = localStorage.getItem(k);
    }
    const json = JSON.stringify(data);
    
    // Rotate backups
    const slot1 = localStorage.getItem(AUTOBACKUP_1);
    if (slot1) localStorage.setItem(AUTOBACKUP_2, slot1);
    localStorage.setItem(AUTOBACKUP_1, json);
    localStorage.setItem(AUTOBACKUP_TIME, Date.now().toString());
  } catch(e) { console.warn('Auto-backup failed', e); }
}

function sanitizeImport(parsed) {
  if(!parsed || typeof parsed !== 'object' || !parsed.meta || !Array.isArray(parsed.meta.habits)) return null;
  if (parsed.meta.habits.length > 100) throw new Error("Too many habits");
  
  const validIds = new Set();
  const habits = parsed.meta.habits.map(h => {
    if(!h || typeof h !== 'object') return null;
    const name = (typeof h.name === 'string') ? h.name.slice(0, 40).trim() : '';
    if(!name) return null;
    const id = (typeof h.id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(h.id)) ? h.id : ('h'+Date.now().toString(36)+Math.random().toString(36).slice(2,6));
    validIds.add(id);
    
    // Clamp numbers and arrays
    let ct = Number.isFinite(h.customTarget) ? Math.floor(h.customTarget) : 1;
    ct = Math.max(1, Math.min(7, ct)); // Clamp 1-7
    let sd = Array.isArray(h.specificDays) ? h.specificDays.filter(d => d>=0 && d<=6) : [];
    sd = [...new Set(sd)]; // Deduplicate

    return {
      id, name,
      type: TYPE_LABELS[h.type] ? h.type : 'daily',
      color: sanitizeColor(h.color),
      icon: (typeof h.icon === 'string') ? h.icon.slice(0, 12) : '',
      order: Number.isFinite(h.order) ? h.order : 0,
      archived: !!h.archived, paused: !!h.paused,
      startDate: (typeof h.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(h.startDate)) ? h.startDate : formatLocalDate(new Date()),
      customTarget: ct, specificDays: sd
    };
  }).filter(Boolean);

  const data = {};
  if(parsed.data && typeof parsed.data === 'object'){
    for(const [k,v] of Object.entries(parsed.data)){
      const match = k.match(/^ht:d:([A-Za-z0-9_-]+):\d{4}-\d{2}$/);
      if(match && validIds.has(match[1]) && typeof v === 'string' && /^[0-9a-z]{1,10}$/i.test(v)){
        if(parseInt(v, 36) <= 0xFFFFFFFF) data[k] = v;
      }
    }
  }
  const notes = {};
  if(parsed.notes && typeof parsed.notes === 'object'){
    for(const [k,v] of Object.entries(parsed.notes)){
      const match = k.match(/^ht:n:([A-Za-z0-9_-]+):\d{4}-\d{2}-\d{2}$/);
      if(match && validIds.has(match[1]) && typeof v === 'string') notes[k] = v.slice(0, 500);
    }
  }
  
  const userName = typeof parsed.meta.userName === 'string' ? parsed.meta.userName.slice(0, 30) : '';
  const theme = ['system','light','dark'].includes(parsed.meta.theme) ? parsed.meta.theme : 'system';
  const weekStart = [0,1].includes(parsed.meta.weekStart) ? parsed.meta.weekStart : 1;
  const accentColor = sanitizeColor(parsed.meta.accentColor || '#007AFF');
  
  return { meta: { version: APP_VERSION, habits, userName, theme, weekStart, accentColor, lastBackupAt: null, graceEnabled: !!parsed.meta.graceEnabled, graceUsed: parsed.meta.graceUsed || {} }, data, notes };
}

function applyImport(clean) {
  // Snapshot backup before destructive write
  const snapshot = {};
  for(const k of Object.keys(localStorage)) {
    if(k===META_KEY || k.startsWith(DATA_PREFIX) || k.startsWith(NOTE_PREFIX)) snapshot[k] = localStorage.getItem(k);
  }

  try {
    for(const k of Object.keys(localStorage)){
      if(k===META_KEY || k.startsWith(DATA_PREFIX) || k.startsWith(NOTE_PREFIX)) localStorage.removeItem(k);
    }
    
    state = clean.meta; 
    saveMeta();
    for(const [k,v] of Object.entries(clean.data)) localStorage.setItem(k,v);
    for(const [k,v] of Object.entries(clean.notes)) localStorage.setItem(k,v);
    
    applyTheme(state.theme);
    applyAccent(state.accentColor);
    render(); showToast('Restore complete ✓');
  } catch (err) {
    // Rollback on failure
    for(const k of Object.keys(localStorage)){
      if(k===META_KEY || k.startsWith(DATA_PREFIX) || k.startsWith(NOTE_PREFIX)) localStorage.removeItem(k);
    }
    for(const [k,v] of Object.entries(snapshot)) localStorage.setItem(k,v);
    loadMeta(); render();
    alert("Import failed: storage limit reached or data corrupt. Your existing data was safely restored.");
  }
}

/* ---------- Export / Import / Share ---------- */
async function exportData(){
  autoBackup(); // Snapshot current state just in case
  const data = { app:'habit-tracker', version:APP_VERSION, exportedAt:new Date().toISOString(), meta:state, data:{}, notes:{} };
  for(const k of Object.keys(localStorage)){
    if(k.startsWith(DATA_PREFIX)) data.data[k] = localStorage.getItem(k);
    if(k.startsWith(NOTE_PREFIX)) data.notes[k] = localStorage.getItem(k);
  }
  let json = JSON.stringify(data, null, 2);
  
  const usePass = confirm("Encrypt this backup with a password?\n(Recommended if sharing)");
  if (usePass) {
    const pass = prompt("Enter a password:");
    if (!pass) return;
    try {
      const enc = await encryptData(json, pass);
      json = JSON.stringify(enc, null, 2);
    } catch(e) { alert("Encryption failed."); return; }
  }

  const file = new File([new Blob([json], {type:'application/json'})], `habit-backup-${formatLocalDate(new Date())}.json`, {type:'application/json'});
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Habit Tracker Backup' });
      state.lastBackupAt = Date.now(); saveMeta(); render();
    } catch(e) {}
  } else {
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove();
    state.lastBackupAt = Date.now(); saveMeta(); render();
  }
}

function importData(){
  const input = document.createElement('input'); input.type='file'; input.accept='application/json';
  input.addEventListener('change', async () => {
    const file = input.files[0]; if(!file) return;
    if (file.size > 2 * 1024 * 1024) { alert("File too large (max 2MB)."); return; }
    
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        let parsed = JSON.parse(reader.result);
        
        if (parsed.encrypted) {
          const pass = prompt("This backup is encrypted. Enter password:");
          if (!pass) return;
          try {
            const decrypted = await decryptData(parsed, pass);
            parsed = JSON.parse(decrypted);
          } catch(e) { alert("Incorrect password or corrupt file."); return; }
        }
        
        const clean = sanitizeImport(parsed);
        if(!clean) throw new Error('Invalid file format');
        if(!confirm('Replace all current data with the imported file?')) return;
        
        autoBackup(); // Pre-import snapshot
        applyImport(clean);
      } catch(e) { alert('Import failed: ' + e.message); }
    };
    reader.readAsText(file);
  });
  input.click();
}

function exportCSV() {
  let csv = "Date,Habit Name,Status,Note\n";
  const allHabits = state.habits;
  for (const h of allHabits) {
    for (const k of Object.keys(localStorage)) {
      const match = k.match(new RegExp(`^ht:d:${h.id}:(\\d{4})-(\\d{2})$`));
      if (match) {
        const y = parseInt(match[1]), m = parseInt(match[2]) - 1;
        const mask = parseInt(localStorage.getItem(k), 36);
        for (let d = 1; d <= daysInMonth(y, m); d++) {
          if (getBit(mask, d-1) === 1) {
            const dateStr = formatLocalDate(new Date(y, m, d));
            const note = localStorage.getItem(noteKey(h.id, dateStr)) || "";
            csv += `"${dateStr}","${h.name.replace(/"/g, '""')}","Done","${note.replace(/"/g, '""')}"\n`;
          }
        }
      }
    }
  }
  const blob = new Blob([csv], {type: 'text/csv'});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `habits-export-${formatLocalDate(new Date())}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  showToast('CSV Exported ✓');
}

function exportICS(h) {
  const rrule = h.type === 'daily' ? 'FREQ=DAILY' : h.type === 'weekly' ? 'FREQ=WEEKLY' : 'FREQ=DAILY';
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Habit Tracker//EN',
    'BEGIN:VEVENT', `UID:${h.id}@habit-tracker`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g,'').split('.')[0]}Z`,
    `DTSTART:${new Date().toISOString().replace(/[-:]/g,'').split('.')[0]}Z`,
    `SUMMARY:${h.name}`, `RRULE:${rrule}`,
    'END:VEVENT', 'END:VCALENDAR'
  ].join('\r\n');
  const file = new File([new Blob([ics], {type:'text/calendar'})], `${h.name.replace(/\s+/g, '_')}.ics`, {type:'text/calendar'});
  if (navigator.share) navigator.share({ files: [file], title: 'Add Reminder' }).catch(()=>{});
  else { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); }
}

function exportStreakCard(h) {
  const s = computeStreaks(h, todayDate());
  const canvas = document.createElement('canvas'); canvas.width = 600; canvas.height = 400;
  const ctx = canvas.getContext('2d');
  
  const grad = ctx.createLinearGradient(0,0,600,400);
  grad.addColorStop(0, '#4F8CFF'); grad.addColorStop(1, '#EC4899');
  ctx.fillStyle = grad; ctx.fillRect(0,0,600,400);
  
  ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.beginPath(); ctx.arc(500, 80, 120, 0, Math.PI*2); ctx.fill();
  
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
  ctx.font = 'bold 36px -apple-system, sans-serif';
  ctx.fillText(h.name, 300, 150);
  
  ctx.font = 'bold 80px -apple-system, sans-serif';
  ctx.fillText(`🔥 ${s.current}`, 300, 260);
  
  ctx.font = '24px -apple-system, sans-serif';
  ctx.fillText('Day Streak', 300, 300);
  
  ctx.font = '16px -apple-system, sans-serif'; ctx.globalAlpha = 0.8;
  ctx.fillText('Tracked with Habit Tracker', 300, 360);
  
  canvas.toBlob(blob => {
    const file = new File([blob], 'streak.png', {type:'image/png'});
    if (navigator.share) navigator.share({ files: [file], title: 'My Streak!' }).catch(()=>{});
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'streak.png'; a.click(); }
  }, 'image/png');
}

function renderToday(view){
  const today=todayDate();
  const y=today.getFullYear(), m=today.getMonth();
  const active = state.habits.filter(h=>!h.archived).sort((a,b)=>a.order-b.order);
  
  if(!state.lastBackupAt || (Date.now() - state.lastBackupAt > 7 * 86400000)) {
    const b = el('div',{class:'backup-banner', role:'button', tabindex:'0'}, 
      el('span',{}, '⚠️ Backup overdue'), el('span',{}, 'Tap to export'));
    b.onclick = exportData; b.onkeydown = onKeyActivate(exportData);
    view.appendChild(b);
  }

  if(!active.length) {
    view.appendChild(renderHero(0,0,true));
    view.appendChild(el('div',{class:'empty'}, 'Start your first habit:'));
    const grid = el('div',{class:'template-grid'});
    for (const t of STARTER_TEMPLATES) {
      const btn = el('button', {class:'template-btn', type:'button'}, 
        el('span',{}, t.icon), el('span',{}, t.name));
      btn.onclick = () => {
        const h = { ...t, id: crypto.randomUUID(), order: 0, startDate: formatLocalDate(new Date()) };
        state.habits.push(h); saveMeta(); render();
        fireConfetti();
      };
      grid.appendChild(btn);
    }
    view.appendChild(grid);
    return;
  }

  const schedToday = active.filter(h => isScheduledOn(h, today));
  const doneToday = schedToday.filter(h => getBit(loadMonth(h.id,y,m), today.getDate()-1) === 1);
  view.appendChild(renderHero(doneToday.length, schedToday.length, false));
  view.appendChild(renderWeekRing(active,today));
  
  // Quick Backfill
  const yest = new Date(today); yest.setDate(yest.getDate()-1);
  const schedYest = active.filter(h => isScheduledOn(h, yest));
  if (schedYest.length > 0 && doneToday.length === schedToday.length && schedToday.length > 0) {
    const qb = el('button', {class:'btn secondary', style:'margin-top:12px; padding:10px; font-size:14px'}, '↺ Log yesterday');
    qb.onclick = () => openQuickBackfill(active, yest);
    view.appendChild(qb);
  }

  view.appendChild(el('div',{class:'section-header'},'Habits'));
  const grouped = el('div',{class:'grouped'});
  for(const h of active) grouped.appendChild(renderHabitRow(h,today,y,m));
  view.appendChild(grouped);
}

function renderHero(doneCount, totalCount, isEmpty){
  const h = new Date().getHours();
  const g = h<12 ? 'Good morning' : h<17 ? 'Good afternoon' : 'Good evening';
  const name = state.userName ? `, ${state.userName}` : '';
  const hero = el('div',{class:'hero'},
    el('div',{class:'hero-greeting'}, `${g}${name} ☀️`),
    el('div',{class:'hero-date'}, new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})),
    el('div',{class:'hero-status'}, isEmpty ? 'Add a habit ✨' : doneCount===totalCount ? 'All done today! 🎉' : `${doneCount} of ${totalCount} done`),
    el('div',{class:'hero-quote'}, `“${QUOTES[Math.floor(Date.now()/86400000)%QUOTES.length]}”`)
  );
  return hero;
}

function renderWeekRing(active,today){
  const weekStart = getWeekStart(today);
  let onTrack = 0, total = 0;
  for(const h of active){
    const t = expectedForWeek(h, weekStart);
    if (t === 0) continue;
    total++;
    if (countDoneInRange(h, weekStart, today) >= t) onTrack++;
  }
  const pct = total > 0 ? onTrack/total : 0;
  const r = 42, circ = 2*Math.PI*r, offset = circ*(1-pct);
  
  const card = el('div',{class:'ring-card'});
  const wrap = el('div',{class:'ring-wrap'});
  wrap.innerHTML = `<svg class="ring-svg" viewBox="0 0 100 100"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#4F8CFF"/><stop offset="100%" stop-color="#EC4899"/></linearGradient></defs><circle class="ring-track" cx="50" cy="50" r="${r}"/><circle class="ring-progress" cx="50" cy="50" r="${r}" stroke="url(#rg)" stroke-dasharray="${circ}" stroke-dashoffset="${offset}"/></svg><div class="ring-center"><div class="ring-pct">${Math.round(pct*100)}%</div></div>`;
  card.appendChild(wrap);
  
  const text = el('div',{class:'ring-text'},
    el('div',{class:'ring-title'}, 'This Week'),
    el('div',{class:'ring-detail'}, total > 0 ? `${onTrack} of ${total} completed` : 'Rest week')
  );
  card.appendChild(text);
  return card;
}

function renderHabitRow(h,today,y,m){
  const mask = loadMonth(h.id,y,m);
  const done = getBit(mask,today.getDate()-1)===1;
  const sched = isScheduledOn(h,today) && !h.archived;
  const pct = pctFor(completedInMonth(h,y,m), expectedForMonth(h,y,m,today));

  const row = el('div',{class:'grouped-row',role:'button',tabindex:'0'});
  row.appendChild(makeAvatar(h,false));
  row.appendChild(el('div',{class:'habit-main'},
    el('div',{class:'habit-name'}, h.name),
    el('div',{class:'habit-meta'}, pct!=null ? `${completedInMonth(h,y,m)}/${expectedForMonth(h,y,m,today)} · ${TYPE_LABELS[h.type]}` : TYPE_LABELS[h.type])
  ));
  
  const toggle = el('button',{class:'check'+(done?' on':''),style:done?`background:${h.color};border-color:${h.color}`:`border-color:${h.color}`,disabled:!sched,type:'button'});
  if(done) toggle.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3"><path d="M5 12l5 5L20 7"/></svg>';
  toggle.onclick = (e) => { e.stopPropagation(); toggleDay(h.id,today); };
  row.appendChild(toggle);

  // Swipe logic
  let startX = 0, currentX = 0;
  row.addEventListener('touchstart', e => { startX = e.touches[0].clientX; row.classList.add('swiping'); }, {passive:true});
  row.addEventListener('touchmove', e => {
    currentX = e.touches[0].clientX - startX;
    if (Math.abs(currentX) > 10) {
      row.style.transform = `translateX(${Math.max(-80, Math.min(80, currentX))}px)`;
      if (currentX > 40) row.classList.add('swipe-done');
      if (currentX < -40) row.classList.add('swipe-skip');
    }
  }, {passive:true});
  row.addEventListener('touchend', () => {
    row.classList.remove('swiping');
    if (currentX > 50) { if(!done) toggleDay(h.id, today); }
    else if (currentX < -50) { if(done) toggleDay(h.id, today); }
    row.style.transform = '';
    row.classList.remove('swipe-done', 'swipe-skip');
    currentX = 0;
  });

  row.onclick = () => openCalendar(h.id);
  return row;
}

function toggleDay(habitId, date) {
  const h = state.habits.find(x=>x.id===habitId);
  if(!h || h.archived || h.paused || !isScheduledOn(h,date)) return;
  const y=date.getFullYear(), m=date.getMonth(), idx=date.getDate()-1;
  const mask = loadMonth(h.id,y,m);
  const wasDone = getBit(mask,idx)===1;
  saveMonth(h.id,y,m,setBit(mask,idx, wasDone?0:1));
  haptic(12);
  
  if(!wasDone) {
    checkMilestone(h, date);
    const scheduled = state.habits.filter(x => !x.archived && isScheduledOn(x,date));
    if (scheduled.every(x => getBit(loadMonth(x.id,y,m),idx)===1)) {
      fireConfetti(); showToast('🎉 All habits done for today!');
    }
  }
  
  showToast(wasDone ? `Unmarked ${h.name}` : `✓ ${h.name}`, 'Undo', () => { saveMonth(h.id,y,m,mask); render(); });
  render();
}

function openQuickBackfill(active, yest) {
  const c = document.getElementById('modal-content'); c.innerHTML = '';
  const y = yest.getFullYear(), m = yest.getMonth(), idx = yest.getDate()-1;
  const header = el('div',{class:'sheet-header'}, el('button',{class:'sheet-btn',onclick:hideModal,type:'button'},'Cancel'), el('div',{class:'sheet-title'},'Log Yesterday'), el('button',{class:'sheet-btn primary',onclick:hideModal,type:'button'},'Done'));
  c.appendChild(header);
  
  const g = el('div',{class:'grouped',style:'margin:0'});
  active.filter(h => isScheduledOn(h, yest)).forEach(h => {
    const done = getBit(loadMonth(h.id,y,m), idx) === 1;
    const row = el('div',{class:'grouped-row'}, makeAvatar(h,true), el('div',{class:'habit-main'}, el('div',{class:'habit-name'}, h.name)));
    const check = el('button',{class:'check'+(done?' on':''),style:done?`background:${h.color};border-color:${h.color}`:`border-color:${h.color}`,type:'button'});
    if(done) check.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3"><path d="M5 12l5 5L20 7"/></svg>';
    check.onclick = () => { toggleDay(h.id, yest); openQuickBackfill(active, yest); };
    row.appendChild(check); g.appendChild(row);
  });
  c.appendChild(g); showModal();
}

function renderStats(view) {
  const today=todayDate();
  const active = state.habits.filter(h=>!h.archived).sort((a,b)=>a.order-b.order);
  if(!heatmapState.y){ heatmapState.y = today.getFullYear(); heatmapState.m = today.getMonth(); }
  const y = heatmapState.y, m = heatmapState.m;

  view.appendChild(el('div',{class:'section-header'}, new Date(y,m,1).toLocaleDateString(undefined,{month:'long',year:'numeric'})));
  
  // Heatmap
  const card = el('div',{class:'heatmap-card'});
  const nav = el('div',{class:'heatmap-header'});
  const prev = el('button',{class:'heatmap-nav',type:'button'}, '‹'); prev.onclick = ()=>{ const d=new Date(y,m-1,1); heatmapState.y=d.getFullYear(); heatmapState.m=d.getMonth(); render(); };
  const next = el('button',{class:'heatmap-nav',type:'button'}, '›'); next.onclick = ()=>{ const d=new Date(y,m+1,1); heatmapState.y=d.getFullYear(); heatmapState.m=d.getMonth(); render(); };
  nav.appendChild(prev); nav.appendChild(el('div',{class:'heatmap-title'}, new Date(y,m,1).toLocaleDateString(undefined,{month:'long'})), nav.appendChild(next));
  card.appendChild(nav);
  
  const grid = el('div',{class:'heatmap-grid'});
  (state.weekStart === 1 ? ['M','T','W','T','F','S','S'] : ['S','M','T','W','T','F','S']).forEach(d=>grid.appendChild(el('div',{class:'heatmap-dow'},d)));
  const first = new Date(y,m,1); let offset = first.getDay() - state.weekStart; if (offset < 0) offset += 7;
  for(let i=0;i<offset;i++) grid.appendChild(el('div',{class:'heatmap-day empty'}));
  const dim = daysInMonth(y,m);
  for(let d=1;d<=dim;d++){
    const date = new Date(y,m,d); let sched=0, done=0;
    for(const h of active){ if(isScheduledOn(h,date)){ sched++; if(getBit(loadMonth(h.id,y,m), d-1)===1) done++; } }
    let level = 0; if(sched>0 && done>0){ const r = done/sched; level = done>=sched ? 4 : (r>=0.66 ? 3 : r>=0.33 ? 2 : 1); }
    grid.appendChild(el('div',{class:'heatmap-day'+(date>today?' future':'')+(isSameDay(date,today)?' today':''), 'data-level': String(level)}, String(d)));
  }
  card.appendChild(grid); view.appendChild(card);
  
  view.appendChild(el('div',{class:'section-header'},'By habit'));
  const grouped = el('div',{class:'grouped'});
  active.forEach(h => {
    const c = completedInMonth(h,y,m), e = expectedForMonth(h,y,m,today), p = pctFor(c,e);
    const row = el('div',{class:'grouped-row no-press'}, makeAvatar(h,true), el('div',{class:'habit-main'}, el('div',{class:'habit-name'}, h.name), el('div',{class:'habit-meta'}, `${c}/${e||'—'} · ${TYPE_LABELS[h.type]}`)));
    if(p!=null) row.appendChild(el('span',{class:'pill '+statusFor(c,e)}, p+'%'));
    grouped.appendChild(row);
  });
  view.appendChild(grouped);
}

function openCalendar(habitId) {
  const h = state.habits.find(x=>x.id===habitId);
  if(!h) return;
  const today = todayDate(); let y = today.getFullYear(), m = today.getMonth();
  
  function draw() {
    const c = document.getElementById('modal-content'); c.innerHTML = '';
    const s = computeStreaks(h, today);
    const header = el('div',{class:'sheet-header'}, 
      el('button',{class:'sheet-btn',onclick:hideModal,type:'button'},'Done'), 
      el('div',{class:'sheet-title'}, h.name), 
      el('button',{class:'sheet-btn primary',onclick:()=>{hideModal();openHabitForm(h);},type:'button'},'Edit')
    );
    c.appendChild(header);
    
    // Actions
    const acts = el('div',{class:'row-actions'});
    const remBtn = el('button',{class:'btn secondary',type:'button',style:'margin-top:0'},'📅 Reminder');
    remBtn.onclick = () => exportICS(h);
    const shareBtn = el('button',{class:'btn secondary',type:'button',style:'margin-top:0'},'🔥 Share Streak');
    shareBtn.onclick = () => exportStreakCard(h);
    acts.appendChild(remBtn); acts.appendChild(shareBtn); c.appendChild(acts);
    
    c.appendChild(el('div',{class:'habit-meta',style:'text-align:center;margin-top:14px'}, `Current streak: ${s.current} · Best: ${s.best}`));
    
    // Calendar Grid
    const nav = el('div',{style:'display:flex;align-items:center;gap:8px;margin-top:16px'});
    nav.appendChild(el('button',{class:'icon-btn',onclick:()=>{ m--; if(m<0){m=11;y--;} draw(); },type:'button'}, '‹'));
    nav.appendChild(el('div',{style:'flex:1;text-align:center;font-weight:600'}, new Date(y,m,1).toLocaleDateString(undefined,{month:'long',year:'numeric'})));
    nav.appendChild(el('button',{class:'icon-btn',onclick:()=>{ m++; if(m>11){m=0;y++;} draw(); },type:'button'}, '›'));
    c.appendChild(nav);
    
    const grid = el('div',{class:'cal'});
    (state.weekStart === 1 ? ['M','T','W','T','F','S','S'] : ['S','M','T','W','T','F','S']).forEach(d=>grid.appendChild(el('div',{class:'dow'},d)));
    let off = new Date(y,m,1).getDay() - state.weekStart; if(off<0) off+=7;
    for(let i=0;i<off;i++) grid.appendChild(el('div',{class:'day empty'}));
    
    for(let d=1;d<=daysInMonth(y,m);d++){
      const date = new Date(y,m,d); const done = getBit(loadMonth(h.id,y,m), d-1)===1;
      const cell = el('div',{class:'day'+(done?' done':'')+(date>today?' future':'')+(!isScheduledOn(h,date)?' off':'')+(isSameDay(date,today)?' today':''),style:done?`background:${h.color}`:'',onclick:()=>{ toggleDay(h.id,date); draw(); }}, String(d));
      grid.appendChild(cell);
    }
    c.appendChild(grid);
  }
  draw(); showModal();
}

function openHabitForm(habit) {
  const isEdit = !!habit;
  const draft = habit ? {...habit} : { id: crypto.randomUUID(), name:'', color: COLORS[0], type:'daily', order: state.habits.length, startDate: formatLocalDate(new Date()), customTarget: 4, specificDays: [1,2,3,4,5] };
  
  const c = document.getElementById('modal-content'); c.innerHTML = '';
  const header = el('div',{class:'sheet-header'}, el('button',{class:'sheet-btn',onclick:hideModal,type:'button'},'Cancel'), el('div',{class:'sheet-title'}, isEdit?'Edit':'New Habit'), el('button',{class:'sheet-btn primary',onclick:()=>{
    if(!nameInput.value.trim()) return;
    draft.name = nameInput.value.trim(); draft.type = select.value; draft.startDate = startInput.value;
    if (draft.type === 'custom_week') draft.customTarget = Math.max(1, Math.min(7, parseInt(targetInput.value)||1));
    if (isEdit) state.habits[state.habits.findIndex(x=>x.id===draft.id)] = draft;
    else state.habits.push(draft);
    saveMeta(); hideModal(); render();
  },type:'button'},'Save'));
  c.appendChild(header);
  
  c.appendChild(el('label',{},'Name'));
  const nameInput = el('input',{type:'text',value:draft.name,placeholder:'e.g. Read'}); c.appendChild(nameInput);
  
  c.appendChild(el('label',{},'Start Date'));
  const startInput = el('input',{type:'date',value:draft.startDate}); c.appendChild(startInput);
  
  c.appendChild(el('label',{},'Schedule'));
  const select = el('select');
  for(const t of TYPES) { const o = el('option',{value:t}, TYPE_LABELS[t]); if(draft.type===t) o.selected=true; select.appendChild(o); }
  c.appendChild(select);
  
  const targetInput = el('input',{type:'number',min:'1',max:'7',value:draft.customTarget,style:'margin-top:10px;display:none'});
  select.onchange = () => { targetInput.style.display = select.value==='custom_week'?'block':'none'; };
  if(draft.type==='custom_week') targetInput.style.display='block';
  c.appendChild(targetInput);

  c.appendChild(el('label',{},'Icon'));
  const iconWrap = el('div',{class:'icon-grid'});
  const iconOpts = [];
  const setIcon = (v) => { draft.icon = v; iconOpts.forEach(o => o.el.classList.toggle('sel', o.val === v)); customInput.value = HABIT_EMOJIS.includes(v)?'':v; };
  const mkIcon = (val, disp) => { const b = el('button',{type:'button',class:'icon-option'+(draft.icon===val?' sel':'')+(val===''?' letter-opt':''),onclick:()=>setIcon(val)}, disp); iconOpts.push({el:b,val}); return b; };
  iconWrap.appendChild(mkIcon('', 'A')); HABIT_EMOJIS.forEach(e => iconWrap.appendChild(mkIcon(e, e)));
  c.appendChild(iconWrap);
  const customInput = el('input',{type:'text',placeholder:'Or type emoji',value:HABIT_EMOJIS.includes(draft.icon)?'':draft.icon,oninput:()=>setIcon(customInput.value.trim()),style:'margin-top:10px'});
  c.appendChild(customInput);
  
  c.appendChild(el('label',{},'Color'));
  const swWrap = el('div',{class:'swatches'});
  COLORS.forEach(col => { const s = el('button',{type:'button',class:'swatch'+(draft.color===col?' sel':''),style:`background:${col}`,onclick:()=>{ draft.color=col; swWrap.querySelectorAll('.swatch').forEach(x=>x.classList.remove('sel')); s.classList.add('sel'); }}); swWrap.appendChild(s); });
  c.appendChild(swWrap);

  if(isEdit) {
    const pause = el('button',{class:'btn secondary',type:'button',style:'margin-top:16px'}, draft.paused?'Resume':'Pause');
    pause.onclick = () => { state.habits[state.habits.findIndex(x=>x.id===draft.id)].paused = !draft.paused; saveMeta(); hideModal(); render(); };
    c.appendChild(pause);
    const del = el('button',{class:'btn danger',type:'button'}, 'Delete');
    del.onclick = () => { if(confirm('Delete all history?')) { state.habits = state.habits.filter(x=>x.id!==draft.id); for(const k of Object.keys(localStorage)){ if(k.startsWith(`${DATA_PREFIX}${draft.id}:`) || k.startsWith(`${NOTE_PREFIX}${draft.id}:`)) localStorage.removeItem(k); } saveMeta(); hideModal(); render(); } };
    c.appendChild(del);
  }
  showModal();
}

function renderSettings(view) {
  const gp = el('div',{class:'grouped',style:'margin-top:8px'});
  gp.appendChild(el('div',{class:'grouped-row',onclick:()=>{ const n = prompt("Name:", state.userName); if(n!==null){ state.userName=n.trim(); saveMeta(); render(); } }},
    el('div',{class:'habit-main'}, el('div',{class:'habit-name',style:'color:var(--blue)'}, state.userName||'Your Name'), el('div',{class:'habit-meta'}, 'Personalize greeting'))));
  
  gp.appendChild(el('div',{class:'grouped-row',onclick:()=>{
    const opts=['#007AFF','#34C759','#FF9500','#FF3B30','#AF52DE','#FF2D55'];
    const c = prompt("Accent Color (Hex):\n" + opts.join(', '), state.accentColor);
    if(c) { applyAccent(c); render(); }
  }}, el('div',{class:'habit-main'}, el('div',{class:'habit-name',style:'color:var(--blue)'}, 'Accent Color'), el('div',{class:'habit-meta'}, state.accentColor))));
  
  gp.appendChild(el('div',{class:'grouped-row',onclick:()=>{ state.graceEnabled = !state.graceEnabled; saveMeta(); render(); }},
    el('div',{class:'habit-main'}, el('div',{class:'habit-name',style:'color:var(--blue)'}, 'Streak Grace'), el('div',{class:'habit-meta'}, state.graceEnabled?'1 miss/week forgiven':'Off'))));
  view.appendChild(gp);

  const g1 = el('div',{class:'grouped'});
  g1.appendChild(el('div',{class:'grouped-row',onclick:exportData}, el('div',{class:'habit-main'}, el('div',{class:'habit-name',style:'color:var(--blue)'}, 'Export JSON'), el('div',{class:'habit-meta'}, 'Encrypted or plain'))));
  g1.appendChild(el('div',{class:'grouped-row',onclick:importData}, el('div',{class:'habit-main'}, el('div',{class:'habit-name',style:'color:var(--blue)'}, 'Import Data'), el('div',{class:'habit-meta'}, 'Restore from file'))));
  g1.appendChild(el('div',{class:'grouped-row',onclick:exportCSV}, el('div',{class:'habit-main'}, el('div',{class:'habit-name',style:'color:var(--blue)'}, 'Export CSV'), el('div',{class:'habit-meta'}, 'For Excel/Sheets'))));
  g1.appendChild(el('div',{class:'grouped-row',onclick:restoreAutoBackup}, el('div',{class:'habit-main'}, el('div',{class:'habit-name',style:'color:var(--blue)'}, 'Restore Auto-Backup'), el('div',{class:'habit-meta'}, 'Revert to last daily snapshot'))));
  view.appendChild(g1);

  const g2 = el('div',{class:'grouped'});
  g2.appendChild(el('div',{class:'grouped-row',onclick:()=>{
    const c = document.getElementById('modal-content'); c.innerHTML = '';
    c.appendChild(el('div',{class:'sheet-header'}, el('button',{class:'sheet-btn',onclick:hideModal},'Done'), el('div',{class:'sheet-title'},'Privacy')));
    c.appendChild(el('div',{style:'padding:20px;line-height:1.6'}, 
      el('h3',{},'100% Private'),
      el('p',{},'This app has no servers. Your data lives only on this device. We cannot see it, sell it, or lose it.'),
      el('p',{},'Exports are plaintext unless you encrypt them. Keep your passwords safe—we cannot recover them.')
    ));
    showModal();
  }}, el('div',{class:'habit-main'}, el('div',{class:'habit-name',style:'color:var(--blue)'}, 'Privacy Policy'), el('div',{class:'habit-meta'}, 'Read our promise'))));
  view.appendChild(g2);
  
  view.appendChild(el('div',{class:'habit-meta',style:'text-align:center;padding:28px 20px 8px'},`Version ${APP_VERSION} · Data stays local`));
}

function restoreAutoBackup() {
  const raw = localStorage.getItem(AUTOBACKUP_1) || localStorage.getItem(AUTOBACKUP_2);
  if (!raw) return showToast('No auto-backup found');
  if (!confirm('Overwrite current data with the last auto-backup?')) return;
  try {
    const parsed = JSON.parse(raw);
    const clean = sanitizeImport(parsed);
    if(clean) applyImport(clean);
  } catch(e) { alert('Restore failed.'); }
}

function init(){
  loadMeta(); applyTheme(state.theme); applyAccent(state.accentColor);
  checkAutoBackup();

  document.querySelectorAll('#tabs .tab').forEach(t => {
    t.onclick = () => { currentView = t.dataset.view; render(); };
  });
  document.getElementById('btnAdd').onclick = () => openHabitForm(null);
  document.querySelector('#modal .modal-backdrop').onclick = hideModal;
  document.addEventListener('keydown', e => { if(e.key==='Escape') hideModal(); });

  // SW Update & Day Rollover
  setInterval(() => {
    if(document.visibilityState==='visible' && dayKey(todayDate()) !== _lastDayKey) {
      _lastDayKey = dayKey(todayDate()); autoBackup(); render();
    }
  }, 60000);

  if('serviceWorker' in navigator){
    navigator.serviceWorker.register('./sw.js').then(reg => {
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        w.addEventListener('statechange', () => {
          if(w.state==='installed' && navigator.serviceWorker.controller) document.getElementById('update-banner').classList.remove('hidden');
        });
      });
    });
  }
  document.getElementById('btnRefresh').onclick = () => window.location.reload();
  
  render();
}
document.addEventListener('DOMContentLoaded', init);
})();