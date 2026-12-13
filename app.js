(() => {
'use strict';

const META_KEY = 'ht:meta:v1';
const DATA_PREFIX = 'ht:d:';
const NOTE_PREFIX = 'ht:n:';
const AUTOBACKUP_KEY = 'ht:autobackup';
const AUTOBACKUP_TIME = 'ht:autobackup_time';
const APP_VERSION = 4;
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

let state = { version: APP_VERSION, habits: [], userName: '', theme: 'system', weekStart: 1, lastBackupAt: null };
let currentView = 'today';
let showArchived = false;
let calState = { habitId:null, y:0, m:0 };
let heatmapState = { y:0, m:0 };
let _monthCache = new Map();
let _lastDayKey = '';

/* ---------- storage ---------- */
function loadMeta(){
  try{
    const raw = localStorage.getItem(META_KEY);
    if(!raw) return;
    const parsed = JSON.parse(raw);
    if(!parsed || !Array.isArray(parsed.habits)) return;
    if(typeof parsed.userName !== 'string') parsed.userName = '';
    if(!['system','light','dark'].includes(parsed.theme)) parsed.theme = 'system';
    if(![0,1].includes(parsed.weekStart)) parsed.weekStart = 1; 
    parsed.habits = parsed.habits.map(migrateHabit).filter(Boolean);
    state = { 
      version: APP_VERSION, 
      habits: parsed.habits, 
      userName: parsed.userName, 
      theme: parsed.theme,
      weekStart: parsed.weekStart,
      lastBackupAt: parsed.lastBackupAt || null
    };
  }catch(e){ console.warn('meta load failed', e); }
}
function migrateHabit(h, i){
  if(!h || typeof h !== 'object') return null;
  if(!h.id) h.id = 'h'+i+Date.now().toString(36);
  if(typeof h.order !== 'number') h.order = i;
  if(typeof h.archived !== 'boolean') h.archived = false;
  if(!h.color) h.color = COLORS[i % COLORS.length];
  if(!TYPE_LABELS[h.type]) h.type = 'daily';
  if(typeof h.icon !== 'string') h.icon = '';
  if(typeof h.paused !== 'boolean') h.paused = false;
  if(!h.startDate) h.startDate = new Date().toISOString().split('T')[0];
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

/* ---------- theme ---------- */
function resolveTheme(pref){
  if(pref === 'light' || pref === 'dark') return pref;
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
function applyTheme(pref){
  state.theme = pref || 'system';
  saveMeta();
  const resolved = resolveTheme(state.theme);
  document.documentElement.setAttribute('data-theme', resolved);
  const tc = document.querySelector('meta[name="theme-color"]');
  if(tc) tc.setAttribute('content', resolved === 'dark' ? '#000000' : '#F2F2F7');
}

/* ---------- bits / color ---------- */
const getBit = (m,i) => (m>>>i)&1;
const setBit = (m,i,v) => v ? ((m|(1<<i))>>>0) : ((m&~(1<<i))>>>0);
function hexToRgba(hex, a){
  if(typeof hex !== 'string' || !/^#[0-9A-Fa-f]{6}$/.test(hex)) return `rgba(0,0,0,${a})`;
  const r = parseInt(hex.slice(1,3),16), g = parseInt(hex.slice(3,5),16), b = parseInt(hex.slice(5,7),16);
  return `rgba(${r},${g},${b},${a})`;
}

/* ---------- dates ---------- */
const daysInMonth = (y,m) => new Date(y,m+1,0).getDate();
function todayDate(){ const d=new Date(); d.setHours(0,0,0,0); return d; }
function dayKey(d){ return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; }
function dateToYMD(d){ return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
const isSameDay = (a,b) => a.getFullYear()===b.getFullYear() && a.getMonth()===b.getMonth() && a.getDate()===b.getDate();

function getWeekStart(date){
  const d = new Date(date); d.setHours(0,0,0,0);
  const wd = d.getDay();
  const start = state.weekStart; // 0 = Sun, 1 = Mon
  const diff = (wd < start) ? wd + 7 - start : wd - start;
  d.setDate(d.getDate() - diff);
  return d;
}

function greetingBase(){
  const h = new Date().getHours();
  if(h<5) return 'Good night'; if(h<12) return 'Good morning';
  if(h<17) return 'Good afternoon'; if(h<21) return 'Good evening';
  return 'Good night';
}
function greetingEmoji(){
  const h = new Date().getHours();
  if(h<5) return '🌙'; if(h<12) return '☀️';
  if(h<17) return '🌤️'; if(h<21) return '🌆';
  return '🌙';
}
function heroGreeting(){
  const base = greetingBase(), emoji = greetingEmoji(), name = (state.userName || '').trim();
  return name ? `${base}, ${name} ${emoji}` : `${base} ${emoji}`;
}
function dailyQuote(){
  const today = new Date(), start = new Date(today.getFullYear(),0,0);
  const dayOfYear = Math.floor((today - start) / 86400000);
  return QUOTES[dayOfYear % QUOTES.length];
}
function formatDateLong(){
  return new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'});
}

/* ---------- schedule ---------- */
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
    case 'weekly':    return Math.max(1, weeks);
    case 'biweekly':  return Math.max(1, weeks) * 2;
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
        if(getBit(loadMonth(h.id,d.getFullYear(),d.getMonth()),d.getDate()-1)===1) current++;
        else break;
      }
      d.setDate(d.getDate()-1);
    }
    let best=0, run=0;
    let s = new Date(hDate);
    while(s <= today){
      if(isScheduledOn(h,s)){
        if(getBit(loadMonth(h.id,s.getFullYear(),s.getMonth()),s.getDate()-1)===1){
          run++; if(run>best) best=run;
        } else run=0;
      }
      s.setDate(s.getDate()+1);
    }
    return { current, best };
  }

  const weekStart = getWeekStart(today);
  let current = 0;
  const curTarget = expectedForWeek(h, weekStart);
  const curDone = countDoneInRange(h, weekStart, today);
  if(curTarget > 0 && curDone >= curTarget) current++;
  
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
  let s = new Date(hDate);
  s = getWeekStart(s);
  let w = new Date(s);
  while(w <= weekStart){
    const t = expectedForWeek(h, w);
    if(t > 0){
      const weekEnd = new Date(w); weekEnd.setDate(weekEnd.getDate()+6);
      const isCurrentWeek = weekStart.getTime() === w.getTime();
      const endClamped = isCurrentWeek ? today : weekEnd;
      if(countDoneInRange(h, w, endClamped) >= t){
        run++; if(run>best) best=run;
      } else if(!isCurrentWeek) run = 0;
    }
    w.setDate(w.getDate() + 7);
  }
  return { current, best };
}

/* ---------- DOM helpers ---------- */
function el(tag,attrs={},...kids){
  const e=document.createElement(tag);
  for(const [k,v] of Object.entries(attrs)){
    if(k==='class') e.className=v;
    else if(k==='html') e.innerHTML=v;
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
function hideModal(){ const m=document.getElementById('modal'); m.classList.add('hidden'); m.setAttribute('aria-hidden','true'); }
const CHECK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>';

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
  setTimeout(()=>{
    t.classList.remove('show');
    setTimeout(()=>t.remove(), 320);
  }, 4000);
}
function haptic(ms=10){ if(navigator.vibrate) navigator.vibrate(ms); }

function avatarInitial(name){
  const trimmed = (name||'').trim();
  if(!trimmed) return '?';
  const first = trimmed.match(/[\p{L}\p{N}]/u);
  return first ? first[0].toUpperCase() : trimmed[0];
}
function avatarContent(h){ return h.icon ? h.icon : avatarInitial(h.name); }
function avatarStyle(h){ return h.icon ? `background:${hexToRgba(h.color, 0.20)}` : `background:${h.color}`; }
function makeAvatar(h, small){
  const cls = 'habit-avatar'+(small?' sm':'')+(h.icon?' has-icon':'');
  return el('div',{class:cls,style:avatarStyle(h),'aria-hidden':'true'}, avatarContent(h));
}
function onKeyActivate(handler){
  return (e) => { if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); handler(e); } };
}

/* ---------- Auto Backup ---------- */
function autoBackup() {
  try {
    const data = { meta: state, data: {}, notes: {} };
    for(const k of Object.keys(localStorage)){
      if(k.startsWith(DATA_PREFIX)) data.data[k] = localStorage.getItem(k);
      if(k.startsWith(NOTE_PREFIX)) data.notes[k] = localStorage.getItem(k);
    }
    localStorage.setItem(AUTOBACKUP_KEY, JSON.stringify(data));
    localStorage.setItem(AUTOBACKUP_TIME, Date.now().toString());
  } catch(e) { console.warn('Auto-backup failed', e); }
}
function checkAutoBackup() {
  const last = parseInt(localStorage.getItem(AUTOBACKUP_TIME) || '0', 10);
  if (Date.now() - last > 86400000) autoBackup();
}

/* ---------- views ---------- */
function render(){
  _monthCache = new Map();
  _lastDayKey = dayKey(todayDate());

  const view=document.getElementById('view');
  view.innerHTML='';
  if(currentView==='today') renderToday(view);
  else if(currentView==='stats') renderStats(view);
  else renderSettings(view);
  
  document.getElementById('viewTitle').textContent = currentView==='today' ? 'Today' : currentView==='stats' ? 'Stats' : 'Settings';
  document.querySelectorAll('#tabs .tab').forEach(t => t.classList.toggle('active', t.dataset.view===currentView));
  document.getElementById('btnAdd').style.display = currentView==='today' ? '' : 'none';
}

function renderToday(view){
  const today=todayDate();
  const y=today.getFullYear(), m=today.getMonth();
  const active = state.habits.filter(h=>!h.archived).sort((a,b)=>a.order-b.order);
  const archived = state.habits.filter(h=>h.archived).sort((a,b)=>a.order-b.order);

  // Backup Overdue Banner (Option B)
  const now = Date.now();
  const daysSinceBackup = state.lastBackupAt ? Math.floor((now - state.lastBackupAt) / 86400000) : 999;
  if (daysSinceBackup >= 7 && active.length > 0) {
    const banner = el('div', {class: 'backup-banner', role: 'button', tabindex: '0'});
    banner.innerHTML = `<span>⚠️ Backup overdue</span><span>Tap to export</span>`;
    const doExport = (e) => { e.preventDefault(); exportData(); };
    banner.addEventListener('click', doExport);
    banner.addEventListener('keydown', onKeyActivate(doExport));
    view.appendChild(banner);
  }

  if(!active.length && !archived.length){
    view.appendChild(renderHero(0,0,true));
    const empty = el('div',{class:'empty'});
    empty.innerHTML = '<span class="empty-emoji">🌱</span>No habits yet.<br>Tap <b>+</b> to add your first one.';
    view.appendChild(empty);
    return;
  }

  const scheduledToday = active.filter(h => isScheduledOn(h, today));
  const doneToday = scheduledToday.filter(h => getBit(loadMonth(h.id,y,m), today.getDate()-1) === 1);

  view.appendChild(renderHero(doneToday.length, scheduledToday.length, false));

  if(active.length){
    view.appendChild(renderWeekRing(active,today));
    view.appendChild(el('div',{class:'section-header'},'Habits'));
    const grouped = el('div',{class:'grouped'});
    for(const h of active) grouped.appendChild(renderHabitRow(h,today,y,m));
    view.appendChild(grouped);
    view.appendChild(el('div',{class:'habit-meta',style:'text-align:center;margin-top:12px;font-size:12px'},
      'Tap any habit to see its month calendar'));
  }

  if(archived.length){
    if(!showArchived){
      const b = el('button',{class:'btn secondary',style:'margin-top:18px',type:'button'},`Show archived (${archived.length})`);
      b.addEventListener('click',()=>{ showArchived=true; render(); });
      view.appendChild(b);
    } else {
      view.appendChild(el('div',{class:'section-header'},'Archived'));
      const g = el('div',{class:'grouped'});
      for(const h of archived) g.appendChild(renderHabitRow(h,today,y,m));
      view.appendChild(g);
      const b = el('button',{class:'btn secondary',style:'margin-top:14px',type:'button'},'Hide archived');
      b.addEventListener('click',()=>{ showArchived=false; render(); });
      view.appendChild(b);
    }
  }
}

function renderHero(doneCount, totalCount, isEmpty){
  const hero = el('div',{class:'hero'});
  hero.appendChild(el('div',{class:'hero-greeting'}, heroGreeting()));
  hero.appendChild(el('div',{class:'hero-date'}, formatDateLong()));
  let status;
  if(isEmpty) status = 'Add a habit to begin ✨';
  else if(totalCount===0) status = 'Rest day — nothing scheduled';
  else if(doneCount===totalCount) status = 'All done today! 🎉';
  else status = `${doneCount} of ${totalCount} done today`;
  hero.appendChild(el('div',{class:'hero-status'}, status));
  hero.appendChild(el('div',{class:'hero-quote'}, '“' + dailyQuote() + '”'));
  return hero;
}

function renderWeekRing(active,today){
  const weekStart = getWeekStart(today);
  let onTrack = 0, total = 0;
  
  for(const h of active){
    const target = expectedForWeek(h, weekStart);
    if (target === 0) continue; // Skip paused or off-week habits
    total++;
    if (countDoneInRange(h, weekStart, today) >= target) onTrack++;
  }

  const pct = total > 0 ? onTrack / total : 0;
  const pctDisplay = Math.round(pct * 100);
  const r = 42, circ = 2*Math.PI*r, offset = circ*(1-pct);

  const card = el('div',{class:'ring-card'});
  const wrap = el('div',{class:'ring-wrap'});
  wrap.innerHTML = `
    <svg class="ring-svg" viewBox="0 0 100 100" aria-hidden="true">
      <defs><linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#4F8CFF"/><stop offset="55%" stop-color="#A855F7"/><stop offset="100%" stop-color="#EC4899"/>
      </linearGradient></defs>
      <circle class="ring-track" cx="50" cy="50" r="${r}"></circle>
      <circle class="ring-progress" cx="50" cy="50" r="${r}" stroke="url(#ringGrad)"
        stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}"></circle>
    </svg>
    <div class="ring-center"><div class="ring-pct">${pctDisplay}%</div></div>`;
  card.appendChild(wrap);

  const text = el('div',{class:'ring-text'});
  text.appendChild(el('div',{class:'ring-title'},'This Week'));

  if (total === 0) {
    text.appendChild(el('div',{class:'ring-detail'},'Rest week — no targets'));
  } else {
    text.appendChild(el('div',{class:'ring-detail'},`${onTrack} of ${total} completed`));
  }

  const wd = today.getDay();
  const weekEndDay = (state.weekStart + 6) % 7;
  const daysLeft = (weekEndDay - wd + 7) % 7;
  
  if (daysLeft > 0 && total > 0 && onTrack < total) {
    text.appendChild(el('div',{class:'ring-detail',style:'margin-top:4px'},`${daysLeft} day${daysLeft!==1?'s':''} left`));
  } else if (total > 0 && onTrack >= total) {
    text.appendChild(el('div',{class:'ring-detail',style:'margin-top:4px;color:var(--green);font-weight:600'},'Perfect week 🎉'));
  }
  card.appendChild(text);
  return card;
}

function renderHabitRow(h,today,y,m){
  const mask = loadMonth(h.id,y,m);
  const doneToday = getBit(mask,today.getDate()-1)===1;
  const completed = completedInMonth(h,y,m);
  const expected = expectedForMonth(h,y,m,today);
  const st = statusFor(completed,expected);
  const pct = pctFor(completed,expected);
  const scheduledToday = isScheduledOn(h,today) && !h.archived;
  const label = h.name;

  const row = el('div',{class:'grouped-row',role:'button',tabindex:'0','aria-label':`Open calendar for ${label}`});
  row.appendChild(makeAvatar(h,false));

  const main = el('div',{class:'habit-main'});
  main.appendChild(el('div',{class:'habit-name'},h.name));
  const meta = el('div',{class:'habit-meta'});
  meta.textContent = pct==null
    ? `${TYPE_LABELS[h.type]} · ${completed} done`
    : `${TYPE_LABELS[h.type]} · ${completed}/${expected}`;
  if(h.archived) meta.appendChild(el('span',{class:'pill neutral',style:'margin-left:8px'},'archived'));
  if(h.paused) meta.appendChild(el('span',{class:'pill amber',style:'margin-left:8px'},'paused'));
  main.appendChild(meta);
  row.appendChild(main);

  if(pct!=null && st!=='neutral') row.appendChild(el('span',{class:'pill '+st},pct+'%'));

  const toggle = el('button',{
    type:'button', class:'check'+(doneToday?' on':''),
    style: doneToday ? `background:${h.color};border-color:${h.color}` : `border-color:${h.color}`,
    disabled: !scheduledToday,
    'aria-label': doneToday ? `Mark ${label} as not done today` : `Mark ${label} as done today`,
    'aria-pressed': doneToday ? 'true' : 'false'
  });
  if(doneToday) toggle.innerHTML = CHECK_SVG;
  toggle.addEventListener('click',(e)=>{ e.stopPropagation(); toggleDay(h.id,today); });
  toggle.addEventListener('keydown',(e)=>{ if(e.key==='Enter'||e.key===' '){ e.stopPropagation(); } });
  row.appendChild(toggle);

  row.addEventListener('click',()=>openCalendar(h.id));
  row.addEventListener('keydown', onKeyActivate(()=>openCalendar(h.id)));
  return row;
}

function renderStats(view){
  const today=todayDate();
  const active = state.habits.filter(h=>!h.archived).sort((a,b)=>a.order-b.order);
  if(!active.length){
    const empty = el('div',{class:'empty'});
    empty.innerHTML = '<span class="empty-emoji">📊</span>Add habits to see stats.';
    view.appendChild(empty);
    return;
  }
  if(!heatmapState.y){ heatmapState.y = today.getFullYear(); heatmapState.m = today.getMonth(); }
  const y = heatmapState.y, m = heatmapState.m;

  const counts = {green:0,amber:0,red:0,neutral:0};
  for(const h of active){
    const st = statusFor(completedInMonth(h,y,m),expectedForMonth(h,y,m,today));
    counts[st]++;
  }
  const summary = el('div',{class:'ring-card'});
  const st = el('div',{class:'ring-text'});
  st.appendChild(el('div',{class:'ring-title'},new Date(y,m,1).toLocaleDateString(undefined,{month:'long',year:'numeric'})));
  const chips = el('div',{style:'display:flex;gap:8px;margin-top:8px;flex-wrap:wrap'});
  if(counts.green) chips.appendChild(el('span',{class:'pill green'},`${counts.green} on track`));
  if(counts.amber) chips.appendChild(el('span',{class:'pill amber'},`${counts.amber} amber`));
  if(counts.red)   chips.appendChild(el('span',{class:'pill red'},`${counts.red} red`));
  if(counts.neutral) chips.appendChild(el('span',{class:'pill neutral'},`${counts.neutral} n/a`));
  st.appendChild(chips); summary.appendChild(st); view.appendChild(summary);

  view.appendChild(renderMonthHeatmap(active, today, y, m));

  view.appendChild(el('div',{class:'section-header'},'By habit'));
  const grouped = el('div',{class:'grouped'});
  for(const h of active){
    const completed = completedInMonth(h,y,m);
    const expected = expectedForMonth(h,y,m,today);
    const st2 = statusFor(completed,expected);
    const pct = pctFor(completed,expected);

    const row = el('div',{class:'grouped-row no-press',style:'flex-direction:column;align-items:stretch;gap:0'});
    const topLine = el('div',{style:'display:flex;align-items:center;gap:12px;width:100%;min-width:0'});
    topLine.appendChild(makeAvatar(h,true));
    const main = el('div',{class:'habit-main'});
    main.appendChild(el('div',{class:'habit-name'},h.name));
    main.appendChild(el('div',{class:'habit-meta'},`${completed}/${expected||'—'} · ${TYPE_LABELS[h.type]}`));
    topLine.appendChild(main);
    if(pct!=null) topLine.appendChild(el('span',{class:'pill '+st2},pct+'%'));

    const trend = el('div',{class:'trend'});
    for(let i=2;i>=0;i--){
      const d=new Date(y,m-i,1);
      const s2=statusFor(completedInMonth(h,d.getFullYear(),d.getMonth()), expectedForMonth(h,d.getFullYear(),d.getMonth(),today));
      trend.appendChild(el('span',{class:s2}));
    }
    topLine.appendChild(trend); row.appendChild(topLine); row.appendChild(renderHabitStrip(h,y,m,today));
    grouped.appendChild(row);
  }
  view.appendChild(grouped);
  view.appendChild(el('div',{class:'habit-meta',style:'text-align:center;margin-top:18px'},'Trend dots = last 3 months · Strip = days of this month'));
}

function renderMonthHeatmap(active,today,y,m){
  const card = el('div',{class:'heatmap-card'});
  const nav = el('div',{class:'heatmap-header'});
  const prev = el('button',{class:'heatmap-nav',type:'button','aria-label':'Previous month'});
  prev.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" width="16" height="16"><path d="M15 18l-6-6 6-6"/></svg>';
  prev.addEventListener('click',()=>{ const d=new Date(y,m-1,1); heatmapState.y=d.getFullYear(); heatmapState.m=d.getMonth(); render(); });
  const next = el('button',{class:'heatmap-nav',type:'button','aria-label':'Next month'});
  next.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" width="16" height="16"><path d="M9 18l6-6-6-6"/></svg>';
  next.addEventListener('click',()=>{ const d=new Date(y,m+1,1); heatmapState.y=d.getFullYear(); heatmapState.m=d.getMonth(); render(); });
  const title = el('div',{class:'heatmap-title'},new Date(y,m,1).toLocaleDateString(undefined,{month:'long',year:'numeric'}));
  nav.appendChild(prev); nav.appendChild(title); nav.appendChild(next); card.appendChild(nav);

  const grid = el('div',{class:'heatmap-grid'});
  const dows = state.weekStart === 1 ? ['M','T','W','T','F','S','S'] : ['S','M','T','W','T','F','S'];
  dows.forEach(d=>grid.appendChild(el('div',{class:'heatmap-dow'},d)));
  const first = new Date(y,m,1);
  let offset = first.getDay() - state.weekStart;
  if (offset < 0) offset += 7;
  for(let i=0;i<offset;i++) grid.appendChild(el('div',{class:'heatmap-day empty'}));
  
  const dim = daysInMonth(y,m);
  for(let d=1;d<=dim;d++){
    const date = new Date(y,m,d);
    let scheduled=0, done=0;
    for(const h of active){
      if(isScheduledOn(h,date)){
        scheduled++; if(getBit(loadMonth(h.id,y,m), d-1)===1) done++;
      }
    }
    let level = 0;
    if(scheduled>0 && done>0){ const r = done/scheduled; level = done>=scheduled ? 4 : (r>=0.66 ? 3 : r>=0.33 ? 2 : 1); }
    const future = date>today;
    grid.appendChild(el('div',{
      class:'heatmap-day'+(future?' future':'')+(isSameDay(date,today)?' today':''),
      'data-level': String(future ? 0 : level), 'aria-label': `${date.toDateString()}: ${done} of ${scheduled} done`
    }, String(d)));
  }
  card.appendChild(grid);
  const legend = el('div',{class:'heatmap-legend'});
  legend.appendChild(el('span',{},'Less'));
  for(let i=0;i<=4;i++) legend.appendChild(el('div',{class:'heatmap-legend-box','data-level':String(i)}));
  legend.appendChild(el('span',{},'More'));
  card.appendChild(legend);
  return card;
}

function renderHabitStrip(h,y,m,today){
  const strip = el('div',{class:'habit-strip'});
  const dim = daysInMonth(y,m);
  const mask = loadMonth(h.id,y,m);
  for(let d=1;d<=dim;d++){
    const date = new Date(y,m,d);
    const done = getBit(mask,d-1)===1;
    const scheduled = isScheduledOn(h,date);
    const future = date>today;
    const box = el('div',{class:'strip-box'});
    if(done && scheduled) box.style.background = h.color;
    else if(!scheduled) box.classList.add('off');
    if(future) box.classList.add('future');
    strip.appendChild(box);
  }
  return strip;
}

function renderSettings(view){
  view.appendChild(el('div',{class:'section-header',style:'margin-top:8px'},'Personalize'));
  const gp = el('div',{class:'grouped'});
  gp.appendChild(actionRow(state.userName || 'Your Name', state.userName ? 'Tap to change greeting name' : 'Get a personalized greeting', openNameForm));
  
  const themeLabel = {system:'Match system', light:'Light', dark:'Dark'}[state.theme||'system'];
  gp.appendChild(actionRow('Appearance', themeLabel, openThemePicker));
  
  const weekLabel = state.weekStart === 1 ? 'Monday' : 'Sunday';
  gp.appendChild(actionRow('Week starts on', weekLabel, openWeekStartPicker));
  view.appendChild(gp);

  view.appendChild(el('div',{class:'section-header'},'Data & Backup'));
  const g1 = el('div',{class:'grouped'});
  
  let backupLabel = 'Never';
  if(state.lastBackupAt) {
    const days = Math.floor((Date.now() - state.lastBackupAt) / 86400000);
    backupLabel = days === 0 ? 'Today' : days === 1 ? 'Yesterday' : `${days} days ago`;
  }
  const backupSub = (!state.lastBackupAt || (Date.now() - state.lastBackupAt) > 7*86400000) 
    ? '⚠️ Nudge: Backup recommended' 
    : 'Last backup: ' + backupLabel;
    
  g1.appendChild(actionRow('Export data', backupSub, exportData));
  g1.appendChild(actionRow('Import data','Restore from JSON',importData));
  g1.appendChild(actionRow('Restore Auto-Backup', 'Revert to last daily snapshot', restoreAutoBackup));
  view.appendChild(g1);

  view.appendChild(el('div',{class:'section-header'},'Home Screen'));
  const g2 = el('div',{class:'grouped'});
  g2.appendChild(actionRow('Download iOS icon','icon-180.png',downloadIcon));
  view.appendChild(g2);

  view.appendChild(el('div',{class:'section-header'},'Storage'));
  const g3 = el('div',{class:'grouped'});
  g3.appendChild(actionRow('Protect data','Request persistent storage',async()=>{
    if(navigator.storage && navigator.storage.persist){
      const ok = await navigator.storage.persist();
      showToast(ok ? 'Data is now persistent ✓' : 'Request denied — try again later');
    } else showToast('Not supported on this browser');
  }));
  view.appendChild(g3);

  view.appendChild(el('div',{class:'habit-meta',style:'text-align:center;padding:28px 20px 8px'},`Version ${APP_VERSION} · Data stays on this device`));
}

function actionRow(title,subtitle,onClick){
  const row = el('div',{class:'grouped-row',role:'button',tabindex:'0'});
  const main = el('div',{class:'habit-main'});
  main.appendChild(el('div',{class:'habit-name',style:'color:var(--blue)'},title));
  if(subtitle) main.appendChild(el('div',{class:'habit-meta'},subtitle));
  row.appendChild(main);
  row.innerHTML += '<svg viewBox="0 0 24 24" fill="none" stroke="var(--muted)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" width="12" height="12" style="flex-shrink:0" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>';
  row.addEventListener('click',onClick);
  row.addEventListener('keydown', onKeyActivate(onClick));
  return row;
}

/* ---------- pickers ---------- */
function openWeekStartPicker(){
  const c = document.getElementById('modal-content');
  c.innerHTML = '';
  const header = el('div',{class:'sheet-header'});
  const cancel = el('button',{class:'sheet-btn',type:'button'},'Cancel');
  cancel.addEventListener('click', hideModal);
  const title = el('div',{class:'sheet-title'},'Week starts on');
  const done = el('button',{class:'sheet-btn primary',type:'button'},'Done');
  done.addEventListener('click', hideModal);
  header.appendChild(cancel); header.appendChild(title); header.appendChild(done);
  c.appendChild(header);

  const opts = [ {value:1, label:'Monday'}, {value:0, label:'Sunday'} ];
  const g = el('div',{class:'grouped',style:'margin:0'});
  for(const o of opts){
    const row = el('div',{class:'grouped-row',role:'button',tabindex:'0'});
    const main = el('div',{class:'habit-main'});
    main.appendChild(el('div',{class:'habit-name'}, o.label));
    row.appendChild(main);
    if(state.weekStart===o.value) row.appendChild(el('span',{style:'color:var(--blue);font-weight:700;font-size:18px','aria-hidden':'true'}, '✓'));
    const pick = ()=>{ state.weekStart = o.value; saveMeta(); hideModal(); render(); showToast(`Week starts on ${o.label}`); };
    row.addEventListener('click', pick);
    row.addEventListener('keydown', onKeyActivate(pick));
    g.appendChild(row);
  }
  c.appendChild(g); showModal();
}

function openThemePicker(){
  const c = document.getElementById('modal-content');
  c.innerHTML = '';
  const header = el('div',{class:'sheet-header'});
  const cancel = el('button',{class:'sheet-btn',type:'button'},'Cancel');
  cancel.addEventListener('click', hideModal);
  const title = el('div',{class:'sheet-title'},'Appearance');
  const done = el('button',{class:'sheet-btn primary',type:'button'},'Done');
  done.addEventListener('click', hideModal);
  header.appendChild(cancel); header.appendChild(title); header.appendChild(done);
  c.appendChild(header);

  const opts = [
    {value:'system', label:'System', sub:'Follow your phone setting'},
    {value:'light',  label:'Light',  sub:'Always use light mode'},
    {value:'dark',   label:'Dark',   sub:'Always use dark mode'}
  ];
  const g = el('div',{class:'grouped',style:'margin:0'});
  for(const o of opts){
    const row = el('div',{class:'grouped-row',role:'button',tabindex:'0'});
    const main = el('div',{class:'habit-main'});
    main.appendChild(el('div',{class:'habit-name'}, o.label));
    main.appendChild(el('div',{class:'habit-meta'}, o.sub));
    row.appendChild(main);
    if((state.theme||'system')===o.value) row.appendChild(el('span',{style:'color:var(--blue);font-weight:700;font-size:18px','aria-hidden':'true'}, '✓'));
    const pick = ()=>{ applyTheme(o.value); hideModal(); render(); showToast(`Appearance: ${o.label}`); };
    row.addEventListener('click', pick);
    row.addEventListener('keydown', onKeyActivate(pick));
    g.appendChild(row);
  }
  c.appendChild(g); showModal();
}

function openNameForm(){
  const c = document.getElementById('modal-content');
  c.innerHTML='';
  const header = el('div',{class:'sheet-header'});
  const cancel = el('button',{class:'sheet-btn',type:'button'},'Cancel');
  cancel.addEventListener('click',hideModal);
  const title = el('div',{class:'sheet-title'},'Your Name');
  const saveBtn = el('button',{class:'sheet-btn primary',type:'button'},'Save');
  header.appendChild(cancel); header.appendChild(title); header.appendChild(saveBtn);
  c.appendChild(header);

  c.appendChild(el('label',{for:'nameInput'},'What should we call you?'));
  const input = el('input',{id:'nameInput',type:'text',placeholder:'Your name',value:state.userName||'',maxlength:'30'});
  c.appendChild(input);
  saveBtn.addEventListener('click',()=>{
    state.userName = input.value.trim();
    saveMeta(); hideModal(); render();
    showToast(state.userName ? `Hi, ${state.userName}! 👋` : 'Name cleared');
  });
  showModal(); setTimeout(()=>input.focus(),60);
}

/* ---------- calendar ---------- */
function openCalendar(habitId,y,m){
  const h = state.habits.find(x=>x.id===habitId);
  if(!h) return;
  if(y==null){ const t=todayDate(); y=t.getFullYear(); m=t.getMonth(); }
  calState = { habitId, y, m };
  renderCalendar(); showModal();
}

function renderCalendar(){
  const {habitId,y,m} = calState;
  const h = state.habits.find(x=>x.id===habitId);
  if(!h) return;
  const today = todayDate();
  const mask = loadMonth(h.id,y,m);
  const completed = completedInMonth(h,y,m);
  const expected = expectedForMonth(h,y,m,today);
  const st = statusFor(completed,expected);
  const pct = pctFor(completed,expected);
  const streaks = computeStreaks(h,today);

  const c = document.getElementById('modal-content');
  c.innerHTML='';
  const header = el('div',{class:'sheet-header'});
  const close = el('button',{class:'sheet-btn',type:'button'},'Done');
  close.addEventListener('click',hideModal);
  const title = el('div',{class:'sheet-title',style:'display:flex;align-items:center;gap:8px'});
  title.appendChild(makeAvatar(h,true));
  title.appendChild(document.createTextNode(h.name));
  const edit = el('button',{class:'sheet-btn primary',type:'button'},'Edit');
  edit.addEventListener('click',()=>{ hideModal(); openHabitForm(h); });
  header.appendChild(close); header.appendChild(title); header.appendChild(edit);
  c.appendChild(header);

  const nav = el('div',{style:'display:flex;align-items:center;gap:8px'});
  const prev = el('button',{class:'icon-btn',type:'button','aria-label':'Previous month'});
  prev.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>';
  prev.addEventListener('click',()=>{ const d=new Date(y,m-1,1); calState.y=d.getFullYear(); calState.m=d.getMonth(); renderCalendar(); });
  const next = el('button',{class:'icon-btn',type:'button','aria-label':'Next month'});
  next.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>';
  next.addEventListener('click',()=>{ const d=new Date(y,m+1,1); calState.y=d.getFullYear(); calState.m=d.getMonth(); renderCalendar(); });
  const label = el('div',{style:'flex:1;text-align:center;font-weight:600'}, new Date(y,m,1).toLocaleDateString(undefined,{month:'long',year:'numeric'}));
  nav.appendChild(prev); nav.appendChild(label); nav.appendChild(next); c.appendChild(nav);

  const meta = el('div',{class:'habit-meta',style:'text-align:center;margin-top:10px'});
  meta.textContent = expected>0 ? `${completed} of ${expected} expected this month` : `${completed} done this month`;
  if(pct!=null) meta.appendChild(el('span',{class:'pill '+st,style:'margin-left:8px'},pct+'%'));
  c.appendChild(meta);
  if(streaks) c.appendChild(el('div',{class:'habit-meta',style:'text-align:center;margin-top:4px'},`Current streak ${streaks.current} · Best ${streaks.best}`));

  const grid = el('div',{class:'cal'});
  const dows = state.weekStart === 1 ? ['M','T','W','T','F','S','S'] : ['S','M','T','W','T','F','S'];
  dows.forEach(d=>grid.appendChild(el('div',{class:'dow'},d)));
  
  const first = new Date(y,m,1);
  let offset = first.getDay() - state.weekStart;
  if (offset < 0) offset += 7;
  for(let i=0;i<offset;i++) grid.appendChild(el('div',{class:'day empty'}));
  
  const dim = daysInMonth(y,m);
  const hDate = new Date(h.startDate + 'T00:00:00');
  
  for(let d=1;d<=dim;d++){
    const idx=d-1;
    const done = getBit(mask,idx)===1;
    const date = new Date(y,m,d);
    const future = date>today;
    const scheduled = isScheduledOn(h,date);
    const beforeStart = date < hDate;
    
    const hasNote = !!localStorage.getItem(noteKey(h.id, dateToYMD(date)));
    const cls = 'day'+(done?' done':'')+(future?' future':'')+(!scheduled?' off':'')+(isSameDay(date,today)?' today':'')+(hasNote?' has-note':'');
    
    const cell = el('div',{
      class:cls, style: done?`background:${h.color}`:'',
      role: (!future && scheduled) ? 'button' : null,
      tabindex: (!future && scheduled) ? '0' : null,
      'aria-label': `${date.toDateString()}: ${beforeStart ? 'before start' : done?'done':'not done'}${!scheduled?' (not scheduled)':''}`
    },String(d));
    
    if(!future && scheduled){
      const toggle = ()=>{
        const nm = setBit(mask,idx,done?0:1);
        saveMonth(h.id,y,m,nm); haptic(8); renderCalendar(); render();
      };
      cell.addEventListener('click',toggle);
      cell.addEventListener('keydown', onKeyActivate(toggle));
    }
    grid.appendChild(cell);
  }
  c.appendChild(grid);

  // Notes UI
  c.appendChild(el('div',{class:'section-header',style:'margin-top:20px'},'Daily Note'));
  const noteDate = new Date(y,m,Math.min(today.getDate(), dim));
  const dateStr = dateToYMD(noteDate);
  c.appendChild(el('div',{class:'habit-meta',style:'margin-bottom:8px'},`Note for ${noteDate.toDateString()}`));
  
  const noteVal = localStorage.getItem(noteKey(h.id, dateStr)) || '';
  const textarea = el('textarea', {rows:'2', placeholder:'How did it go? Any blockers?', style:'resize:none'}, noteVal);
  const saveNoteBtn = el('button', {class:'btn secondary', type:'button', style:'margin-top:10px; padding:10px'}, 'Save Note');
  saveNoteBtn.addEventListener('click', () => {
    const v = textarea.value.trim();
    if (v) localStorage.setItem(noteKey(h.id, dateStr), v);
    else localStorage.removeItem(noteKey(h.id, dateStr));
    showToast('Note saved');
    renderCalendar(); render();
  });
  c.appendChild(textarea);
  c.appendChild(saveNoteBtn);
}

/* ---------- habit form ---------- */
function openHabitForm(habit){
  const isEdit = !!habit;
  const draft = habit ? {...habit, specificDays: habit.specificDays ? [...habit.specificDays] : []} : {
    id:(crypto.randomUUID?crypto.randomUUID():'h'+Date.now().toString(36)+Math.random().toString(36).slice(2)),
    name:'', color:COLORS[state.habits.length%COLORS.length], type:'daily',
    order: state.habits.reduce((mx,h)=>Math.max(mx,h.order),-1)+1, archived:false, icon:'',
    startDate: new Date().toISOString().split('T')[0], paused: false,
    customTarget: 4, specificDays: [1,3,5]
  };

  const c = document.getElementById('modal-content');
  c.innerHTML='';
  const header = el('div',{class:'sheet-header'});
  const cancel = el('button',{class:'sheet-btn',type:'button'},'Cancel');
  cancel.addEventListener('click',hideModal);
  const title = el('div',{class:'sheet-title'},isEdit?'Edit Habit':'New Habit');
  const saveBtn = el('button',{class:'sheet-btn primary',type:'button'},'Save');
  header.appendChild(cancel); header.appendChild(title); header.appendChild(saveBtn);
  c.appendChild(header);

  c.appendChild(el('label',{for:'habitName'},'Name'));
  const nameInput = el('input',{id:'habitName',type:'text',placeholder:'e.g. Gym, Read, Meditate',value:draft.name,maxlength:'40'});
  c.appendChild(nameInput);

  c.appendChild(el('label',{for:'habitStart'},'Start Date'));
  const startInput = el('input',{id:'habitStart',type:'date',value:draft.startDate});
  c.appendChild(startInput);

  c.appendChild(el('label',{},'Schedule'));
  const select = el('select',{id:'habitSchedule'});
  for(const t of TYPES){
    const opt = el('option',{value:t},TYPE_LABELS[t]);
    if(draft.type===t) opt.selected = true;
    select.appendChild(opt);
  }
  c.appendChild(select);

  const customWrap = el('div',{style:'display:none; margin-top:10px'});
  const targetInput = el('input',{type:'number',min:'1',max:'7',value:draft.customTarget,placeholder:'Times per week'});
  customWrap.appendChild(targetInput);
  c.appendChild(customWrap);

  const daysWrap = el('div',{style:'display:none; margin-top:10px; display:flex; gap:6px; flex-wrap:wrap'});
  const dayNames = ['S','M','T','W','T','F','S'];
  for(let i=0;i<7;i++){
    const b = el('button',{type:'button', class:'icon-option'+(draft.specificDays.includes(i)?' sel':''), style:'width:40px;height:40px;font-size:14px'}, dayNames[i]);
    b.addEventListener('click', () => {
      if (draft.specificDays.includes(i)) draft.specificDays = draft.specificDays.filter(x=>x!==i);
      else draft.specificDays.push(i);
      b.classList.toggle('sel');
    });
    daysWrap.appendChild(b);
  }
  c.appendChild(daysWrap);

  const updateScheduleUI = () => {
    customWrap.style.display = select.value === 'custom_week' ? 'block' : 'none';
    daysWrap.style.display = select.value === 'specific_days' ? 'flex' : 'none';
  };
  select.addEventListener('change', updateScheduleUI);
  updateScheduleUI();

  c.appendChild(el('label',{},'Icon'));
  const iconGrid = el('div',{class:'icon-grid'});
  const iconOptions = [];
  const mkIconOpt = (value, display) => {
    const isLetter = value === '';
    const b = el('button',{type:'button',class:'icon-option'+(draft.icon===value?' sel':'')+(isLetter?' letter-opt':''), title: isLetter ? 'Use first letter' : value, 'aria-label': isLetter ? 'Use first letter of name' : `Icon ${value}`}, display);
    b.addEventListener('click',()=>{
      draft.icon = value;
      iconOptions.forEach(o => o.el.classList.toggle('sel', o.val === value));
      if(customInput) customInput.value = (value && !HABIT_EMOJIS.includes(value)) ? value : '';
    });
    iconOptions.push({el:b, val:value}); return b;
  };
  iconGrid.appendChild(mkIconOpt('', 'A'));
  for(const em of HABIT_EMOJIS) iconGrid.appendChild(mkIconOpt(em, em));
  c.appendChild(iconGrid);

  const customInput = el('input',{type:'text',placeholder:'Or type any emoji (e.g. 🧗)',maxlength:'10', value: (draft.icon && !HABIT_EMOJIS.includes(draft.icon)) ? draft.icon : '', style:'margin-top:10px','aria-label':'Custom emoji'});
  customInput.addEventListener('input', ()=>{
    const v = customInput.value.trim();
    draft.icon = v;
    iconOptions.forEach(o => o.el.classList.toggle('sel', o.val === v));
  });
  c.appendChild(customInput);

  c.appendChild(el('label',{},'Color'));
  const swWrap = el('div',{class:'swatches'});
  for(const col of COLORS){
    const sw = el('button',{type:'button',class:'swatch'+(draft.color===col?' sel':''),style:`background:${col}`,'aria-label':`Color ${col}`});
    sw.addEventListener('click',()=>{ draft.color = col; swWrap.querySelectorAll('.swatch').forEach(s=>s.classList.remove('sel')); sw.classList.add('sel'); });
    swWrap.appendChild(sw);
  }
  c.appendChild(swWrap);

  if(isEdit){
    const pauseBtn = el('button',{class:'btn secondary',type:'button',style:'margin-top:16px'}, draft.paused ? 'Resume Habit' : 'Pause Habit');
    pauseBtn.addEventListener('click',()=>{
      const i = state.habits.findIndex(x=>x.id===draft.id);
      if(i < 0) return;
      state.habits[i].paused = !state.habits[i].paused;
      saveMeta(); hideModal(); render();
      showToast(state.habits[i].paused ? 'Habit paused' : 'Habit resumed');
    });
    c.appendChild(pauseBtn);

    const actions = el('div',{class:'row-actions'});
    const up = el('button',{class:'btn secondary',type:'button'},'↑ Move up');
    up.addEventListener('click',()=>{ moveHabit(draft.id,-1); hideModal(); render(); });
    const down = el('button',{class:'btn secondary',type:'button'},'↓ Move down');
    down.addEventListener('click',()=>{ moveHabit(draft.id,1); hideModal(); render(); });
    actions.appendChild(up); actions.appendChild(down); c.appendChild(actions);

    const archiveBtn = el('button',{class:'btn secondary',type:'button',style:'margin-top:10px'}, draft.archived ? 'Unarchive habit' : 'Archive habit');
    archiveBtn.addEventListener('click',()=>{
      const i = state.habits.findIndex(x=>x.id===draft.id);
      if(i < 0) return;
      state.habits[i].archived = !state.habits[i].archived;
      saveMeta(); hideModal(); render();
      showToast(state.habits[i].archived ? 'Habit archived' : 'Habit unarchived');
    });
    c.appendChild(archiveBtn);

    const del = el('button',{class:'btn danger',type:'button'},'Delete habit');
    del.addEventListener('click',()=>{
      if(!confirm('Delete this habit and all its history? This cannot be undone.')) return;
      state.habits = state.habits.filter(x=>x.id!==draft.id);
      for(const k of Object.keys(localStorage)){
        if(k.startsWith(DATA_PREFIX+draft.id+':') || k.startsWith(NOTE_PREFIX+draft.id+':')) localStorage.removeItem(k);
      }
      saveMeta(); hideModal(); render();
    });
    c.appendChild(del);
  }

  saveBtn.addEventListener('click',()=>{
    const name = nameInput.value.trim();
    if(!name){ nameInput.focus(); return; }
    draft.name = name; draft.type = select.value; draft.startDate = startInput.value;
    if (draft.type === 'custom_week') draft.customTarget = parseInt(targetInput.value) || 1;
    if(isEdit){
      const i = state.habits.findIndex(x=>x.id===draft.id);
      state.habits[i] = {...state.habits[i], ...draft};
    } else state.habits.push(draft);
    saveMeta(); hideModal(); render(); haptic(15);
  });

  showModal(); setTimeout(()=>nameInput.focus(),60);
}

function moveHabit(id,dir){
  const sorted = state.habits.slice().sort((a,b)=>a.order-b.order);
  const i = sorted.findIndex(h=>h.id===id); const j = i+dir;
  if(i<0 || j<0 || j>=sorted.length) return;
  const tmp = sorted[i].order; sorted[i].order = sorted[j].order; sorted[j].order = tmp;
  sorted.forEach((h,k)=>{ h.order = k; });
  saveMeta(); render();
}

function toggleDay(habitId,date){
  const h = state.habits.find(x=>x.id===habitId);
  if(!h || h.archived || h.paused) return;
  if(!isScheduledOn(h,date)) return;
  const y=date.getFullYear(), m=date.getMonth(), idx=date.getDate()-1;
  const mask = loadMonth(h.id,y,m);
  const wasDone = getBit(mask,idx)===1;
  
  saveMonth(h.id,y,m,setBit(mask,idx, wasDone?0:1));
  haptic(12);
  
  // Undo toast
  showToast(wasDone ? `Unmarked ${h.name}` : `✓ ${h.name}`, 'Undo', () => {
    saveMonth(h.id,y,m,mask);
    render();
  });

  const scheduled = state.habits.filter(x => !x.archived && isScheduledOn(x,date));
  const allDone = scheduled.every(x=> getBit(loadMonth(x.id,y,m),idx)===1);
  if(!wasDone && allDone && scheduled.length>0) showToast('🎉 All habits done for today!');
  
  render();
  if(calState.habitId===habitId) renderCalendar();
}

/* ---------- import / export / restore ---------- */
async function exportData(){
  const data = { app:'habit-tracker', version:APP_VERSION, exportedAt:new Date().toISOString(), meta:state, data:{}, notes:{} };
  for(const k of Object.keys(localStorage)){
    if(k.startsWith(DATA_PREFIX)) data.data[k] = localStorage.getItem(k);
    if(k.startsWith(NOTE_PREFIX)) data.notes[k] = localStorage.getItem(k);
  }
  
  const blob = new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
  const file = new File([blob], `habit-tracker-${new Date().toISOString().slice(0,10)}.json`, {type: 'application/json'});

  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Habit Tracker Backup' });
      state.lastBackupAt = Date.now(); saveMeta(); render();
    } catch(e) { console.log('Share failed or cancelled', e); }
  } else {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href=url; a.download=file.name;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
    state.lastBackupAt = Date.now(); saveMeta(); render();
    showToast('Backup downloaded ✓');
  }
}

function sanitizeColor(c){ return (typeof c === 'string' && /^#[0-9A-Fa-f]{6}$/.test(c)) ? c : COLORS[0]; }
function sanitizeHabit(h, i){
  if(!h || typeof h !== 'object') return null;
  const name = (typeof h.name === 'string') ? h.name.slice(0, 40).trim() : '';
  if(!name) return null;
  const id = (typeof h.id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(h.id)) ? h.id : ('h'+Date.now().toString(36)+Math.random().toString(36).slice(2,6));
  return {
    id, name,
    type: TYPE_LABELS[h.type] ? h.type : 'daily',
    color: sanitizeColor(h.color),
    icon: (typeof h.icon === 'string') ? h.icon.slice(0, 12) : '',
    order: Number.isFinite(h.order) ? h.order : i,
    archived: !!h.archived,
    paused: !!h.paused,
    startDate: (typeof h.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(h.startDate)) ? h.startDate : new Date().toISOString().split('T')[0],
    customTarget: Number.isFinite(h.customTarget) ? h.customTarget : 1,
    specificDays: Array.isArray(h.specificDays) ? h.specificDays.filter(d => d>=0 && d<=6) : []
  };
}
function sanitizeImport(parsed){
  if(!parsed || typeof parsed !== 'object') return null;
  if(!parsed.meta || !Array.isArray(parsed.meta.habits)) return null;
  const habits = parsed.meta.habits.map(sanitizeHabit).filter(Boolean);
  const userName = typeof parsed.meta.userName === 'string' ? parsed.meta.userName.slice(0, 30) : '';
  const theme = ['system','light','dark'].includes(parsed.meta.theme) ? parsed.meta.theme : 'system';
  const weekStart = [0,1].includes(parsed.meta.weekStart) ? parsed.meta.weekStart : 1;
  const data = {};
  if(parsed.data && typeof parsed.data === 'object'){
    for(const [k,v] of Object.entries(parsed.data)){
      if(typeof k === 'string' && k.startsWith(DATA_PREFIX) && typeof v === 'string' && /^[0-9a-z]{1,10}$/i.test(v)){
        const num = parseInt(v, 36);
        if(Number.isFinite(num) && num >= 0 && num <= 0xFFFFFFFF) data[k] = v;
      }
    }
  }
  const notes = {};
  if(parsed.notes && typeof parsed.notes === 'object'){
    for(const [k,v] of Object.entries(parsed.notes)){
      if(typeof k === 'string' && k.startsWith(NOTE_PREFIX) && typeof v === 'string') notes[k] = v.slice(0, 500);
    }
  }
  return { meta: { version: APP_VERSION, habits, userName, theme, weekStart, lastBackupAt: null }, data, notes };
}
function applyImport(clean) {
  for(const k of Object.keys(localStorage)){
    if(k===META_KEY || k.startsWith(DATA_PREFIX) || k.startsWith(NOTE_PREFIX)) localStorage.removeItem(k);
  }
  state = clean.meta; 
  state.lastBackupAt = null; // Reset to prompt a new manual backup
  saveMeta();
  for(const [k,v] of Object.entries(clean.data)) localStorage.setItem(k,v);
  for(const [k,v] of Object.entries(clean.notes)) localStorage.setItem(k,v);
  applyTheme(state.theme);
  render(); showToast('Restore complete ✓');
}
function importData(){
  const input = document.createElement('input');
  input.type='file'; input.accept='application/json,.json';
  input.addEventListener('change',()=>{
    const file = input.files[0]; if(!file) return;
    const reader = new FileReader();
    reader.onload = ()=>{
      try{
        const parsed = JSON.parse(reader.result);
        const clean = sanitizeImport(parsed);
        if(!clean) throw new Error('Invalid file format');
        if(!confirm('Replace all current data with the imported file?')) return;
        applyImport(clean);
      }catch(e){ alert('Import failed: '+e.message); }
    };
    reader.readAsText(file);
  });
  input.click();
}
function restoreAutoBackup() {
  const raw = localStorage.getItem(AUTOBACKUP_KEY);
  if (!raw) { showToast('No auto-backup found'); return; }
  if (!confirm('Restore from the auto-backup? This will overwrite your current data.')) return;
  try {
    const parsed = JSON.parse(raw);
    const clean = sanitizeImport(parsed);
    if(!clean) throw new Error('Corrupt auto-backup');
    applyImport(clean);
    showToast('Auto-backup restored ✓');
  } catch(e) { alert('Restore failed: ' + e.message); }
}

function downloadIcon(){
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 180 180">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#4F8CFF"/><stop offset="55%" stop-color="#A855F7"/><stop offset="100%" stop-color="#EC4899"/>
    </linearGradient></defs>
    <rect width="180" height="180" rx="40" fill="url(#g)"/>
    <path d="M48 94 L78 124 L134 60" fill="none" stroke="#FFFFFF" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
  const url = URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
  const img = new Image();
  img.onload = ()=>{
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 180;
    canvas.getContext('2d').drawImage(img,0,0,180,180);
    canvas.toBlob(b=>{
      const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'icon-180.png';
      document.body.appendChild(a); a.click(); a.remove();
    },'image/png'); URL.revokeObjectURL(url);
    showToast('Icon downloaded — upload to repo root');
  };
  img.onerror = ()=>{ URL.revokeObjectURL(url); alert('Could not generate icon.'); };
  img.src = url;
}

/* ---------- init ---------- */
function checkDayRollover(){
  if(document.visibilityState !== 'visible') return;
  const t = todayDate();
  if(dayKey(t) !== _lastDayKey){ 
    _lastDayKey = dayKey(t);
    autoBackup(); // Snapshot on day change
    render(); 
  }
}

function init(){
  console.log(`Habit Tracker v${APP_VERSION} loaded`);
  loadMeta();
  applyTheme(state.theme || 'system');
  checkAutoBackup(); // Snapshot on init if >24h since last

  const params = new URLSearchParams(window.location.search);
  if (params.get('action') === 'add') {
    setTimeout(() => openHabitForm(null), 300);
  }

  try{
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = ()=>{ if((state.theme||'system')==='system') applyTheme('system'); };
    if(mq.addEventListener) mq.addEventListener('change', onChange);
    else if(mq.addListener) mq.addListener(onChange);
  }catch(e){}

  document.querySelectorAll('#tabs .tab').forEach(t=>{
    t.addEventListener('click',()=>{ currentView = t.dataset.view; render(); });
  });
  document.getElementById('btnAdd').addEventListener('click',()=>openHabitForm(null));
  document.querySelector('#modal .modal-backdrop').addEventListener('click',hideModal);
  document.addEventListener('keydown',(e)=>{ if(e.key==='Escape') hideModal(); });

  document.addEventListener('visibilitychange', checkDayRollover);
  setInterval(checkDayRollover, 60000);

  if(navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(()=>{});

  render();

  if('serviceWorker' in navigator){
    navigator.serviceWorker.register('./sw.js').then(reg => {
      reg.addEventListener('updatefound', () => {
        const newWorker = reg.installing;
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            document.getElementById('update-banner').classList.remove('hidden');
          }
        });
      });
    }).catch(err=>console.warn('SW failed',err));
  }

  document.getElementById('btnRefresh').addEventListener('click', () => {
    window.location.reload();
  });
}
document.addEventListener('DOMContentLoaded',init);
})();