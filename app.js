'use strict';

/* ============================================================
   기본 유틸
   ============================================================ */
const $ = (s, el = document) => el.querySelector(s);
const app = $('#app');
const DAY = 86400000;
const today = () => { const d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / DAY); };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const CARD = Object.fromEntries(CARDS.map(c => [c.id, c]));

/* 복습 간격(일). stage 1 = 내일, 2 = 5일 뒤, ... */
const LADDER = [0, 1, 5, 14, 30, 60, 120, 240];
const SLOW_MS = 9000; // 이보다 오래 고민하면 '확실히 아는 것'으로 보지 않음

function intervalLabel(days) {
  if (days <= 1) return '내일';
  if (days < 30) return `${days}일 뒤`;
  if (days < 60) return '1달 뒤';
  return `${Math.round(days / 30)}달 뒤`;
}

/* ============================================================
   저장 (localStorage + 영구 저장 요청 + 백업)
   ============================================================ */
const KEY = 'nihongo-srs-v1';
const defaultSettings = () => ({ dailyNew: 10, rate: 0.9, speak: true, furi: true, autoplay: true, level: 'auto', typing: true });
function fresh() {
  return { v: 1, cards: {}, settings: defaultSettings(), log: {}, order: shuffle(CARDS.map(c => c.id)), lastBackup: 0, created: Date.now() };
}
function normalize(s) {
  if (!s || typeof s !== 'object' || !s.cards) s = fresh();
  s.settings = Object.assign(defaultSettings(), s.settings || {});
  s.log = s.log || {};
  const seen = new Set();
  s.order = (s.order || []).filter(id => CARD[id] && !seen.has(id) && seen.add(id));
  for (const c of CARDS) if (!seen.has(c.id)) s.order.push(c.id); // 새로 추가된 단어
  return s;
}
function load() {
  try { return normalize(JSON.parse(localStorage.getItem(KEY))); } catch (e) { return fresh(); }
}
let state = load();
function save() {
  state.updated = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch (e) { alert('저장에 실패했어요: ' + e.message); }
}
let persisted = null;
if (navigator.storage && navigator.storage.persist) {
  navigator.storage.persisted().then(p => p || navigator.storage.persist()).then(p => { persisted = p; });
}

/* ============================================================
   문장 파싱 / 렌더링
   ============================================================ */
function parse(s) {
  const out = []; let tg = false, i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (ch === '{') { tg = true; i++; continue; }
    if (ch === '}') { tg = false; i++; continue; }
    if (ch === '[') {
      const j = s.indexOf(']', i);
      const [b, r] = s.slice(i + 1, j).split('|');
      out.push({ b, r, tg }); i = j + 1; continue;
    }
    const last = out[out.length - 1];
    if (last && !last.r && last.tg === tg) last.b += ch; else out.push({ b: ch, tg });
    i++;
  }
  return out;
}
const surface = s => parse(s).map(x => x.b).join('');
const targetSurface = s => parse(s).filter(x => x.tg).map(x => x.b).join('');
const targetKana = s => parse(s).filter(x => x.tg).map(x => x.r || x.b).join('');
function blankHTML(s, furi, inner = '') {
  let html = '', done = false;
  for (const seg of parse(s)) {
    if (seg.tg) { if (!done) { html += `<span class="blank">${inner || '&emsp;?&emsp;'}</span>`; done = true; } continue; }
    html += seg.r ? `<ruby>${esc(seg.b)}<rt>${furi ? esc(seg.r) : ''}</rt></ruby>` : esc(seg.b);
  }
  return html;
}

/* 로마자 → 히라가나 (일본어 키보드가 없어도 입력 가능) */
const ROMA = {a:'あ',i:'い',u:'う',e:'え',o:'お',ka:'か',ki:'き',ku:'く',ke:'け',ko:'こ',sa:'さ',si:'し',shi:'し',su:'す',se:'せ',so:'そ',
  ta:'た',ti:'ち',chi:'ち',tu:'つ',tsu:'つ',te:'て',to:'と',na:'な',ni:'に',nu:'ぬ',ne:'ね',no:'の',ha:'は',hi:'ひ',hu:'ふ',fu:'ふ',he:'へ',ho:'ほ',
  ma:'ま',mi:'み',mu:'む',me:'め',mo:'も',ya:'や',yu:'ゆ',yo:'よ',ra:'ら',ri:'り',ru:'る',re:'れ',ro:'ろ',wa:'わ',wo:'を',nn:'ん',"n'":'ん',
  ga:'が',gi:'ぎ',gu:'ぐ',ge:'げ',go:'ご',za:'ざ',zi:'じ',ji:'じ',zu:'ず',ze:'ぜ',zo:'ぞ',da:'だ',di:'ぢ',du:'づ',de:'で',do:'ど',
  ba:'ば',bi:'び',bu:'ぶ',be:'べ',bo:'ぼ',pa:'ぱ',pi:'ぴ',pu:'ぷ',pe:'ぺ',po:'ぽ',
  kya:'きゃ',kyu:'きゅ',kyo:'きょ',sha:'しゃ',shu:'しゅ',sho:'しょ',sya:'しゃ',syu:'しゅ',syo:'しょ',cha:'ちゃ',chu:'ちゅ',cho:'ちょ',tya:'ちゃ',tyu:'ちゅ',tyo:'ちょ',
  nya:'にゃ',nyu:'にゅ',nyo:'にょ',hya:'ひゃ',hyu:'ひゅ',hyo:'ひょ',mya:'みゃ',myu:'みゅ',myo:'みょ',rya:'りゃ',ryu:'りゅ',ryo:'りょ',
  gya:'ぎゃ',gyu:'ぎゅ',gyo:'ぎょ',ja:'じゃ',ju:'じゅ',jo:'じょ',jya:'じゃ',jyu:'じゅ',jyo:'じょ',zya:'じゃ',zyu:'じゅ',zyo:'じょ',
  bya:'びゃ',byu:'びゅ',byo:'びょ',pya:'ぴゃ',pyu:'ぴゅ',pyo:'ぴょ',fa:'ふぁ',fi:'ふぃ',fe:'ふぇ',fo:'ふぉ',
  xa:'ぁ',xi:'ぃ',xu:'ぅ',xe:'ぇ',xo:'ぉ',la:'ぁ',li:'ぃ',lu:'ぅ',le:'ぇ',lo:'ぉ',xya:'ゃ',xyu:'ゅ',xyo:'ょ',xtu:'っ',ltu:'っ','-':'ー'};
function romaToKana(src) {
  let s = src.toLowerCase(), out = '';
  while (s.length) {
    if (/^([bcdfghjkmprstvwz])\1/.test(s)) { out += 'っ'; s = s.slice(1); continue; }
    if (/^n(?![aiueoy'n])/.test(s) && s.length > 1) { out += 'ん'; s = s.slice(1); continue; }
    let hit = false;
    for (const len of [3, 2, 1]) {
      const k = s.slice(0, len);
      if (ROMA[k]) { out += ROMA[k]; s = s.slice(len); hit = true; break; }
    }
    if (!hit) { out += s[0] === 'n' && s.length === 1 ? 'ん' : s[0]; s = s.slice(1); }
  }
  return out;
}
const normKana = t => toHira(romaToKana(t.trim().replace(/\s+/g, '')));
const kanaOf = s => parse(s).map(x => x.r || x.b).join('');

function sentenceHTML(s, { hideTarget = false, furi = true } = {}) {
  let html = '', inT = false;
  for (const seg of parse(s)) {
    if (seg.tg && !inT) { html += '<span class="tg">'; inT = true; }
    if (!seg.tg && inT) { html += '</span>'; inT = false; }
    const show = seg.r && (seg.tg ? !hideTarget : furi);
    html += seg.r
      ? `<ruby>${esc(seg.b)}<rt>${show ? esc(seg.r) : ''}</rt></ruby>`
      : esc(seg.b);
  }
  if (inT) html += '</span>';
  return html;
}

/* ============================================================
   음성 (TTS / 음성 인식)
   ============================================================ */
let jaVoice = null;
function pickVoice() {
  const vs = speechSynthesis.getVoices().filter(v => v.lang && v.lang.replace('_', '-').startsWith('ja'));
  jaVoice = vs.find(v => /Kyoko|O-ren|Google|Siri|Premium|Enhanced/i.test(v.name)) || vs[0] || null;
}
if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
function speak(text, rate) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'ja-JP'; u.rate = rate || state.settings.rate;
  if (jaVoice) u.voice = jaVoice;
  speechSynthesis.speak(u);
}
const speakSentence = c => speak(surface(c.s));
const speakWord = c => speak(c.kana ? c.w : c.r);

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const canSpeak = () => !!SR && state.settings.speak;

function toHira(s) { return s.replace(/[ァ-ヶ]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60)); }
function clean(s) { return toHira(s).replace(/[\s、。！？!?,.・「」『』（）()ー〜~…]/g, ''); }
function lev(a, b) {
  a = [...a]; b = [...b];
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
function sim(a, b) { a = clean(a); b = clean(b); if (!a || !b) return 0; return 1 - lev(a, b) / Math.max([...a].length, [...b].length); }

/* ============================================================
   보기(오답) 만들기
   ============================================================ */
const VOICED = { か:'が',き:'ぎ',く:'ぐ',け:'げ',こ:'ご',さ:'ざ',し:'じ',す:'ず',せ:'ぜ',そ:'ぞ',た:'だ',ち:'ぢ',つ:'づ',て:'で',と:'ど',は:'ば',ひ:'び',ふ:'ぶ',へ:'べ',ほ:'ぼ' };
const UNVOICED = Object.fromEntries(Object.entries(VOICED).map(([a, b]) => [b, a]));
const HANDAKU = { は:'ぱ',ひ:'ぴ',ふ:'ぷ',へ:'ぺ',ほ:'ぽ',ば:'ぱ',び:'ぴ',ぶ:'ぷ',べ:'ぺ',ぼ:'ぽ' };
const O_ROW = 'こそとのほもよろごぞどぼぽょお';
const SOKUON_OK = 'かきくけこさしすせそたちつてとぱぴぷぺぽ';
const GOJUON = ['あいうえお','かきくけこ','がぎぐげご','さしすせそ','ざじずぜぞ','たちつてと','だぢづでど','なにぬねの','はひふへほ','ばびぶべぼ','まみむめも','やゆよ','らりるれろ','わを'];

function readingDistractors(card) {
  const r = card.r, a = [...r], set = new Set();
  const put = x => { if (x && x !== r) set.add(x); };
  const with_ = (i, rep) => { const b = [...a]; b[i] = rep; return b.join(''); };
  const without = i => { const b = [...a]; b.splice(i, 1); return b.join(''); };
  const insert = (i, ch) => { const b = [...a]; b.splice(i, 0, ch); return b.join(''); };
  // 동사·형용사는 어미(마지막 글자)는 그대로 두고 앞부분만 바꿈
  const stem = /[぀-ゟ]$/.test(card.w) ? a.length - 1 : a.length;
  for (let i = 0; i < stem; i++) {
    const ch = a[i];
    if (VOICED[ch]) put(with_(i, VOICED[ch]));
    if (UNVOICED[ch]) put(with_(i, UNVOICED[ch]));
    if (HANDAKU[ch] && i > 0) put(with_(i, HANDAKU[ch]));
    if (ch === 'っ') put(without(i));
    if (ch === 'ん' && i > 0) put(without(i));
    if (ch === 'う' && i > 0 && (O_ROW.includes(a[i - 1]) || a[i - 1] === 'ゅ')) put(without(i));
    if (ch === 'い' && i > 0 && 'えけせてねへめれげぜでべぺ'.includes(a[i - 1])) put(without(i));
    if (ch === 'ゅ') put(with_(i, 'ょ'));
    if (ch === 'ょ') put(with_(i, 'ゅ'));
    if ('ゃゅょ'.includes(ch)) put(with_(i, { ゃ:'や', ゅ:'ゆ', ょ:'よ' }[ch]));
    if (O_ROW.includes(ch) && a[i + 1] !== 'う') put(insert(i + 1, 'う'));
    if (i > 0 && SOKUON_OK.includes(ch) && !'っんー'.includes(a[i - 1])) put(insert(i, 'っ'));
  }
  // 2순위: 같은 행의 다른 모음 (いま → いめ, のむ → なむ)
  const tier2 = new Set();
  for (let i = 0; i < stem; i++) {
    const row = GOJUON.find(rw => rw.includes(a[i]));
    if (row) for (const v of row) if (v !== a[i]) { const x = with_(i, v); if (x !== r) tier2.add(x); }
  }
  const others = new Set(CARDS.filter(c => c.id !== card.id).map(c => c.r));
  const pool = [];
  for (const tier of [shuffle([...set]), shuffle([...tier2].filter(x => !set.has(x)))])
    for (const x of tier) if (pool.length < 3 && !others.has(x) && !pool.includes(x)) pool.push(x);
  if (pool.length < 3) {
    const extra = shuffle(CARDS.filter(c => c.id !== card.id && Math.abs([...c.r].length - a.length) <= 1).map(c => c.r));
    for (const x of extra) if (pool.length < 3 && !pool.includes(x)) pool.push(x);
  }
  return pool;
}

function pickOthers(card, n, key) {
  const ok = c => c.id !== card.id && c[key] !== card[key];
  const same = shuffle(CARDS.filter(c => ok(c) && c.cat === card.cat && c.lv === card.lv));
  const sameLv = shuffle(CARDS.filter(c => ok(c) && c.lv === card.lv));
  const rest = shuffle(CARDS.filter(ok)).slice(0, 50);
  const out = [];
  for (const c of [...same.slice(0, 2), ...sameLv.slice(0, 20), ...rest]) if (out.length < n && !out.some(o => o[key] === c[key])) out.push(c);
  return out;
}

/* ============================================================
   복습 스케줄 (SRS)
   ============================================================ */
const blankTrack = () => ({ stage: 0, due: 0, ok: 0, ng: 0 });
function cs(id) { return state.cards[id]; }
function isNewCard(id) { return !state.cards[id]; }

function grade(id, track, correct, ms, wasNew) {
  if (!state.cards[id]) state.cards[id] = { m: blankTrack(), r: blankTrack(), first: today() };
  const t = state.cards[id][track];
  if (correct) {
    t.ok++;
    if (wasNew) t.stage = ms < SLOW_MS ? 5 : 3;          // 처음 봤는데 바로 맞히면 이미 아는 단어 → 2달 뒤
    else if (ms > SLOW_MS * 2 && t.stage >= 3) t.stage = t.stage; // 너무 오래 고민 → 단계 유지
    else t.stage = Math.min(t.stage + 1, LADDER.length - 1);
  } else {
    t.ng++;
    t.stage = 1;                                         // 틀리면 내일 → 맞히면 5일 뒤 → ...
  }
  t.due = today() + LADDER[t.stage];
  t.last = today();
  if (CARD[id].kana) state.cards[id].r = { ...t };  // 가나로만 된 단어는 읽기 = 뜻
  const L = state.log[today()] || (state.log[today()] = { n: 0, r: 0, ok: 0, ng: 0 });
  correct ? L.ok++ : L.ng++;
  return LADDER[t.stage];
}

function dueTracks(id) {
  const c = state.cards[id]; if (!c) return [];
  return (CARD[id].kana ? ['m'] : ['m', 'r']).filter(k => c[k].due <= today());
}
function newTodayCount() { return (state.log[today()] || {}).n || 0; }
function counts() {
  let due = 0, learning = 0, known = 0, mastered = 0;
  for (const id of state.order) {
    const c = state.cards[id]; if (!c) continue;
    if (dueTracks(id).length) due++;
    const s = Math.min(c.m.stage, c.r.stage);
    if (s >= 6) mastered++; else if (s >= 4) known++; else learning++;
  }
  const newLeft = Math.max(0, state.settings.dailyNew - newTodayCount());
  const newAvail = newPool().length;
  return { due, learning, known, mastered, newToday: Math.min(newLeft, newAvail), newAvail, studied: Object.keys(state.cards).length };
}
// 새 단어 후보: 설정한 급수(자동이면 쉬운 급수부터)
const LV_RANK = Object.fromEntries(LEVELS.map((l, i) => [l, i]));
function newPool() {
  const f = state.settings.level;
  const ids = state.order.filter(id => isNewCard(id) && (f === 'auto' || CARD[id].lv === f));
  return ids.sort((a, b) => LV_RANK[CARD[a].lv] - LV_RANK[CARD[b].lv]);
}
function levelStats() {
  return LEVELS.map(lv => {
    const ids = CARDS.filter(c => c.lv === lv).map(c => c.id);
    const known = ids.filter(id => { const c = state.cards[id]; return c && Math.min(c.m.stage, c.r.stage) >= 4; }).length;
    const seen = ids.filter(id => state.cards[id]).length;
    return { lv, total: ids.length, known, seen };
  }).filter(x => x.total);
}
function streak() {
  let d = today(), n = 0;
  const active = x => { const L = state.log[x]; return L && (L.ok + L.ng) > 0; };
  if (!active(d)) d--;
  while (active(d)) { n++; d--; }
  return n;
}
function cardLevel(id) {
  const c = state.cards[id]; if (!c) return { label: '새 단어', cls: 'new' };
  const s = Math.min(c.m.stage, c.r.stage);
  if (s >= 6) return { label: '완벽', cls: 'mastered' };
  if (s >= 4) return { label: '아는 단어', cls: 'known' };
  return { label: '학습 중', cls: 'learning' };
}

/* ============================================================
   학습 세션
   ============================================================ */
let S = null; // 현재 세션

// 숙련도가 오를수록 어려운 문제가 섞여 나옴
//  뜻:   객관식 → (2단계~) 한국어 보고 빈칸 고르기 → (4단계~) 가나로 직접 입력
//  읽기: 후리가나 고르기 → (3단계~) 히라가나 직접 입력 · 소리 내어 읽기
function pick(weights) {
  const total = weights.reduce((a, [, w]) => a + w, 0);
  let r = Math.random() * total;
  for (const [t, w] of weights) { if ((r -= w) < 0) return t; }
  return weights[0][0];
}
function stepTypeFor(track, isNew, id) {
  if (isNew) return track === 'm' ? 'meaning' : 'kana';
  const st = (state.cards[id] && state.cards[id][track].stage) || 0;
  const typing = state.settings.typing;
  if (track === 'm') {
    const w = [['meaning', 4], ['listen', 2]];
    if (st >= 2) w.push(['cloze', 4]);
    if (typing && st >= 4) w.push(['type', 3]);   // 한국어 문장만 보고 단어를 직접 입력
    return pick(w);
  }
  const w = [['kana', 4]];
  if (canSpeak()) w.push(['speak', 2]);
  if (typing && st >= 3) w.push(['type', 4]);
  return pick(w);
}

function buildSession(extraNew = 0) {
  const items = [];
  for (const id of shuffle(state.order)) {
    const tr = dueTracks(id);
    if (tr.length) items.push({ id, steps: tr.map(t => ({ track: t, type: stepTypeFor(t, false, id) })), isNew: false });
  }
  const nNew = extraNew || counts().newToday;
  const news = newPool().slice(0, nNew);
  // 새 단어는 복습 사이사이에 섞기
  news.forEach((id, i) => {
    const steps = CARD[id].kana ? [{ track: 'm', type: 'meaning' }] : [{ track: 'm', type: 'meaning' }, { track: 'r', type: 'kana' }];
    const it = { id, steps, isNew: true };
    const pos = Math.min(items.length, Math.floor((i + 1) * (items.length / (news.length + 1))) + i);
    items.splice(pos, 0, it);
  });
  return items;
}

function startSession(extraNew = 0) {
  const queue = buildSession(extraNew);
  if (!queue.length) { renderHome(); return; }
  S = { queue, idx: 0, done: [], total: queue.length };
  nextItem();
}

function nextItem() {
  if (S.idx >= S.queue.length) return renderDone();
  const it = S.queue[S.idx];
  it.stepIdx = 0; it.results = {}; it.ms = {};
  renderStep();
}

function finishItem() {
  const it = S.queue[S.idx];
  const card = CARD[it.id];
  const sched = {};
  if (!it.retry) {
    const wasNew = it.isNew;
    for (const st of it.steps) sched[st.track] = grade(it.id, st.track, it.results[st.track], it.ms[st.track], wasNew);
    if (wasNew) { const L = state.log[today()]; L.n++; }
    else { const L = state.log[today()]; L.r++; }
    save();
    S.done.push({ id: it.id, results: { ...it.results }, sched, isNew: it.isNew });
  }
  // 틀린 건 세션 안에서 다시
  const wrong = it.steps.filter(st => !it.results[st.track]);
  if (wrong.length && (it.retry || 0) < 2) {
    const re = { id: it.id, retry: (it.retry || 0) + 1, steps: wrong.map(st => ({ track: st.track, type: st.track === 'm' ? 'meaning' : 'kana' })) };
    S.queue.splice(Math.min(S.idx + 4, S.queue.length), 0, re);
    S.total++;
  }
  renderFeedback(card, it, sched);
}

/* ============================================================
   화면: 공통
   ============================================================ */
function nav(active) {
  const b = (k, icon, label) => `<button class="nav-b ${active === k ? 'on' : ''}" data-go="${k}"><span>${icon}</span>${label}</button>`;
  return `<nav class="nav">${b('home', '🐱', '오늘')}${b('words', '📒', '단어장')}${b('settings', '🧶', '설정')}</nav>`;
}
function bindNav() {
  app.querySelectorAll('[data-go]').forEach(el => el.onclick = () => ({ home: renderHome, words: renderWords, settings: renderSettings }[el.dataset.go])());
}
function fmtDate(dayNum) {
  const d = new Date(dayNum * DAY);
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
}

/* ============================================================
   화면: 홈
   ============================================================ */
function renderHome() {
  S = null;
  const c = counts();
  const st = streak();
  const daysSinceBackup = state.lastBackup ? Math.floor((Date.now() - state.lastBackup) / DAY) : null;
  const needBackup = c.studied >= 10 && (daysSinceBackup === null || daysSinceBackup >= 7);
  const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent);
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  const todayWork = c.due + c.newToday;
  const d = new Date();
  const sc = catScene({ done: !todayWork && c.studied > 0 });
  const lvTarget = state.settings.level === 'auto' ? '쉬운 급수부터' : state.settings.level;

  app.innerHTML = `
  <main class="page home">
    <header class="top">
      <span class="pill">📅 ${d.getMonth() + 1}월 ${d.getDate()}일 (${'일월화수목금토'[d.getDay()]})</span>
      <span class="pill fire">${st ? `🔥 ${st}일째` : '🌱 첫날'}</span>
    </header>

    <section class="stage s-${sc.season} t-${sc.time} ${sc.event ? 'e-' + sc.event : ''}">
      ${particlesHTML(sc.particles)}
      <div class="bubble"><p class="jp">${sentenceHTML(sc.jp)}</p><p class="ko">${esc(sc.ko)}</p></div>
      <div class="cat-wrap" id="cat">${catSVG(sc)}</div>
      <div class="ground"></div>
    </section>

    <h1 class="logo">今日の<span>日本語</span></h1>

    <section class="today card cute">
      ${todayWork ? `
        <div class="today-row">
          <div class="chip-big review"><b>${c.due}</b><span>복습</span></div>
          <div class="chip-big fresh"><b>${c.newToday}</b><span>새 단어</span></div>
        </div>
        <button class="btn primary big paw" id="start">공부 시작하기 🐾</button>
        <p class="hint">약 ${Math.max(3, Math.round(todayWork * 0.5))}분 · 새 단어: ${lvTarget}</p>
      ` : `
        <div class="done-today">💮 오늘 공부 끝!</div>
        <p class="hint">복습할 단어가 없어요. 내일 또 만나자냥.</p>
        ${c.newAvail ? `<button class="btn ghost" id="more">새 단어 5개 더 하기</button>` : ''}
      `}
    </section>

    <section class="card cute levels">
      <h2>급수별 진도</h2>
      ${levelStats().map(x => `
        <div class="lv-row">
          <span class="lv-badge lv-${x.lv}">${x.lv}</span>
          <div class="lv-bar"><i style="width:${Math.round(x.known / x.total * 100)}%"></i><s style="width:${Math.round(x.seen / x.total * 100)}%"></s></div>
          <span class="lv-num">${x.known}<small>/${x.total}</small></span>
        </div>`).join('')}
      <p class="hint">진한 색: 아는 단어 · 연한 색: 만나 본 단어</p>
    </section>

    ${needBackup ? `<button class="note warn" data-go="settings">💾 ${daysSinceBackup === null ? '아직 백업한 적이 없어요' : `마지막 백업 ${daysSinceBackup}일 전`} · 탭해서 백업하기</button>` : ''}
    ${isIOS && !standalone ? `<div class="note">📲 Safari 공유 버튼 → <b>홈 화면에 추가</b>로 설치하면 앱처럼 쓰고 기록도 더 안전하게 보관돼요.</div>` : ''}
  </main>
  ${nav('home')}`;
  bindNav();
  const s = $('#start'); if (s) s.onclick = () => startSession();
  const m = $('#more'); if (m) m.onclick = () => startSession(5);
  const cat = $('#cat');
  cat.onclick = () => {
    const [jp, ko] = CAT_TAPS[Math.floor(Math.random() * CAT_TAPS.length)];
    $('.bubble').innerHTML = `<p class="jp">${sentenceHTML(jp)}</p><p class="ko">${esc(ko)}</p>`;
    cat.classList.remove('hop'); void cat.offsetWidth; cat.classList.add('hop');
    if (navigator.vibrate) navigator.vibrate(10);
  };
}

/* ============================================================
   화면: 문제
   ============================================================ */
function topBar() {
  const doneN = S.idx;
  return `<div class="topbar">
    <button class="x" id="quit" aria-label="그만하기">✕</button>
    <div class="bar thin"><i style="width:${Math.round(doneN / S.total * 100)}%"></i></div>
    <span class="cnt">${doneN}/${S.total}</span>
  </div>`;
}

function renderStep() {
  const it = S.queue[S.idx];
  const step = it.steps[it.stepIdx];
  const card = CARD[it.id];
  const furi = state.settings.furi;
  let body = '';
  const badge = `<span class="lv-badge sm lv-${card.lv}">${card.lv}</span>` + (it.isNew ? '<span class="tag new">새 단어</span>' : it.retry ? '<span class="tag retry">다시 한 번</span>' : '<span class="tag">복습</span>');

  if (step.type === 'meaning') {
    const opts = shuffle([card, ...pickOthers(card, 3, 'm')]);
    body = `
      <p class="q">${badge} 밑줄 친 단어의 뜻은?</p>
      <div class="word">${esc(card.w)}</div>
      <p class="sent">${sentenceHTML(card.s, { hideTarget: true, furi })}</p>
      <div class="opts grid">${opts.map(o => `<button class="opt" data-ok="${o.id === card.id}"><span class="emo">${o.e}</span>${esc(o.m)}</button>`).join('')}</div>`;
  } else if (step.type === 'kana') {
    const opts = shuffle([card.r, ...readingDistractors(card)]);
    body = `
      <p class="q">${badge} 어떻게 읽을까요?</p>
      <div class="word">${esc(card.w)}</div>
      <p class="sent">${sentenceHTML(card.s, { hideTarget: true, furi })}</p>
      <div class="opts">${opts.map(o => `<button class="opt kana" data-ok="${o === card.r}">${esc(o)}</button>`).join('')}</div>`;
  } else if (step.type === 'listen') {
    const opts = shuffle([card, ...pickOthers(card, 3, 't')]);
    body = `
      <p class="q">${badge} 듣고 알맞은 뜻을 고르세요</p>
      <button class="listen" id="play">🔊<span>다시 듣기</span></button>
      <div class="opts">${opts.map(o => `<button class="opt tr" data-ok="${o.id === card.id}">${esc(o.t)}</button>`).join('')}</div>`;
  } else if (step.type === 'cloze') {
    const opts = shuffle([card, ...clozeOthers(card)]);
    body = `
      <p class="q">${badge} 빈칸에 들어갈 단어는?</p>
      <p class="ko-sent">${esc(card.t)}</p>
      <p class="sent">${blankHTML(card.s, furi)}</p>
      <div class="opts grid">${opts.map(o => `<button class="opt kanji" data-ok="${o.id === card.id}">${esc(targetSurface(o.s) || o.w)}</button>`).join('')}</div>`;
  } else if (step.type === 'type') {
    const ans = targetKana(card.s);
    const showKanji = step.track === 'r' && !card.kana;   // 읽기: 한자를 보여 주고 읽기 입력 / 뜻: 빈칸만 보고 단어 떠올리기
    body = `
      <p class="q">${badge} ${showKanji ? '빈칸 한자의 읽는 법을 히라가나로' : '빈칸에 들어갈 말을 히라가나로'}</p>
      <p class="ko-sent">${esc(card.t)}</p>
      <p class="sent">${blankHTML(card.s, furi, showKanji ? esc(targetSurface(card.s)) : '')}</p>
      <p class="hint center">💡 ${esc(card.m)}</p>
      <form class="typebox" id="tform" autocomplete="off">
        <input id="tin" lang="ja" inputmode="text" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="ひらがな (로마자 입력도 OK)">
        <p class="preview" id="tprev">&nbsp;</p>
        <button class="btn primary" type="submit">확인</button>
        <button class="btn ghost small" type="button" id="tskip">모르겠어요</button>
      </form>`;
    step.answer = ans;
  } else if (step.type === 'speak') {
    body = `
      <p class="q">${badge} 소리 내어 읽어 보세요</p>
      <p class="sent big">${sentenceHTML(card.s, { hideTarget: true, furi })}</p>
      <button class="mic" id="mic">🎤</button>
      <p class="hint center" id="heard">버튼을 누르고 문장을 읽어 주세요</p>
      <div class="row center"><button class="btn ghost small" id="nomic">지금은 말하기 어려워요</button></div>`;
  }

  app.innerHTML = `<main class="page study">${topBar()}<section class="qbox">${body}</section></main>`;
  $('#quit').onclick = () => { if (confirm('학습을 그만할까요? 지금까지 푼 건 저장돼요.')) renderHome(); };
  const t0 = performance.now();

  const answer = (ok, delay) => {
    // 직접 입력·말하기는 원래 오래 걸리니 '느림' 판정에서 제외
    const ms = ['type', 'speak'].includes(step.type) ? 0 : performance.now() - t0;
    it.results[step.track] = ok; it.ms[step.track] = ms;
    const last = it.stepIdx >= it.steps.length - 1;
    setTimeout(() => {
      if (last) finishItem();
      else { it.stepIdx++; renderStep(); }
    }, delay || (ok ? 550 : 1300));
  };

  app.querySelectorAll('.opt').forEach(btn => btn.onclick = () => {
    if (app.querySelector('.opts.locked')) return;
    app.querySelector('.opts').classList.add('locked');
    const ok = btn.dataset.ok === 'true';
    btn.classList.add(ok ? 'right' : 'wrong');
    if (!ok) app.querySelector('.opt[data-ok="true"]').classList.add('right');
    if (navigator.vibrate) navigator.vibrate(ok ? 15 : [30, 40, 30]);
    answer(ok);
  });

  if (step.type === 'listen') {
    $('#play').onclick = () => speakSentence(card);
    setTimeout(() => speakSentence(card), 250);
  }
  if (step.type === 'speak') setupSpeak(card, it, step, answer);
  if (step.type === 'type') setupType(card, step, answer);
}

// 품사 추정: 동사(v) / い형용사(a) / 그 외(n)
function pos(c) {
  if (c.kana || !/[\u3040-\u309f]$/.test(c.w)) return 'n';
  if (/い$/.test(c.w) && !/[きしちにひみりぎじびぴ]い$/.test(c.r.slice(-2))) return 'a';
  return /[うくすつぬぶむぐる]$/.test(c.w) ? 'v' : 'n';
}
// 빈칸 뒤에 이어지는 말(ます/て/た…)이 자연스럽게 붙는 단어끼리
const tail = c => { const t = parse(c.s); const i = t.findIndex(x => x.tg); const after = t.slice(i).find(x => !x.tg); return after ? after.b[0] : ''; };
const sameEnding = (a, b) => tail(a) === tail(b);
function clozeOthers(card) {
  // 같은 분류·급수의 단어를 우선 (문장에 들어갈 법한 것)
  const ok = c => c.id !== card.id && targetSurface(c.s) !== targetSurface(card.s) && c.m !== card.m;
  const P = pos(card);
  const pools = [
    CARDS.filter(c => ok(c) && pos(c) === P && c.lv === card.lv && (P === 'v' ? sameEnding(c, card) : c.cat === card.cat && !c.kana)),
    CARDS.filter(c => ok(c) && pos(c) === P && c.lv === card.lv),
    CARDS.filter(c => ok(c) && pos(c) === P),
  ];
  const out = [];
  for (const p of pools) for (const c of shuffle(p)) if (out.length < 3 && !out.includes(c)) out.push(c);
  return out;
}

function setupType(card, step, answer) {
  const tin = $('#tin'), prev = $('#tprev');
  const accept = new Set([normKana(step.answer), normKana(card.r)]);
  setTimeout(() => tin.focus(), 100);
  tin.oninput = () => {
    const k = normKana(tin.value);
    prev.textContent = /[a-z]/i.test(tin.value) ? k : '\u00a0';
  };
  let done = false;
  const finish = ok => {
    if (done) return; done = true;
    tin.disabled = true;
    tin.classList.add(ok ? 'right' : 'wrong');
    prev.innerHTML = ok ? '<b class="ok">정답!</b>' : `정답: <b class="ok">${esc(step.answer)}</b>`;
    if (navigator.vibrate) navigator.vibrate(ok ? 15 : [30, 40, 30]);
    answer(ok, ok ? 600 : 2000);
  };
  $('#tform').onsubmit = e => { e.preventDefault(); if (tin.value.trim()) finish(accept.has(normKana(tin.value))); };
  $('#tskip').onclick = () => finish(false);
}

function setupSpeak(card, it, step, answer) {
  let tries = 0, rec = null, busy = false;
  const heard = $('#heard'), mic = $('#mic');
  const target = surface(card.s), targetKana = kanaOf(card.s);
  const fallback = () => { step.type = 'kana'; renderStep(); };
  $('#nomic').onclick = () => { if (rec) try { rec.abort(); } catch (e) {} fallback(); };
  mic.onclick = () => {
    if (busy) { try { rec.stop(); } catch (e) {} return; }
    speechSynthesis.cancel();
    rec = new SR(); rec.lang = 'ja-JP'; rec.interimResults = true; rec.maxAlternatives = 5;
    let best = 0, bestText = '';
    busy = true; mic.classList.add('rec'); heard.textContent = '듣고 있어요…';
    rec.onresult = e => {
      for (let i = 0; i < e.results.length; i++) for (let k = 0; k < e.results[i].length; k++) {
        const txt = e.results[i][k].transcript;
        let sc = Math.max(sim(txt, target), sim(txt, targetKana));
        const hasWord = clean(txt).includes(clean(card.w.replace(/[぀-ゟ]+$/, ''))) || clean(txt).includes(card.r.slice(0, -1));
        if (hasWord) sc = Math.min(1, sc + 0.1);
        if (sc > best) { best = sc; bestText = txt; }
      }
      heard.textContent = `「${bestText}」`;
    };
    rec.onerror = e => {
      busy = false; mic.classList.remove('rec');
      heard.textContent = e.error === 'not-allowed' || e.error === 'service-not-allowed'
        ? '마이크 권한이 없어요. 읽기 문제로 바꿀게요.' : '잘 안 들렸어요. 다시 눌러 주세요.';
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') setTimeout(fallback, 1200);
    };
    rec.onend = () => {
      if (!busy) return;
      busy = false; mic.classList.remove('rec');
      if (!bestText) { heard.textContent = '잘 안 들렸어요. 다시 눌러 주세요.'; return; }
      tries++;
      const pct = Math.round(best * 100);
      if (best >= 0.72) {
        heard.innerHTML = `「${esc(bestText)}」<br><b class="ok">정확도 ${pct}% · 잘 읽었어요!</b>`;
        mic.disabled = true; answer(true);
      } else if (tries < 3) {
        heard.innerHTML = `「${esc(bestText)}」<br><b class="ng">정확도 ${pct}% · 다시 한 번! (${tries}/3)</b>`;
      } else {
        heard.innerHTML = `「${esc(bestText)}」<br><b class="ng">읽는 법을 골라서 확인해 볼게요</b>`;
        setTimeout(fallback, 1300);
      }
    };
    try { rec.start(); } catch (e) { busy = false; fallback(); }
  };
}

/* ============================================================
   화면: 정답 확인 (단어 카드)
   ============================================================ */
function renderFeedback(card, it, sched) {
  const allOk = it.steps.every(st => it.results[st.track]);
  const label = { m: '뜻', r: '읽기' };
  let msg;
  if (it.retry) msg = allOk ? '이번엔 맞혔어요!' : '조금 뒤에 한 번 더 나와요';
  else if (it.isNew && allOk) msg = Math.min(...Object.values(sched)) >= 60 ? '이미 아는 단어네요 👏' : '맞혔어요! 조금 뒤에 확인할게요';
  else if (allOk) msg = '정답!';
  else msg = '괜찮아요, 문장으로 다시 익혀요';

  const chips = Object.keys(sched).map(k => `<span class="chip ${it.results[k] ? 'ok' : 'ng'}">${label[k]} ${it.results[k] ? '○' : '×'} · ${intervalLabel(sched[k])}</span>`).join('');
  app.innerHTML = `
  <main class="page study">${topBar()}
    <section class="fb">
      <div class="res ${allOk ? 'ok' : 'ng'}">${allOk ? '○' : '×'} ${msg}</div>
      <div class="pic">${card.e}</div>
      <div class="fb-word">${card.kana ? esc(card.w) : `<ruby>${esc(card.w)}<rt>${esc(card.r)}</rt></ruby>`}
        <button class="sp" id="sw" aria-label="단어 듣기">🔊</button></div>
      <div class="fb-mean">${esc(card.m)} <span class="lv-badge sm lv-${card.lv}">${card.lv}</span></div>
      <div class="fb-sent">
        <p class="sent">${sentenceHTML(card.s, { furi: true })}</p>
        <p class="tr">${esc(card.t)}</p>
        <button class="btn ghost small" id="ss">🔊 문장 듣기</button>
      </div>
      ${chips ? `<div class="chips">${chips}</div>` : ''}
    </section>
    <div class="bottom"><button class="btn primary big" id="next">다음</button></div>
  </main>`;
  $('#quit').onclick = () => renderHome();
  $('#sw').onclick = () => speakWord(card);
  $('#ss').onclick = () => speakSentence(card);
  $('#next').onclick = () => { speechSynthesis.cancel(); S.idx++; nextItem(); };
  if (state.settings.autoplay) setTimeout(() => speakSentence(card), 200);
}

/* ============================================================
   화면: 세션 완료
   ============================================================ */
function renderDone() {
  const ok = S.done.filter(d => Object.values(d.results).every(Boolean)).length;
  const rows = S.done.map(d => {
    const c = CARD[d.id];
    const next = Math.min(...Object.values(d.sched));
    const allOk = Object.values(d.results).every(Boolean);
    return `<li><span class="emo">${c.e}</span><span class="w"><ruby>${esc(c.w)}<rt>${esc(c.r)}</rt></ruby></span><span class="m">${esc(c.m)}</span><span class="nx ${allOk ? 'ok' : 'ng'}">${intervalLabel(next)}</span></li>`;
  }).join('');
  const c = counts();
  app.innerHTML = `
  <main class="page">
    <section class="stage small s-${catScene().season}">
      <div class="bubble"><p class="jp">おつかれさま！</p><p class="ko">수고했어요 · 🔥 ${streak()}일 연속</p></div>
      <div class="cat-wrap hop">${catSVG({ ...catScene({ done: true }), pose: 'sit', eyes: 'happy', extra: 'hanamaru', prop: 'yarn' })}</div>
      <div class="ground"></div>
    </section>
    <section class="stats">
      <div><b>${S.done.length}</b><span>학습한 단어</span></div>
      <div><b>${ok}</b><span>한 번에 정답</span></div>
      <div><b>${S.done.length - ok}</b><span>다시 볼 단어</span></div>
    </section>
    <h2 class="sub">다음 복습 일정</h2>
    <ul class="list">${rows}</ul>
    <div class="row col">
      <button class="btn primary big" id="home">홈으로</button>
      ${c.newAvail ? `<button class="btn ghost" id="more">새 단어 5개 더 하기</button>` : ''}
    </div>
  </main>`;
  $('#home').onclick = renderHome;
  const m = $('#more'); if (m) m.onclick = () => startSession(5);
}

/* ============================================================
   화면: 단어장
   ============================================================ */
let wordFilter = 'all', wordLevel = 'all', wordQuery = '', wordLimit = 150, hideReading = false;
function renderWords() {
  const filters = [['all', '전체'], ['learning', '학습 중'], ['known', '아는 단어'], ['new', '새 단어']];
  const q = wordQuery.trim();
  const list = state.order.map(id => CARD[id]).filter(c => {
    if (wordLevel !== 'all' && c.lv !== wordLevel) return false;
    if (q && !(c.w.includes(q) || c.r.includes(q) || c.m.includes(q))) return false;
    const lv = cardLevel(c.id).cls;
    if (wordFilter === 'all') return true;
    if (wordFilter === 'known') return lv === 'known' || lv === 'mastered';
    return lv === wordFilter;
  });
  const nextOf = c => { const st = cs(c.id); return st ? (c.kana ? st.m.due : Math.min(st.m.due, st.r.due)) : 1e9 + LV_RANK[c.lv]; };
  list.sort((a, b) => nextOf(a) - nextOf(b));
  const dots = t => `<i class="dots">${[1, 2, 3, 4, 5, 6, 7].map(n => `<b class="${t.stage >= n ? 'on' : ''}"></b>`).join('')}</i>`;
  const levels = ['all', ...levelStats().map(x => x.lv)];
  app.innerHTML = `
  <main class="page">
    <header class="hd small"><h1>📒 단어장 <small>${list.length.toLocaleString()}개</small></h1></header>
    <input class="search" id="q" type="search" placeholder="단어·읽기·뜻 검색" value="${esc(wordQuery)}">
    <div class="tabs">${levels.map(l => `<button class="${wordLevel === l ? 'on' : ''}" data-l="${l}">${l === 'all' ? '모든 급수' : l}</button>`).join('')}</div>
    <div class="tabs">${filters.map(([k, l]) => `<button class="${wordFilter === k ? 'on' : ''}" data-f="${k}">${l}</button>`).join('')}</div>
    <label class="toggle"><input type="checkbox" id="hideR" ${hideReading ? 'checked' : ''}> 읽는 법 가리기</label>
    <ul class="list words">${list.slice(0, wordLimit).map(c => {
      const st = cs(c.id), lv = cardLevel(c.id);
      const next = st ? nextOf(c) : null;
      return `<li data-id="${esc(c.id)}">
        <span class="emo">${c.e}</span>
        <span class="w">${hideReading || c.kana ? esc(c.w) : `<ruby>${esc(c.w)}<rt>${esc(c.r)}</rt></ruby>`}</span>
        <span class="m">${esc(c.m)}${st ? `<small>뜻 ${dots(st.m)}${c.kana ? '' : ` 읽기 ${dots(st.r)}`}</small>` : ''}</span>
        <span class="lv-badge sm lv-${c.lv}">${c.lv}</span>
        <span class="nx ${lv.cls}">${st ? (next <= today() ? '오늘' : fmtDate(next)) : lv.label}</span>
      </li>`;
    }).join('') || '<li class="empty">아직 없어요</li>'}</ul>
    ${list.length > wordLimit ? `<button class="btn ghost" id="moreW">더 보기 (${(list.length - wordLimit).toLocaleString()}개 남음)</button>` : ''}
  </main>
  ${nav('words')}
  <div class="sheet" id="sheet" hidden></div>`;
  bindNav();
  app.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { wordFilter = b.dataset.f; wordLimit = 150; renderWords(); });
  app.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { wordLevel = b.dataset.l; wordLimit = 150; renderWords(); });
  $('#hideR').onchange = e => { hideReading = e.target.checked; renderWords(); };
  const qi = $('#q');
  qi.onchange = () => { wordQuery = qi.value; wordLimit = 150; renderWords(); };
  qi.onsearch = qi.onchange;
  const mw = $('#moreW'); if (mw) mw.onclick = () => { wordLimit += 300; const y = scrollY; renderWords(); scrollTo(0, y); };
  app.querySelectorAll('.words li[data-id]').forEach(li => li.onclick = () => openSheet(CARD[li.dataset.id]));
}
function openSheet(card) {
  const sh = $('#sheet');
  const st = cs(card.id);
  sh.innerHTML = `<div class="sheet-in">
    <div class="pic">${card.e}</div>
    <div class="fb-word">${card.kana ? esc(card.w) : `<ruby>${esc(card.w)}<rt>${esc(card.r)}</rt></ruby>`} <button class="sp" id="sw">🔊</button></div>
    <div class="fb-mean">${esc(card.m)} <span class="lv-badge sm lv-${card.lv}">${card.lv}</span></div>
    <div class="fb-sent"><p class="sent">${sentenceHTML(card.s)}</p><p class="tr">${esc(card.t)}</p>
      <button class="btn ghost small" id="ss">🔊 문장 듣기</button></div>
    ${st ? `<p class="hint center">뜻: 정답 ${st.m.ok} · 오답 ${st.m.ng} · 다음 ${fmtDate(st.m.due)}<br>읽기: 정답 ${st.r.ok} · 오답 ${st.r.ng} · 다음 ${fmtDate(st.r.due)}</p>` : ''}
    <button class="btn primary" id="close">닫기</button></div>`;
  sh.hidden = false;
  $('#sw').onclick = () => speakWord(card);
  $('#ss').onclick = () => speakSentence(card);
  $('#close').onclick = () => { sh.hidden = true; };
  sh.onclick = e => { if (e.target === sh) sh.hidden = true; };
}

/* ============================================================
   화면: 설정 / 백업
   ============================================================ */
function backupJSON() { return JSON.stringify({ app: 'nihongo-srs', exported: new Date().toISOString(), state }); }
function ymd() { const d = new Date(); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`; }

async function exportBackup() {
  const name = `nihongo-backup-${ymd()}.json`;
  const blob = new Blob([backupJSON()], { type: 'application/json' });
  const file = new File([blob], name, { type: 'application/json' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: '일본어 학습 백업' });
    } else {
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }
    state.lastBackup = Date.now(); save(); renderSettings('백업 파일을 저장했어요.');
  } catch (e) { if (e.name !== 'AbortError') alert('백업 실패: ' + e.message); }
}
async function copyBackup() {
  try { await navigator.clipboard.writeText(backupJSON()); state.lastBackup = Date.now(); save(); renderSettings('백업 코드를 복사했어요. 메모 앱 등에 붙여 넣어 두세요.'); }
  catch (e) { alert('복사 실패: ' + e.message); }
}
function restoreFrom(text) {
  let data;
  try { data = JSON.parse(text); } catch (e) { alert('백업 형식이 올바르지 않아요.'); return; }
  const s = data && data.state ? data.state : data;
  if (!s || !s.cards) { alert('백업 형식이 올바르지 않아요.'); return; }
  const n = Object.keys(s.cards).length;
  if (!confirm(`백업(단어 ${n}개 기록)으로 현재 기록을 바꿀까요?`)) return;
  state = normalize(s); save(); renderSettings('복원했어요!');
}

function renderSettings(flash) {
  const s = state.settings;
  const opt = (v, cur, label) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${label}</option>`;
  const used = new Blob([localStorage.getItem(KEY) || '']).size;
  app.innerHTML = `
  <main class="page">
    <header class="hd small"><h1>설정</h1></header>
    ${flash ? `<div class="note ok">${esc(flash)}</div>` : ''}
    <section class="card form">
      <label>새 단어 급수 <select id="level">${opt('auto', s.level, '쉬운 급수부터')}${LEVELS.filter(l => CARDS.some(c => c.lv === l)).map(l => opt(l, s.level, l + '만')).join('')}</select></label>
      <label>하루 새 단어 <select id="dailyNew">${[5, 10, 15, 20, 30].map(n => opt(n, s.dailyNew, n + '개')).join('')}</select></label>
      <label>음성 속도 <select id="rate">${[[0.7, '느리게'], [0.9, '보통'], [1.05, '빠르게']].map(([v, l]) => opt(v, s.rate, l)).join('')}</select></label>
      <label>히라가나 직접 입력 문제 (익숙한 단어) <input type="checkbox" id="typing" ${s.typing ? 'checked' : ''}></label>
      <label>소리 내어 읽기 문제 <input type="checkbox" id="speak" ${s.speak ? 'checked' : ''} ${SR ? '' : 'disabled'}></label>
      ${SR ? '' : '<p class="hint">이 브라우저는 음성 인식을 지원하지 않아요.</p>'}
      <label>문제 속 다른 한자에 후리가나 <input type="checkbox" id="furi" ${s.furi ? 'checked' : ''}></label>
      <label>정답 화면에서 문장 자동 재생 <input type="checkbox" id="autoplay" ${s.autoplay ? 'checked' : ''}></label>
      <button class="btn ghost small" id="testv">🔊 음성 테스트</button>
    </section>

    <h2 class="sub">기록 보관</h2>
    <section class="card form">
      <p class="hint">학습 기록은 이 기기에 자동 저장돼요 (${(used / 1024).toFixed(1)}KB${persisted === true ? ' · 영구 저장 허용됨 ✅' : persisted === false ? ' · 브라우저가 공간이 부족하면 지울 수 있음' : ''}).
      휴대폰을 바꾸거나 브라우저 데이터를 지울 때를 대비해 가끔 백업해 두세요.
      ${state.lastBackup ? `<br>마지막 백업: ${new Date(state.lastBackup).toLocaleDateString('ko-KR')}` : ''}</p>
      <button class="btn primary" id="exp">💾 백업 파일 저장 (iCloud/파일 앱)</button>
      <button class="btn ghost" id="copy">📋 백업 코드 복사</button>
      <label class="btn ghost file">📂 백업 파일로 복원<input type="file" id="imp" accept=".json,application/json" hidden></label>
      <button class="btn ghost" id="paste">📝 백업 코드 붙여 넣어 복원</button>
    </section>

    <section class="card form">
      <button class="btn danger small" id="reset">모든 기록 초기화</button>
    </section>
    <p class="hint center">단어 ${CARDS.length.toLocaleString()}개 (${levelStats().map(x => x.lv + ' ' + x.total).join(' · ')}) · v4</p>
  </main>
  ${nav('settings')}`;
  bindNav();
  const set = (k, v) => { state.settings[k] = v; save(); };
  $('#dailyNew').onchange = e => set('dailyNew', +e.target.value);
  $('#level').onchange = e => set('level', e.target.value);
  $('#rate').onchange = e => set('rate', +e.target.value);
  $('#speak').onchange = e => set('speak', e.target.checked);
  $('#typing').onchange = e => set('typing', e.target.checked);
  $('#furi').onchange = e => set('furi', e.target.checked);
  $('#autoplay').onchange = e => set('autoplay', e.target.checked);
  $('#testv').onclick = () => speak('今日もいい天気ですね。');
  $('#exp').onclick = exportBackup;
  $('#copy').onclick = copyBackup;
  $('#imp').onchange = e => { const f = e.target.files[0]; if (f) f.text().then(restoreFrom); };
  $('#paste').onclick = () => { const t = prompt('백업 코드를 붙여 넣으세요'); if (t) restoreFrom(t); };
  $('#reset').onclick = () => {
    if (confirm('정말 모든 학습 기록을 지울까요? 되돌릴 수 없어요.') && confirm('한 번 더 확인할게요. 초기화할까요?')) {
      state = fresh(); save(); renderSettings('초기화했어요.');
    }
  };
}

/* ============================================================
   시작
   ============================================================ */
window.addEventListener('pagehide', save);
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
renderHome();
