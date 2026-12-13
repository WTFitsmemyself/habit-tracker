(() => {
'use strict';

const META_KEY = 'ht:meta:v1';
const DATA_PREFIX = 'ht:d:';
const APP_VERSION = 2;
const COLORS = ['#FF3B30','#FF9500','#FFCC00','#34C759','#00C7BE','#007AFF','#5856D6','#AF52DE','#FF2D55','#8E8E93'];
const TYPE_LABELS = {
  daily:'Daily', weekdays:'Mon–Fri', weekend:'Weekends',
  weekly:'1×/week', biweekly:'2×/week', triweekly:'3×/week', fortnightly:'Once/2 weeks'
};
const TYPES = Object.keys(TYPE_LABELS);
const QUOTA_RATE = { weekly:1, biweekly:2, triweekly:3 };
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

let state = { version: APP_VERSION, habits: [], userName: '', theme: 'system' };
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
    parsed.habits = parsed.habits.map(migrateHabit).filter(Boolean);
    state = { version: APP_VERSION, habits: parsed.habits, userName: parsed.userName, theme: parsed.theme };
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
  return h;
}
function saveMeta(){ localStorage.setItem(META_KEY, JSON.stringify(state)); }
function monthKey(id,y,m){ return `${DATA_PREFIX}${id}:${y}-${String(m+1).padStart(2,'0')}`; }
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
  const r = parseInt(hex.slice(1,3),16);
  const g = parseInt(hex.slice(3,5),16);
  const b = parseInt(hex.slice(5,7),16);
  return `rgba(${r},${g},${b},${a})`;
}

/* ---------- dates ---------- */
const daysInMonth = (y,m) => new Date(y,m+1,0).getDate();
function todayDate(){ const d=new Date(); d.setHours(0,0,0,0); return d; }
function dayKey(d){ return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; }
const isSameDay = (a,b) => a.getFullYear()===b.getFullYear() && a.getMonth()===b.getMonth() && a.getDate()===b.getDate();
function getMonday(date){
  const d = new Date(date); d.setHours(0,0,0,0);
  const wd = d.getDay();
  d.setDate(d.getDate() + (wd===0 ? -6 : 1-wd));
  return d;
}
function greetingBase(){
  const h = new Date().getHours();
  if(h<5) return 'Good night';
  if(h<12) return 'Good morning';
  if(h<17) return 'Good afternoon';
  if(h<21) return 'Good evening';
  return 'Good night';
}
function greetingEmoji(){
  const h = new Date().getHours();
  if(h<5) return '🌙';
  if(h<12) return '☀️';
  if(h<17) return '🌤️';
  if(h<21) return '🌆';
  return '🌙';
}
function heroGreeting(){
  const base = greetingBase();
  const emoji = greetingEmoji();
  const name = (state.userName || '').trim();
  return name ? `${base}, ${name} ${emoji}` : `${base} ${emoji}`;
}
function dailyQuote(){
  const today = new Date();
  const start = new Date(today.getFullYear(),0,0);
  const dayOfYear = Math.floor((today - start) / 86400000);
  return QUOTES[dayOfYear % QUOTES.length];
}
function formatDateLong(){
  return new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'});
}

/* ---------- schedule ---------- */
function isScheduledOn(h,date){
  const wd = date.getDay();
  if(h.type==='weekdays') return wd>=1 && wd<=5;
  if(h.type==='weekend')  return wd===0 || wd===6;
  return true;
}
function expectedForMonth(h,y,m,today){
  const dim = daysInMonth(y,m);
  const isCurrent = today && today.getFullYear()===y && today.getMonth()===m;
  const elapsed = isCurrent ? today.getDate() : dim;
  switch(h.type){
    case 'daily': return elapsed;
    case 'weekdays': { let c=0; for(let d=1;d<=elapsed;d++){const w=new Date(y,m,d).getDay(); if(w>=1&&w<=5)c++;} return c; }
    case 'weekend':  { let c=0; for(let d=1;d<=elapsed;d++){const w=new Date(y,m,d).getDay(); if(w===0||w===6)c++;} return c; }
    case 'weekly':    return Math.max(1, Math.floor(elapsed/7));
    case 'biweekly':  return Math.max(1, Math.floor(elapsed/7)) * 2;
    case 'triweekly': return Math.max(1, Math.floor(elapsed/7)) * 3;
    case 'fortnightly': return Math.max(1, Math.floor(elapsed/14));
    default: return 0;
  }
}
function expectedForWeek(h,weekStart){
  if(h.type==='daily') return 7;
  if(h.type==='weekdays') return 5;
  if(h.type==='weekend') return 2;
  if(QUOTA_RATE[h.type]) return QUOTA_RATE[h.type];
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
  if(h.type==='daily' || h.type==='weekdays' || h.type==='weekend'){
    let current=0;
    let d=new Date(today);
    const todayMask = loadMonth(h.id,d.getFullYear(),d.getMonth());
    const todayDone = getBit(todayMask,d.getDate()-1)===1;
    if(isScheduledOn(h,d) && !todayDone) d.setDate(d.getDate()-1);
    for(let i=0;i<400;i++){
      const y=d.getFullYear(),m=d.getMonth(),idx=d.getDate()-1;
      const done = getBit(loadMonth(h.id,y,m),idx)===1;
      if(isScheduledOn(h,d)){ if(done) current++; else break; }
      d.setDate(d.getDate()-1);
    }
    let best=0,run=0;
    let s=new Date(today); s.setDate(s.getDate()-400);
    for(let i=0;i<400;i++){
      const y=s.getFullYear(),m=s.getMonth(),idx=s.getDate()-1;
      const done = getBit(loadMonth(h.id,y,m),idx)===1;
      if(isScheduledOn(h,s)){ if(done){run++; if(run>best) best=run;} else run=0; }
      s.setDate(s.getDate()+1);
    }
    return { current, best };
  }
  // Quota / fortnightly: consecutive weeks meeting target
  const weekStart = getMonday(today);
  let current = 0;
  const curTarget = expectedForWeek(h, weekStart);
  const curDone = countDoneInRange(h, weekStart, today);
  if(curTarget > 0 && curDone >= curTarget) current++;
  let d = new Date(weekStart);
  d.setDate(d.getDate() - 7);
  for(let i=0;i<52;i++){
    const t = expectedForWeek(h, d);
    if(t === 0){ d.setDate(d.getDate()-7); continue; }
    const weekEnd = new Date(d); weekEnd.setDate(weekEnd.getDate()+6);
    const done = countDoneInRange(h, d, weekEnd);
    if(done >= t) current++;
    else break;
    d.setDate(d.getDate()-7);
  }
  let best = current, run = 0;
  let s = new Date(weekStart);
  s.setDate(s.getDate() - 52*7);
  let w = new Date(s);
  while(w <= weekStart){
    const t = expectedForWeek(h, w);
    if(t > 0){
      const weekEnd = new Date(w); weekEnd.setDate(weekEnd.getDate()+6);
      const isCurrentWeek = weekStart.getTime() === w.getTime();
      const endClamped = isCurrentWeek ? today : weekEnd;
      const done = countDoneInRange(h, w, endClamped);
      if(done >= t){ run++; if(run>best) best=run; }
      else if(!isCurrentWeek) run = 0;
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
function btn(tag,attrs={},...kids){
  // Creates a <button type="button"> and forwards the same attrs
  return el(tag,{type:'button',...attrs},...kids);
}
function showModal(){ const m=document.getElementById('modal'); m.classList.remove('hidden'); m.setAttribute('aria-hidden','false'); }
function hideModal(){ const m=document.getElementById('modal'); m.classList.add('hidden'); m.setAttribute('aria-hidden','true'); }
const CHECK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>';

function showToast(message){
  const existing = document.querySelector('.toast');
  if(existing) existing.remove();
  const t = el('div',{class:'toast',role:'status','aria-live':'polite'}, message);
  document.body.appendChild(t);
  requestAnimationFrame(()=>{ requestAnimationFrame(()=>t.classList.add('show')); });
  setTimeout(()=>{
    t.classList.remove('show');
    setTimeout(()=>t.remove(), 320);
  }, 2200);
}
function haptic(ms=10){ if(navigator.vibrate) navigator.vibrate(ms); }

function avatarInitial(name){
  const trimmed = (name||'').trim();
  if(!trimmed) return '?';
  const first = trimmed.match(/[\p{L}\p{N}]/u);
  return first ? first[0].toUpperCase() : trimmed[0];
}
function avatarContent(h){ return h.icon ? h.icon : avatarInitial(h.name); }
function avatarStyle(h){
  return h.icon ? `background:${hexToRgba(h.color, 0.20)}` : `background:${h.color}`;
}
function makeAvatar(h, small){
  const cls = 'habit-avatar'+(small?' sm':'')+(h.icon?' has-icon':'');
  return el('div',{class:cls,style:avatarStyle(h),'aria-hidden':'true'}, avatarContent(h));
}

function onKeyActivate(handler){
  return (e) => {
    if(e.key === 'Enter' || e.key === ' '){
      e.preventDefault();
      handler(e);
    }
  };
}

/* ---------- views ---------- */
function render(){
  _monthCache = new Map();
  const today = todayDate();
  _lastDayKey = dayKey(today);

  const view=document.getElementById('view');
  view.innerHTML='';
  if(currentView==='today') renderToday(view);
  else if(currentView==='stats') renderStats(view);
  else renderSettings(view);
  document.getElementById('viewTitle').textContent =
    currentView==='today' ? 'Today' : currentView==='stats' ? 'Stats' : 'Settings';
  document.querySelectorAll('#tabs .tab').forEach(t =>
    t.classList.toggle('active', t.dataset.view===currentView));
  document.getElementById('btnAdd').style.display = currentView==='today' ? '' : 'none';
}

function renderToday(view){
  const today=todayDate();
  const y=today.getFullYear(), m=today.getMonth();
  const active = state.habits.filter(h=>!h.archived).sort((a,b)=>a.order-b.order);
  const archived = state.habits.filter(h=>h.archived).sort((a,b)=>a.order-b.order);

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
  const weekStart = getMonday(today);
  let done=0, target=0;
  for(const h of active){
    target += expectedForWeek(h,weekStart);
    done   += countDoneInRange(h,weekStart,today);
  }
  const pct = target>0 ? Math.min(1, done/target) : 0;
  const pctDisplay = Math.round(pct*100);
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
  text.appendChild(el('div',{class:'ring-detail'},`${done} of ${target} completed`));
  const wd = today.getDay();
  const daysLeft = wd===0 ? 0 : 7-wd;
  if(daysLeft>0 && pct<1){
    text.appendChild(el('div',{class:'ring-detail',style:'margin-top:4px'},`${daysLeft} day${daysLeft!==1?'s':''} left`));
  } else if(pct>=1 && target>0){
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

  const row = el('div',{
    class:'grouped-row',
    role:'button',
    tabindex:'0',
    'aria-label':`Open calendar for ${label}`
  });
  row.appendChild(makeAvatar(h,false));

  const main = el('div',{class:'habit-main'});
  main.appendChild(el('div',{class:'habit-name'},h.name));
  const meta = el('div',{class:'habit-meta'});
  meta.textContent = pct==null
    ? `${TYPE_LABELS[h.type]} · ${completed} done`
    : `${TYPE_LABELS[h.type]} · ${completed}/${expected}`;
  if(h.archived) meta.appendChild(el('span',{class:'pill neutral',style:'margin-left:8px'},'archived'));
  main.appendChild(meta);
  row.appendChild(main);

  if(pct!=null && st!=='neutral') row.appendChild(el('span',{class:'pill '+st},pct+'%'));

  const toggle = el('button',{
    type:'button',
    class:'check'+(doneToday?' on':''),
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
  if(!heatmapState.y){
    heatmapState.y = today.getFullYear();
    heatmapState.m = today.getMonth();
  }
  const y = heatmapState.y, m = heatmapState.m;

  const counts = {green:0,amber:0,red:0,neutral:0};
  for(const h of active){
    const st = statusFor(completedInMonth(h,y,m),expectedForMonth(h,y,m,today));
    counts[st]++;
  }
  const summary = el('div',{class:'ring-card'});
  const st = el('div',{class:'ring-text'});
  st.appendChild(el('div',{class:'ring-title'},
    new Date(y,m,1).toLocaleDateString(undefined,{month:'long',year:'numeric'})));
  const chips = el('div',{style:'display:flex;gap:8px;margin-top:8px;flex-wrap:wrap'});
  if(counts.green) chips.appendChild(el('span',{class:'pill green'},`${counts.green} on track`));
  if(counts.amber) chips.appendChild(el('span',{class:'pill amber'},`${counts.amber} amber`));
  if(counts.red)   chips.appendChild(el('span',{class:'pill red'},`${counts.red} red`));
  if(counts.neutral) chips.appendChild(el('span',{class:'pill neutral'},`${counts.neutral} n/a`));
  st.appendChild(chips);
  summary.appendChild(st);
  view.appendChild(summary);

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
      const s2=statusFor(completedInMonth(h,d.getFullYear(),d.getMonth()),
        expectedForMonth(h,d.getFullYear(),d.getMonth(),today));
      trend.appendChild(el('span',{class:s2}));
    }
    topLine.appendChild(trend);
    row.appendChild(topLine);
    row.appendChild(renderHabitStrip(h,y,m,today));
    grouped.appendChild(row);
  }
  view.appendChild(grouped);
  view.appendChild(el('div',{class:'habit-meta',style:'text-align:center;margin-top:18px'},
    'Trend dots = last 3 months · Strip = days of this month'));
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
  nav.appendChild(prev); nav.appendChild(title); nav.appendChild(next);
  card.appendChild(nav);

  const grid = el('div',{class:'heatmap-grid'});
  ['M','T','W','T','F','S','S'].forEach(d=>grid.appendChild(el('div',{class:'heatmap-dow'},d)));
  const first = new Date(y,m,1);
  const offset = (first.getDay()+6)%7;
  for(let i=0;i<offset;i++) grid.appendChild(el('div',{class:'heatmap-day empty'}));
  const dim = daysInMonth(y,m);
  for(let d=1;d<=dim;d++){
    const date = new Date(y,m,d);
    let scheduled=0, done=0;
    for(const h of active){
      if(isScheduledOn(h,date)){
        scheduled++;
        if(getBit(loadMonth(h.id,y,m), d-1)===1) done++;
      }
    }
    let level = 0;
    if(scheduled>0 && done>0){
      const r = done/scheduled;
      level = done>=scheduled ? 4 : (r>=0.66 ? 3 : r>=0.33 ? 2 : 1);
    }
    const future = date>today;
    grid.appendChild(el('div',{
      class:'heatmap-day'+(future?' future':'')+(isSameDay(date,today)?' today':''),
      'data-level': String(future ? 0 : level),
      'aria-label': `${date.toDateString()}: ${done} of ${scheduled} done`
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
  gp.appendChild(actionRow(state.userName || 'Your Name',
    state.userName ? 'Tap to change greeting name' : 'Get a personalized greeting', openNameForm));
  const themeLabel = {system:'Match system', light:'Light', dark:'Dark'}[state.theme||'system'];
  gp.appendChild(actionRow('Appearance', themeLabel, openThemePicker));
  view.appendChild(gp);

  view.appendChild(el('div',{class:'section-header'},'Data'));
  const g1 = el('div',{class:'grouped'});
  g1.appendChild(actionRow('Export data','Back up as JSON',exportData));
  g1.appendChild(actionRow('Import data','Restore from JSON',importData));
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
  if(navigator.storage && navigator.storage.estimate){
    navigator.storage.estimate().then(({usage})=>{
      const row = el('div',{class:'grouped-row no-press',style:'cursor:default'});
      const mm = el('div',{class:'habit-main'});
      mm.appendChild(el('div',{class:'habit-name'},'Storage used'));
      row.appendChild(mm);
      row.appendChild(el('div',{class:'habit-meta'},`${((usage||0)/1024).toFixed(1)} KB`));
      g3.appendChild(row);
    }).catch(()=>{});
  }
  view.appendChild(g3);

  view.appendChild(el('div',{class:'habit-meta',style:'text-align:center;padding:28px 20px 8px'},
    `Version ${APP_VERSION} · Data stays on this device`));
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

/* ---------- theme picker ---------- */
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
    const row = el('div',{class:'grouped-row',role:'button',tabindex:'0','aria-label':o.label});
    const main = el('div',{class:'habit-main'});
    main.appendChild(el('div',{class:'habit-name'}, o.label));
    main.appendChild(el('div',{class:'habit-meta'}, o.sub));
    row.appendChild(main);
    if((state.theme||'system')===o.value){
      row.appendChild(el('span',{style:'color:var(--blue);font-weight:700;font-size:18px','aria-hidden':'true'}, '✓'));
    }
    const pick = ()=>{ applyTheme(o.value); hideModal(); render(); showToast(`Appearance: ${o.label}`); };
    row.addEventListener('click', pick);
    row.addEventListener('keydown', onKeyActivate(pick));
    g.appendChild(row);
  }
  c.appendChild(g);
  showModal();
}

/* ---------- name form ---------- */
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
  c.appendChild(el('div',{class:'habit-meta',style:'padding:10px 4px 0'},
    'This name is only used to personalize your greeting. It never leaves your device.'));

  saveBtn.addEventListener('click',()=>{
    state.userName = input.value.trim();
    saveMeta(); hideModal(); render();
    showToast(state.userName ? `Hi, ${state.userName}! 👋` : 'Name cleared');
  });
  showModal();
  setTimeout(()=>input.focus(),60);
}

/* ---------- calendar ---------- */
function openCalendar(habitId,y,m){
  const h = state.habits.find(x=>x.id===habitId);
  if(!h) return;
  if(y==null){ const t=todayDate(); y=t.getFullYear(); m=t.getMonth(); }
  calState = { habitId, y, m };
  renderCalendar();
  showModal();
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
  const label = el('div',{style:'flex:1;text-align:center;font-weight:600'},
    new Date(y,m,1).toLocaleDateString(undefined,{month:'long',year:'numeric'}));
  nav.appendChild(prev); nav.appendChild(label); nav.appendChild(next);
  c.appendChild(nav);

  const meta = el('div',{class:'habit-meta',style:'text-align:center;margin-top:10px'});
  meta.textContent = expected>0 ? `${completed} of ${expected} expected this month` : `${completed} done this month`;
  if(pct!=null) meta.appendChild(el('span',{class:'pill '+st,style:'margin-left:8px'},pct+'%'));
  c.appendChild(meta);
  if(streaks){
    c.appendChild(el('div',{class:'habit-meta',style:'text-align:center;margin-top:4px'},
      `Current streak ${streaks.current} · Best ${streaks.best}`));
  }

  const grid = el('div',{class:'cal'});
  ['M','T','W','T','F','S','S'].forEach(d=>grid.appendChild(el('div',{class:'dow'},d)));
  const first = new Date(y,m,1);
  const offset = (first.getDay()+6)%7;
  for(let i=0;i<offset;i++) grid.appendChild(el('div',{class:'day empty'}));
  const dim = daysInMonth(y,m);
  for(let d=1;d<=dim;d++){
    const idx=d-1;
    const done = getBit(mask,idx)===1;
    const date = new Date(y,m,d);
    const future = date>today;
    const scheduled = isScheduledOn(h,date);
    const cls = 'day'+(done?' done':'')+(future?' future':'')+(!scheduled?' off':'')+(isSameDay(date,today)?' today':'');
    const cell = el('div',{
      class:cls,style: done?`background:${h.color}`:'',
      role: (!future && scheduled) ? 'button' : null,
      tabindex: (!future && scheduled) ? '0' : null,
      'aria-label': `${date.toDateString()}: ${done?'done':'not done'}${!scheduled?' (not scheduled)':''}`
    },String(d));
    if(!future && scheduled){
      const toggle = ()=>{
        const nm = setBit(mask,idx,done?0:1);
        saveMonth(h.id,y,m,nm);
        haptic(8); renderCalendar(); render();
      };
      cell.addEventListener('click',toggle);
      cell.addEventListener('keydown', onKeyActivate(toggle));
    }
    grid.appendChild(cell);
  }
  c.appendChild(grid);
}

/* ---------- habit form ---------- */
function openHabitForm(habit){
  const isEdit = !!habit;
  const draft = habit ? {...habit} : {
    id:(crypto.randomUUID?crypto.randomUUID():'h'+Date.now().toString(36)+Math.random().toString(36).slice(2)),
    name:'', color:COLORS[state.habits.length%COLORS.length], type:'daily',
    order: state.habits.reduce((mx,h)=>Math.max(mx,h.order),-1)+1, archived:false, icon:''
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

  c.appendChild(el('label',{},'Icon'));
  const iconGrid = el('div',{class:'icon-grid'});
  const iconOptions = [];
  const mkIconOpt = (value, display) => {
    const isLetter = value === '';
    const b = el('button',{
      type:'button',
      class:'icon-option'+(draft.icon===value?' sel':'')+(isLetter?' letter-opt':''),
      title: isLetter ? 'Use first letter' : value,
      'aria-label': isLetter ? 'Use first letter of name' : `Icon ${value}`
    }, display);
    b.addEventListener('click',()=>{
      draft.icon = value;
      iconOptions.forEach(o => o.el.classList.toggle('sel', o.val === value));
      if(customInput) customInput.value = (value && !HABIT_EMOJIS.includes(value)) ? value : '';
    });
    iconOptions.push({el:b, val:value});
    return b;
  };
  iconGrid.appendChild(mkIconOpt('', 'A'));
  for(const em of HABIT_EMOJIS) iconGrid.appendChild(mkIconOpt(em, em));
  c.appendChild(iconGrid);

  const customInput = el('input',{type:'text',placeholder:'Or type any emoji (e.g. 🧗)',maxlength:'10',
    value: (draft.icon && !HABIT_EMOJIS.includes(draft.icon)) ? draft.icon : '',
    style:'margin-top:10px','aria-label':'Custom emoji'});
  customInput.addEventListener('input', ()=>{
    const v = customInput.value.trim();
    draft.icon = v;
    iconOptions.forEach(o => o.el.classList.toggle('sel', o.val === v));
  });
  c.appendChild(customInput);

  c.appendChild(el('label',{},'Color'));
  const swWrap = el('div',{class:'swatches'});
  for(const col of COLORS){
    const sw = el('button',{
      type:'button',
      class:'swatch'+(draft.color===col?' sel':''),
      style:`background:${col}`,
      'aria-label':`Color ${col}`
    });
    sw.addEventListener('click',()=>{
      draft.color = col;
      swWrap.querySelectorAll('.swatch').forEach(s=>s.classList.remove('sel'));
      sw.classList.add('sel');
    });
    swWrap.appendChild(sw);
  }
  c.appendChild(swWrap);

  c.appendChild(el('label',{for:'habitSchedule'},'Schedule'));
  const select = el('select',{id:'habitSchedule'});
  for(const t of TYPES){
    const opt = el('option',{value:t},TYPE_LABELS[t]);
    if(draft.type===t) opt.selected = true;
    select.appendChild(opt);
  }
  c.appendChild(select);

  if(isEdit){
    const actions = el('div',{class:'row-actions'});
    const up = el('button',{class:'btn secondary',type:'button'},'↑ Move up');
    up.addEventListener('click',()=>{ moveHabit(draft.id,-1); hideModal(); render(); });
    const down = el('button',{class:'btn secondary',type:'button'},'↓ Move down');
    down.addEventListener('click',()=>{ moveHabit(draft.id,1); hideModal(); render(); });
    actions.appendChild(up); actions.appendChild(down);
    c.appendChild(actions);

    // Archive / Unarchive
    const archiveBtn = el('button',{class:'btn secondary',type:'button',style:'margin-top:10px'},
      draft.archived ? 'Unarchive habit' : 'Archive habit');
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
        if(k.startsWith(DATA_PREFIX+draft.id+':')) localStorage.removeItem(k);
      }
      saveMeta(); hideModal(); render();
    });
    c.appendChild(del);
  }

  saveBtn.addEventListener('click',()=>{
    const name = nameInput.value.trim();
    if(!name){ nameInput.focus(); return; }
    draft.name = name; draft.type = select.value;
    if(isEdit){
      const i = state.habits.findIndex(x=>x.id===draft.id);
      state.habits[i] = {...state.habits[i], ...draft};
    } else state.habits.push(draft);
    saveMeta(); hideModal(); render();
    haptic(15);
  });

  showModal();
  setTimeout(()=>nameInput.focus(),60);
}

function moveHabit(id,dir){
  const sorted = state.habits.slice().sort((a,b)=>a.order-b.order);
  const i = sorted.findIndex(h=>h.id===id);
  const j = i+dir;
  if(i<0 || j<0 || j>=sorted.length) return;
  const tmp = sorted[i].order;
  sorted[i].order = sorted[j].order;
  sorted[j].order = tmp;
  sorted.forEach((h,k)=>{ h.order = k; });
  saveMeta(); render();
}

function toggleDay(habitId,date){
  const h = state.habits.find(x=>x.id===habitId);
  if(!h || h.archived) return;
  if(!isScheduledOn(h,date)) return;
  const y=date.getFullYear(), m=date.getMonth(), idx=date.getDate()-1;
  const mask = loadMonth(h.id,y,m);
  const wasDone = getBit(mask,idx)===1;
  saveMonth(h.id,y,m,setBit(mask,idx, wasDone?0:1));

  if(!wasDone && isSameDay(date,todayDate())){
    haptic(12);
    const scheduled = state.habits.filter(x => !x.archived && isScheduledOn(x,date));
    const allDone = scheduled.every(x=> getBit(loadMonth(x.id,y,m),idx)===1);
    if(allDone && scheduled.length>0) showToast('🎉 All habits done for today!');
    else showToast(`✓ ${h.name}`);
  }

  render();
  if(calState.habitId===habitId) renderCalendar();
}

/* ---------- import / export ---------- */
function exportData(){
  const data = { app:'habit-tracker', version:APP_VERSION, exportedAt:new Date().toISOString(), meta:state, data:{} };
  for(const k of Object.keys(localStorage)){
    if(k.startsWith(DATA_PREFIX)) data.data[k] = localStorage.getItem(k);
  }
  const blob = new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href=url; a.download=`habit-tracker-${new Date().toISOString().slice(0,10)}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
  showToast('Backup downloaded ✓');
}

function sanitizeColor(c){
  return (typeof c === 'string' && /^#[0-9A-Fa-f]{6}$/.test(c)) ? c : COLORS[0];
}
function sanitizeHabit(h, i){
  if(!h || typeof h !== 'object') return null;
  const name = (typeof h.name === 'string') ? h.name.slice(0, 40).trim() : '';
  if(!name) return null;
  const id = (typeof h.id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(h.id))
    ? h.id
    : ('h'+Date.now().toString(36)+Math.random().toString(36).slice(2,6));
  return {
    id,
    name,
    type: TYPE_LABELS[h.type] ? h.type : 'daily',
    color: sanitizeColor(h.color),
    icon: (typeof h.icon === 'string') ? h.icon.slice(0, 12) : '',
    order: Number.isFinite(h.order) ? h.order : i,
    archived: !!h.archived
  };
}
function sanitizeImport(parsed){
  if(!parsed || typeof parsed !== 'object') return null;
  if(!parsed.meta || !Array.isArray(parsed.meta.habits)) return null;
  const habits = parsed.meta.habits.map(sanitizeHabit).filter(Boolean);
  const userName = typeof parsed.meta.userName === 'string' ? parsed.meta.userName.slice(0, 30) : '';
  const theme = ['system','light','dark'].includes(parsed.meta.theme) ? parsed.meta.theme : 'system';
  const data = {};
  if(parsed.data && typeof parsed.data === 'object'){
    for(const [k,v] of Object.entries(parsed.data)){
      if(typeof k === 'string' && k.startsWith(DATA_PREFIX) && typeof v === 'string' && /^[0-9a-z]{1,10}$/i.test(v)){
        const num = parseInt(v, 36);
        if(Number.isFinite(num) && num >= 0 && num <= 0xFFFFFFFF) data[k] = v;
      }
    }
  }
  return { meta: { version: APP_VERSION, habits, userName, theme }, data };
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
        for(const k of Object.keys(localStorage)){
          if(k===META_KEY || k.startsWith(DATA_PREFIX)) localStorage.removeItem(k);
        }
        state = clean.meta; saveMeta();
        for(const [k,v] of Object.entries(clean.data)) localStorage.setItem(k,v);
        applyTheme(state.theme);
        render(); showToast('Import complete ✓');
      }catch(e){ alert('Import failed: '+e.message); }
    };
    reader.readAsText(file);
  });
  input.click();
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
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 180;
    canvas.getContext('2d').drawImage(img,0,0,180,180);
    canvas.toBlob(b=>{
      const a = document.createElement('a');
      a.href = URL.createObjectURL(b);
      a.download = 'icon-180.png';
      document.body.appendChild(a); a.click(); a.remove();
    },'image/png');
    URL.revokeObjectURL(url);
    showToast('Icon downloaded — upload to repo root');
  };
  img.onerror = ()=>{ URL.revokeObjectURL(url); alert('Could not generate icon.'); };
  img.src = url;
}

/* ---------- init ---------- */
function checkDayRollover(){
  if(document.visibilityState !== 'visible') return;
  const t = todayDate();
  if(dayKey(t) !== _lastDayKey){ render(); }
}

function init(){
  console.log(`Habit Tracker v${APP_VERSION} loaded`);
  loadMeta();
  applyTheme(state.theme || 'system');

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
    navigator.serviceWorker.register('./sw.js').catch(err=>console.warn('SW failed',err));
  }
}
document.addEventListener('DOMContentLoaded',init);
})();