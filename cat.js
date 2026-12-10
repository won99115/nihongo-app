'use strict';
/* ============================================================
   응원 고양이 🐱  — 계절·기념일·시간대에 따라 모습이 바뀜
   테스트: 주소 뒤에 ?scene=christmas (newyear, night, morning, spring, summer, autumn, winter, halloween, done ...)
   ============================================================ */

function catScene(opts = {}) {
  const now = new Date();
  const m = now.getMonth() + 1, d = now.getDate(), h = now.getHours();
  const forced = new URLSearchParams(location.search).get('scene');
  const md = m * 100 + d;

  let season = m === 12 || m <= 2 ? 'winter' : m <= 5 ? 'spring' : m <= 8 ? 'summer' : 'autumn';
  let event = null;
  if (md >= 1231 || md <= 103) event = 'newyear';
  else if (md >= 1220 && md <= 1225) event = 'christmas';
  else if (md >= 1025 && md <= 1031) event = 'halloween';
  else if (md >= 212 && md <= 214) event = 'valentine';
  else if (md >= 503 && md <= 505) event = 'kodomo';
  else if (md >= 705 && md <= 707) event = 'tanabata';
  let time = h >= 5 && h < 11 ? 'morning' : h < 18 ? 'day' : h < 22 ? 'evening' : 'night';

  if (forced) {
    if (['winter', 'spring', 'summer', 'autumn'].includes(forced)) { season = forced; event = null; }
    else if (['morning', 'day', 'evening', 'night'].includes(forced)) { time = forced; event = null; }
    else if (forced === 'done') opts.done = true;
    else event = forced;
  }

  // 기본 상태
  const sc = { season, event, time, pose: 'sit', eyes: 'open', hat: null, prop: season === 'winter' ? 'snowball' : 'yarn',
    particles: { winter: 'snow', spring: 'petal', summer: 'sun', autumn: 'leaf' }[season], extra: null, jp: '', ko: '' };

  const greet = {
    morning: ['おはよう！', '좋은 아침! 오늘도 한 문장씩 읽어 보자'],
    day: ['[今日|きょう]も[頑張|がんば]ろう！', '오늘도 힘내자냥!'],
    evening: ['こんばんは〜', '좋은 저녁! 자기 전에 조금만 할까?'],
    night: ['もう[寝|ね]る[時間|じかん]だよ…', '이제 잘 시간이야… 쿨쿨'],
  }[time];
  [sc.jp, sc.ko] = greet;
  if (time === 'night') { sc.pose = 'sleep'; sc.eyes = 'closed'; sc.prop = null; sc.extra = 'moon'; }
  if (time === 'morning') sc.extra = 'sun';

  if (opts.done && time !== 'night') {
    sc.eyes = 'happy'; sc.extra = 'hanamaru';
    sc.jp = 'よくできました！'; sc.ko = '오늘 공부 끝! 참 잘했어요';
  }

  switch (event) {
    case 'newyear':
      sc.pose = 'bow'; sc.eyes = 'closed'; sc.prop = 'kadomatsu'; sc.hat = null; sc.extra = 'sunrise';
      sc.jp = '[明|あ]けましておめでとう！'; sc.ko = '새해 복 많이 받으세요 (꾸벅)'; break;
    case 'christmas':
      sc.hat = 'santa'; sc.prop = 'present'; sc.particles = 'snow';
      if (time !== 'night') { sc.jp = 'メリークリスマス！'; sc.ko = '메리 크리스마스! 선물은 새 단어야'; }
      break;
    case 'halloween':
      sc.hat = 'witch'; sc.prop = 'pumpkin';
      if (time !== 'night') { sc.jp = 'トリック・オア・トリート！'; sc.ko = '과자 안 주면 단어 퀴즈 낼 거다냥'; }
      break;
    case 'valentine':
      sc.prop = 'choco'; sc.particles = 'heart';
      if (time !== 'night') { sc.jp = 'ハッピーバレンタイン！'; sc.ko = '초콜릿처럼 달콤한 공부 시간'; }
      break;
    case 'kodomo':
      sc.hat = 'kabuto'; sc.prop = 'koinobori';
      if (time !== 'night') { sc.jp = 'こどもの[日|ひ]だよ！'; sc.ko = '어린이날이다냥!'; }
      break;
    case 'tanabata':
      sc.prop = 'sasa'; sc.particles = 'star';
      if (time !== 'night') { sc.jp = '[願|ねが]いが[叶|かな]いますように'; sc.ko = '칠석! 소원은 일본어 마스터'; }
      break;
  }
  return sc;
}

const CAT_COL = { fur: '#ffe2c2', stripe: '#f2b27c', line: '#6b4a3a', pink: '#ff9fb2', inner: '#ffc6d2' };

function catSVG(sc) {
  const C = CAT_COL;
  const eyes = {
    open: `<ellipse cx="84" cy="74" rx="5" ry="6.5" fill="${C.line}"/><ellipse cx="116" cy="74" rx="5" ry="6.5" fill="${C.line}"/>
           <circle cx="86" cy="71.5" r="1.8" fill="#fff"/><circle cx="118" cy="71.5" r="1.8" fill="#fff"/>`,
    happy: `<path d="M77 76 q7 -9 14 0 M109 76 q7 -9 14 0" stroke="${C.line}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`,
    closed: `<path d="M77 73 q7 7 14 0 M109 73 q7 7 14 0" stroke="${C.line}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`,
  }[sc.eyes];

  const hat = {
    santa: `<g transform="rotate(-12 100 40)"><path d="M66 44 Q100 -6 140 30 L136 44 Z" fill="#e5484d" stroke="${C.line}" stroke-width="2.5" stroke-linejoin="round"/>
            <rect x="62" y="38" width="80" height="13" rx="6.5" fill="#fff" stroke="${C.line}" stroke-width="2.5"/>
            <circle cx="142" cy="28" r="8" fill="#fff" stroke="${C.line}" stroke-width="2.5"/></g>`,
    witch: `<g transform="rotate(-8 100 40)"><ellipse cx="100" cy="42" rx="48" ry="9" fill="#5b4a8b" stroke="${C.line}" stroke-width="2.5"/>
            <path d="M76 42 L104 -6 L124 42 Z" fill="#6c5aa6" stroke="${C.line}" stroke-width="2.5" stroke-linejoin="round"/>
            <rect x="80" y="32" width="40" height="7" fill="#f5b942"/></g>`,
    kabuto: `<path d="M62 46 Q100 10 138 46 Z" fill="#4f7cc9" stroke="${C.line}" stroke-width="2.5"/>
             <path d="M80 30 Q70 8 60 6 M120 30 Q130 8 140 6" stroke="#f5b942" stroke-width="5" fill="none" stroke-linecap="round"/>`,
  }[sc.hat] || '';

  const nightcap = sc.pose === 'sleep' && !sc.hat
    ? `<g transform="rotate(-18 100 40)"><path d="M68 42 Q96 0 146 20 L132 44 Z" fill="#9db7f0" stroke="${C.line}" stroke-width="2.5" stroke-linejoin="round"/>
       <circle cx="148" cy="20" r="7" fill="#fff6c9" stroke="${C.line}" stroke-width="2.5"/></g>` : '';

  const head = `
    <g class="cat-head">
      <path d="M58 58 L62 18 L92 38 Z" fill="${C.fur}" stroke="${C.line}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M142 58 L138 18 L108 38 Z" fill="${C.fur}" stroke="${C.line}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M66 46 L67 28 L84 39 Z M134 46 L133 28 L116 39 Z" fill="${C.inner}"/>
      <ellipse cx="100" cy="72" rx="46" ry="38" fill="${C.fur}" stroke="${C.line}" stroke-width="3"/>
      <path d="M92 38 l2 10 M100 36 v11 M108 38 l-2 10" stroke="${C.stripe}" stroke-width="3.5" stroke-linecap="round"/>
      ${eyes}
      <ellipse cx="73" cy="88" rx="7" ry="4.5" fill="${C.pink}" opacity=".55"/>
      <ellipse cx="127" cy="88" rx="7" ry="4.5" fill="${C.pink}" opacity=".55"/>
      <path d="M96.5 82 h7 l-3.5 4 z" fill="${C.pink}" stroke="${C.line}" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M100 86 q-4 6 -9 3 M100 86 q4 6 9 3" stroke="${C.line}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <path d="M56 80 h-14 M57 87 l-13 4 M144 80 h14 M143 87 l13 4" stroke="${C.line}" stroke-width="1.8" stroke-linecap="round" opacity=".7"/>
      ${hat}${nightcap}
    </g>`;

  const body = `
    <path class="cat-tail" d="M140 140 q34 -6 30 -36 q-2 -12 -12 -10" stroke="${C.line}" stroke-width="13" fill="none" stroke-linecap="round"/>
    <path class="cat-tail" d="M140 140 q34 -6 30 -36 q-2 -12 -12 -10" stroke="${C.fur}" stroke-width="7.5" fill="none" stroke-linecap="round"/>
    <ellipse cx="100" cy="128" rx="44" ry="30" fill="${C.fur}" stroke="${C.line}" stroke-width="3"/>
    <ellipse cx="100" cy="134" rx="24" ry="17" fill="#fff4e6"/>
    <path d="M66 118 q6 -4 10 2 M124 120 q6 -6 10 -2" stroke="${C.stripe}" stroke-width="3.5" fill="none" stroke-linecap="round"/>
    <ellipse class="paw-l" cx="82" cy="155" rx="11" ry="7.5" fill="${C.fur}" stroke="${C.line}" stroke-width="3"/>
    <ellipse class="paw-r" cx="118" cy="155" rx="11" ry="7.5" fill="${C.fur}" stroke="${C.line}" stroke-width="3"/>`;

  const props = {
    yarn: `<g class="yarn"><circle cx="164" cy="150" r="15" fill="#ff9fb2" stroke="${C.line}" stroke-width="2.5"/>
           <path d="M152 142 q12 4 22 -2 M150 151 q14 6 28 -1 M154 160 q10 3 20 -2" stroke="#e5687f" stroke-width="2" fill="none"/></g>
           <path d="M120 157 q20 10 32 -2" stroke="#e5687f" stroke-width="2" fill="none" stroke-dasharray="3 3"/>`,
    snowball: `<g class="yarn"><circle cx="40" cy="146" r="16" fill="#fff" stroke="#9fb6d6" stroke-width="2.5"/>
               <circle cx="40" cy="120" r="11" fill="#fff" stroke="#9fb6d6" stroke-width="2.5"/>
               <circle cx="36.5" cy="118" r="1.6" fill="${C.line}"/><circle cx="43.5" cy="118" r="1.6" fill="${C.line}"/>
               <path d="M40 121 l5 2 -5 1z" fill="#f29a3a"/>
               <path d="M30 128 h20" stroke="#e5484d" stroke-width="4" stroke-linecap="round"/></g>
               <circle class="ball" cx="164" cy="152" r="9" fill="#fff" stroke="#9fb6d6" stroke-width="2.5"/>`,
    present: `<g class="yarn"><rect x="148" y="134" width="30" height="26" rx="4" fill="#4fae7c" stroke="${C.line}" stroke-width="2.5"/>
              <path d="M163 134 v26 M148 145 h30" stroke="#e5484d" stroke-width="5"/>
              <path d="M163 134 q-10 -12 -14 -2 q6 4 14 2 q10 -12 14 -2 q-6 4 -14 2" fill="#e5484d" stroke="${C.line}" stroke-width="2"/></g>`,
    pumpkin: `<text x="164" y="164" font-size="32" text-anchor="middle">🎃</text>`,
    choco: `<text x="166" y="162" font-size="28" text-anchor="middle">🍫</text>`,
    koinobori: `<text x="34" y="80" font-size="34" text-anchor="middle">🎏</text>`,
    sasa: `<text x="34" y="150" font-size="40" text-anchor="middle">🎋</text>`,
    kadomatsu: `<text x="30" y="160" font-size="38" text-anchor="middle">🎍</text><text x="172" y="160" font-size="38" text-anchor="middle">🎍</text>`,
  }[sc.prop] || '';

  const extra = {
    moon: `<text x="170" y="38" font-size="28" text-anchor="middle">🌙</text><text class="zz" x="150" y="58" font-size="16" fill="${C.line}" font-weight="700">Z</text><text class="zz z2" x="162" y="44" font-size="12" fill="${C.line}" font-weight="700">z</text>`,
    sun: `<text x="30" y="40" font-size="26" text-anchor="middle">☀️</text>`,
    hanamaru: `<text x="168" y="44" font-size="30" text-anchor="middle">💮</text>`,
    sunrise: `<text x="170" y="42" font-size="26" text-anchor="middle">🌅</text>`,
  }[sc.extra] || '';

  // 자는 중: 몸을 살짝 기울이기 / 인사: 머리 숙이기
  const headT = sc.pose === 'bow' ? 'translate(0 20) rotate(0)' : sc.pose === 'sleep' ? 'rotate(-10 100 110)' : '';
  return `<svg class="cat pose-${sc.pose}" viewBox="0 0 200 170" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="응원 고양이">
    ${extra}${body}<g transform="${headT}">${head}</g>${props}
  </svg>`;
}

function particlesHTML(kind) {
  const ch = { snow: '❄', petal: '🌸', leaf: '🍁', heart: '💗', star: '⭐', sun: '' }[kind];
  if (!ch) return '';
  let out = '';
  for (let i = 0; i < 10; i++) {
    const left = (i * 37 + 7) % 100, delay = (i * 0.9) % 7, dur = 6 + (i % 4), size = 10 + (i * 7) % 9;
    out += `<span class="fall" style="left:${left}%;animation-delay:-${delay}s;animation-duration:${dur}s;font-size:${size}px">${ch}</span>`;
  }
  return `<div class="particles">${out}</div>`;
}

const CAT_TAPS = [
  ['にゃー！', '냐옹!'], ['がんばれ〜', '힘내라냥~'], ['[一緒|いっしょ]に[勉強|べんきょう]しよう', '같이 공부하자'],
  ['すごいね！', '대단해!'], ['おなかすいた…', '배고프다냥…'], ['なでなでして', '쓰다듬어 줘'], ['[毎日|まいにち]えらい！', '매일 하다니 기특해!'],
];
