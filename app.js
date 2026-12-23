(() => {
const KEY = 'swipe-words-v1', FKEY = 'swipe-words-filter-v1';
const GAPS = [5, 12, 30];        // 모르는 단어: 모른다고 한 횟수별 재등장 간격(카드 수)
const KGAPS = [30, 120, 400];     // 맞힌 단어: 1·2·3단계 후 재확인 간격, 4번째 맞히면 완전 암기
const DET = { the: 'ar', a: 'ar', an: 'ar', my: 'ps', your: 'ps', his: 'ps', her: 'ps', its: 'ps', our: 'ps', their: 'ps', whose: 'ps', this: 'dm', that: 'dm', these: 'dm', those: 'dm' };
const POS = { n: '명사', v: '동사', a: '형용사', r: '부사', p: '전치사', pr: '대명사', c: '접속사', ar: '관사', ps: '소유격', dm: '지시어', d: '수량·한정어', i: '감탄사', nu: '수사' };
const LEVELS = [
  { id: 1, name: '입문', desc: '1–1000', max: 1000 },
  { id: 2, name: '초급', desc: '1001–3000', max: 3000 },
  { id: 3, name: '중급', desc: '3001–6000', max: 6000 },
  { id: 4, name: '고급', desc: '6001+', max: Infinity }
];
const TOPIC_KO = { computing: '컴퓨터', law: '법', sports: '스포츠', music: '음악', medicine: '의학', business: '비즈니스', finance: '금융', military: '군사', religion: '종교', mathematics: '수학', biology: '생물', chemistry: '화학', physics: '물리', transport: '교통', education: '교육', politics: '정치', government: '정부', food: '음식', nautical: '항해', anatomy: '해부', geography: '지리', literature: '문학', history: '역사', economics: '경제', engineering: '공학', architecture: '건축', art: '예술', botany: '식물', zoology: '동물', electronics: '전자', games: '게임', photography: '사진', linguistics: '언어학', geology: '지질', astronomy: '천문', clothing: '의류', theater: '연극', film: '영화', television: '방송', internet: '인터넷', telecommunications: '통신', aviation: '항공', automotive: '자동차', vehicles: '탈것', agriculture: '농업', psychology: '심리', philosophy: '철학', sociology: '사회', medicine_: '의학', pharmacology: '약학', mathematics_: '수학', mechanics: '기계', music_: '음악', construction: '건설', weather: '날씨', mining: '광업', chemistry_: '화학', sexuality: '성', fashion: '패션', media: '미디어', journalism: '언론', mythology: '신화', cooking: '요리', accounting: '회계', banking: '은행', insurance: '보험', statistics: '통계', software: '소프트웨어', programming: '프로그래밍', mathematics__: '수학' };
const $ = id => document.getElementById(id);
const el = { card: $('card'), word: $('word'), rank: $('rank'), lv: $('lv'), pos: $('posTags'), tag: $('tag'), back: $('back'),
  known: $('sKnown'), learning: $('sLearning'), total: $('sTotal'), fill: $('barFill'), undo: $('btnUndo'),
  done: $('done'), stack: $('stack'), chips: $('activeChips'), badge: $('fBadge'), sheet: $('sheet') };

let D = null, words = [], meta = [];
let S = { v: 0, tick: 0, known: [], review: [] };
let F = { level: [], pos: [], topic: [] };
let cur = null, history = [], flipped = false, busy = false, pool = [];
const knownSet = new Set(), reviewMap = new Map();
const defCache = new Map();

const levelOf = i => LEVELS.find(l => i < l.max) || LEVELS[3];
const lvId = i => i < 1000 ? 1 : i < 3000 ? 2 : i < 6000 ? 3 : 4;
function sync() { knownSet.clear(); reviewMap.clear(); S.known.forEach(i => knownSet.add(i)); S.review.forEach(r => reviewMap.set(r.i, r)); }
const load = () => {
  const raw = localStorage.getItem(KEY);
  try { Object.assign(S, JSON.parse(raw) || {}); } catch { if (raw) safeSet(KEY + '-corrupt', raw); } // 깨진 기록은 덮어쓰기 전에 따로 보관
  try { Object.assign(F, JSON.parse(localStorage.getItem(FKEY)) || {}); } catch {}
  if (!Array.isArray(S.known) || !Array.isArray(S.review)) S = { v: 0, tick: 0, known: [], review: [] };
  migrate(); sync();
};
function migrate() { // v1: '알아요'는 영구 삭제였음 → 잊을 수 있으니 재확인 대상으로 전환
  if (S.v === 2) return;
  S.review.forEach(r => r.lv = 0);
  S.known.forEach((i, n) => S.review.push({ i, lv: 1, miss: 0, due: S.tick + KGAPS[0] + (n % 60) }));
  S.known = []; S.v = 2; save();
}
let warned = false;
function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 4000); }
function safeSet(k, v) { try { localStorage.setItem(k, v); } catch { if (!warned) { warned = true; toast('저장 공간이 부족하거나 막혀 있어 진행 상황을 저장하지 못했어요.'); } } }
const save = () => safeSet(KEY, JSON.stringify(S));
const saveF = () => safeSet(FKEY, JSON.stringify(F));

const match = (i, f = F) => !meta[i].skip && (!f.level.length || f.level.includes(lvId(i))) &&
  (!f.pos.length || meta[i].pos.some(p => f.pos.includes(p))) &&
  (!f.topic.length || meta[i].topics.some(t => f.topic.includes(t)));
const hasFilter = () => F.level.length + F.pos.length + F.topic.length > 0;

function rebuildPool() { pool = []; for (let i = 0; i < words.length; i++) if (match(i)) pool.push(i); }

function pick() {
  let due = null;
  for (const r of S.review) if (r.due <= S.tick && match(r.i) && (!due || r.due < due.due)) due = r;
  if (due) return { i: due.i, miss: due.miss, lv: due.lv };
  for (const i of pool) if (!knownSet.has(i) && !reviewMap.has(i)) return { i, miss: 0 };
  let early = null;
  for (const r of S.review) if (match(r.i) && (!early || r.due < early.due)) early = r;
  return early ? { i: early.i, miss: early.miss, lv: early.lv } : null;
}

function render() {
  cur = pick();
  const total = pool.length;
  let k = 0, l = 0, prog = 0; // k: 완전 암기, l: 학습 중, prog: 단계별 가중 진행도
  for (const i of pool) { if (knownSet.has(i)) { k++; prog++; } else { const r = reviewMap.get(i); if (r) { l++; prog += (r.lv || 0) / (KGAPS.length + 1); } } }
  el.known.textContent = k; el.learning.textContent = l; el.total.textContent = total;
  el.fill.style.width = (total ? prog / total * 100 : 0) + '%';
  el.undo.disabled = !history.length;
  renderChips();
  if (!cur) {
    el.stack.hidden = true; el.done.hidden = false;
    $('doneTitle').textContent = total ? '🎉 이 조건의 단어를 모두 끝냈어요' : '조건에 맞는 단어가 없어요';
    $('doneMsg').textContent = total ? `${total.toLocaleString()}개를 모두 암기했습니다. 다른 필터로 이어서 해보세요.` : '필터를 조금 넓혀보세요.';
    return;
  }
  el.stack.hidden = false; el.done.hidden = true;
  const i = cur.i, m = meta[i], lv = levelOf(i);
  el.word.textContent = words[i];
  el.rank.textContent = `#${i + 1}`;
  el.lv.textContent = `Lv.${lv.id} ${lv.name}`; el.lv.className = 'lv l' + lv.id;
  el.pos.innerHTML = m.pos.map(p => `<span>${POS[p]}</span>`).join('');
  el.tag.className = 'tag' + (cur.lv ? ' re' : '');
  el.tag.textContent = cur.lv ? '다시 확인 · 알았던 단어' : cur.miss ? `복습 · ${cur.miss}회 모름` : '';
  flipped = false; el.card.classList.remove('flipped');
  el.back.innerHTML = ''; el.back.scrollTop = 0;
  prefetch(words[i]); getExamples(words[i]);
}

function renderChips() {
  const out = [];
  F.level.forEach(v => out.push(`Lv.${v} ${LEVELS[v - 1].name}`));
  F.pos.forEach(v => out.push(POS[v]));
  F.topic.forEach(v => out.push(topicLabel(v)));
  el.chips.innerHTML = out.map(t => `<span class="chip static">${t}</span>`).join('');
  el.chips.style.display = out.length ? '' : 'none';
  el.badge.hidden = !out.length; el.badge.textContent = out.length;
}
const topicLabel = t => TOPIC_KO[D.t[t]] || D.t[t];

function answer(known) {
  if (!cur || busy) return;
  if (!known && !flipped) return flip(); // 모르면 먼저 뜻을 보여주고, 한 번 더 누르면 넘어가요
  busy = true;
  history.push(JSON.stringify(S)); if (history.length > 30) history.shift();
  const idx = S.review.findIndex(r => r.i === cur.i);
  const prev = idx >= 0 ? S.review.splice(idx, 1)[0] : null;
  S.tick++;
  if (known) {
    const lv = (prev ? prev.lv : 0) + 1;
    if (lv > KGAPS.length) S.known.push(cur.i); // 여러 번 연속으로 맞히면 완전 암기
    else S.review.push({ i: cur.i, lv, miss: prev ? prev.miss : 0, due: S.tick + KGAPS[lv - 1] });
  } else {
    const miss = (prev ? prev.miss : 0) + 1; // 모른다고 하면 처음 단계로 되돌아감
    S.review.push({ i: cur.i, lv: 0, miss, due: S.tick + GAPS[Math.min(miss - 1, GAPS.length - 1)] });
  }
  save(); sync();
  const dir = known ? -1 : 1;
  el.card.classList.add('anim');
  el.card.style.transform = `translate(${dir * 600}px,40px) rotate(${dir * 25}deg)`;
  el.card.style.opacity = 0;
  setTimeout(() => {
    el.card.classList.remove('anim'); el.card.style.transition = 'none';
    el.card.style.transform = ''; el.card.style.opacity = ''; stamps(0, 0);
    el.card.querySelector('.inner').style.transition = 'none';
    render(); void el.card.offsetWidth; el.card.style.transition = ''; el.card.querySelector('.inner').style.transition = ''; busy = false;
    speak();
  }, 300);
}

function undo() {
  if (!history.length || busy) return;
  S = JSON.parse(history.pop()); save(); sync(); render();
}

function stamps(k, u) {
  el.card.querySelector('.stamp.known').style.opacity = k;
  el.card.querySelector('.stamp.unknown').style.opacity = u;
}

let sx = 0, sy = 0, dx = 0, drag = false, moved = false;
el.card.addEventListener('pointerdown', e => {
  if (busy || e.target.closest('a, .exb')) return;
  drag = true; moved = false; sx = e.clientX; sy = e.clientY; dx = 0;
  el.card.setPointerCapture(e.pointerId); el.card.classList.add('dragging'); el.card.classList.remove('anim');
});
el.card.addEventListener('pointermove', e => {
  if (!drag) return;
  dx = e.clientX - sx; const dy = e.clientY - sy;
  if (Math.abs(dx) + Math.abs(dy) > 8) moved = true;
  el.card.style.transform = `translate(${dx}px,${dy * .3}px) rotate(${dx / 18}deg)`;
  const p = Math.min(Math.abs(dx) / 110, 1);
  stamps(dx < 0 ? p : 0, dx > 0 ? p : 0);
});
const end = () => {
  if (!drag) return; drag = false; el.card.classList.remove('dragging');
  if (!moved) { el.card.style.transform = ''; flip(); return; }
  if (Math.abs(dx) > 100) {
    if (dx > 0 && !flipped) { el.card.classList.add('anim'); el.card.style.transform = ''; stamps(0, 0); return flip(); }
    return answer(dx < 0);
  }
  el.card.classList.add('anim'); el.card.style.transform = ''; stamps(0, 0);
};
el.card.addEventListener('pointerup', end);
const cancel = () => { // 스크롤 등으로 제스처가 취소되면 답변 없이 제자리로
  if (!drag) return; drag = false; el.card.classList.remove('dragging');
  el.card.classList.add('anim'); el.card.style.transform = ''; stamps(0, 0);
};
el.card.addEventListener('pointercancel', cancel);

function flip() {
  if (!cur || busy) return;
  flipped = !flipped; el.card.classList.toggle('flipped', flipped);
  if (flipped) showDef(words[cur.i]);
}

function prefetch(w) { if (!defCache.has(w)) defCache.set(w, fetchDef(w).then(d => { if (d) d.meanings.slice(0, 2).forEach(m => translate(m.def)); else defCache.delete(w); return d; })); return defCache.get(w); }
async function fetchDef(w) {
  try {
    const r = await fetch('https://api.dictionaryapi.dev/api/v2/entries/en/' + encodeURIComponent(w));
    if (r.ok) {
      const d = (await r.json())[0];
      const ph = d.phonetic || (d.phonetics.find(p => p.text) || {}).text || '';
      return { ph, meanings: d.meanings.slice(0, 3).map(m => ({ pos: m.partOfSpeech, def: m.definitions[0].definition, ex: (m.definitions.find(x => x.example) || {}).example })) };
    }
  } catch {}
  return fetchWiktionary(w); // Free Dictionary에 없는 단어(your 등)는 Wiktionary로 대체
}
async function fetchWiktionary(w) {
  try {
    const r = await fetch('https://en.wiktionary.org/api/rest_v1/page/definition/' + encodeURIComponent(w));
    if (!r.ok) return null;
    const strip = h => (new DOMParser().parseFromString(h, 'text/html').body.textContent || '').trim();
    const meanings = [];
    for (const e of (await r.json()).en || []) {
      const x = e.definitions.map(d => ({ def: strip(d.definition), ex: d.examples && d.examples[0] ? strip(d.examples[0]) : '' })).find(d => d.def);
      if (x) meanings.push({ pos: e.partOfSpeech.toLowerCase(), def: x.def, ex: x.ex });
      if (meanings.length >= 3) break;
    }
    return meanings.length ? { ph: '', meanings } : null;
  } catch { return null; }
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// 영영 뜻 한글 번역 (브라우저에서 번역, 결과는 localStorage에 캐시)
const TKEY = 'swipe-words-tr-v1';
let trCache = {}; try { trCache = JSON.parse(localStorage.getItem(TKEY)) || {}; } catch {}
const trPending = new Map();
function translate(text) {
  if (trCache[text]) return Promise.resolve(trCache[text]);
  if (trPending.has(text)) return trPending.get(text);
  const p = (async () => {
    let out = null;
    try {
      const r = await fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=ko&dt=t&q=' + encodeURIComponent(text));
      if (r.ok) out = (await r.json())[0].map(s => s[0]).join('');
    } catch {}
    if (!out) try {
      const r = await fetch('https://api.mymemory.translated.net/get?langpair=en|ko&q=' + encodeURIComponent(text));
      const t = (await r.json()).responseData.translatedText;
      if (t && !/MYMEMORY|QUERY LENGTH/i.test(t)) out = t;
    } catch {}
    if (out) {
      trCache[text] = out;
      const keys = Object.keys(trCache); if (keys.length > 1500) delete trCache[keys[0]];
      try { localStorage.setItem(TKEY, JSON.stringify(trCache)); } catch {}
    }
    trPending.delete(text);
    return out;
  })();
  trPending.set(text, p); return p;
}

const POSKO = { noun: '명사', verb: '동사', adjective: '형용사', adverb: '부사', preposition: '전치사', pronoun: '대명사', conjunction: '접속사', determiner: '한정어', interjection: '감탄사', article: '관사', numeral: '수사', number: '수사', contraction: '축약형', particle: '불변화사', phrase: '구', prefix: '접두사', suffix: '접미사' };
const exCache = new Map();
function getExamples(w) {
  if (!exCache.has(w)) exCache.set(w, fetch('/api/examples?w=' + encodeURIComponent(w)).then(r => r.json()).then(d => { if (!d.examples || !d.examples.length) exCache.delete(w); return d.examples || []; }).catch(() => { exCache.delete(w); return []; }));
  return exCache.get(w);
}
async function showDef(w) {
  const i = cur.i, ko = meta[i].ko;
  const link = `<a href="https://en.dict.naver.com/#/search?query=${encodeURIComponent(w)}" target="_blank" rel="noopener">네이버 사전에서 더 보기 ↗</a>`;
  const head = `<h3>${esc(w)}</h3>`;
  const koHtml = ko.length ? `<div class="ko">${esc(ko.join(', '))}</div>` : '';
  el.back.innerHTML = head + koHtml + `<hr><div class="load">설명과 예문 불러오는 중…</div>`;
  const d = await prefetch(w);
  if (!cur || cur.i !== i) return;
  const ms = d ? d.meanings.filter(m => m.pos !== 'contraction').slice(0, 2) : [];
  const expl = ms.map((m, k) => `<span class="p">${esc(POSKO[m.pos] || m.pos)}</span><p class="tr" data-k="${k}">번역 중…</p>`).join('');
  el.back.innerHTML = head + (d && d.ph ? `<div class="ph">${esc(d.ph)}</div>` : '') + koHtml + '<hr>' + expl + '<div class="exs"><div class="load">예문 불러오는 중…</div></div>' + link;
  el.back._ex = [];
  const put = (sel, t, fallback) => { if (!cur || cur.i !== i) return; const n = el.back.querySelector(sel); if (n) { if (t) n.textContent = t; else if (fallback) { n.textContent = fallback; n.classList.add('en-fb'); } else n.remove(); } };
  ms.forEach(async (m, k) => put(`.tr[data-k="${k}"]`, await translate(m.def), m.def));
  const ex = await getExamples(w);
  if (!cur || cur.i !== i) return;
  el.back._ex = ex;
  const box = el.back.querySelector('.exs');
  if (box) box.innerHTML = ex.map((e, n) => `<button class="exb" data-n="${n}"><span class="en">🔊 ${esc(e.en)}</span><span class="kr" data-n="${n}">${esc(e.ko || '')}</span></button>`).join('');
  if (!ex.length && !ms.length && box) box.innerHTML = '<p class="tr">설명을 찾지 못했어요. 아래 링크를 확인하세요.</p>';
  ex.forEach(async (e, n) => { if (!e.ko) put(`.kr[data-n="${n}"]`, await translate(e.en)); });
}

function speak(text) {
  if (typeof text !== 'string') text = cur && words[cur.i];
  if (!text || !('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; u.rate = .9; speechSynthesis.speak(u);
}

// ---- 필터 시트 ----
let draft = null;
function counts(key, id) { // 다른 그룹 필터를 적용한 상태에서 이 칩을 눌렀을 때 단어 수
  const f = { ...draft, [key]: [id] }; let n = 0;
  for (let i = 0; i < words.length; i++) if (match(i, f)) n++; return n;
}
function drawSheet() {
  const mk = (key, items) => items.map(([id, label]) =>
    `<button class="chip ${draft[key].includes(id) ? 'on' : ''}" aria-pressed="${draft[key].includes(id)}" data-k="${key}" data-id="${id}">${label}<small>${counts(key, id).toLocaleString()}</small></button>`).join('');
  $('fLevel').innerHTML = mk('level', LEVELS.map(l => [l.id, `Lv.${l.id} ${l.name}`]));
  $('fPos').innerHTML = mk('pos', Object.keys(POS).filter(p => D.w.some((_, i) => meta[i].pos.includes(p))).map(p => [p, POS[p]]));
  $('fTopic').innerHTML = mk('topic', D.topicOrder.map(t => [t, topicLabel(t)]));
  let n = 0; for (let i = 0; i < words.length; i++) if (match(i, draft)) n++;
  $('fApply').textContent = n ? `${n.toLocaleString()}개 단어로 시작` : '조건에 맞는 단어가 없어요';
  $('fApply').disabled = !n;
}
function openSheet() { draft = JSON.parse(JSON.stringify(F)); drawSheet(); el.sheet.hidden = false; }
const closeSheet = () => { el.sheet.hidden = true; };
el.sheet.addEventListener('click', e => {
  const c = e.target.closest('.chip'); if (!c) return;
  const k = c.dataset.k, id = k === 'pos' ? c.dataset.id : +c.dataset.id, a = draft[k], p = a.indexOf(id);
  p >= 0 ? a.splice(p, 1) : a.push(id); drawSheet();
});
$('fReset').onclick = () => { draft = { level: [], pos: [], topic: [] }; drawSheet(); };
$('fApply').onclick = () => { F = draft; saveF(); closeSheet(); rebuildPool(); render(); };
$('scrim').onclick = closeSheet;
$('openFilter').onclick = openSheet;
$('doneFilter').onclick = openSheet;

el.back.addEventListener('click', e => {
  const b = e.target.closest('.exb'); if (!b || !el.back._ex) return;
  speak(el.back._ex[+b.dataset.n].en);
});
$('btnKnown').onclick = () => answer(true);
$('btnUnknown').onclick = () => answer(false);
$('btnUndo').onclick = undo;
$('btnSpeak').onclick = speak;
addEventListener('keydown', e => {
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'Escape') return closeSheet();
  if (!el.sheet.hidden) return;
  if (e.code === 'Space' && e.target.closest('button, a')) return; // 버튼에 포커스가 있으면 그 버튼이 동작
  if (e.code === 'ArrowLeft') answer(true);
  else if (e.code === 'ArrowRight') answer(false);
  else if (e.code === 'Space' || e.code === 'ArrowUp') { e.preventDefault(); flip(); }
  else if (e.code === 'KeyZ') undo(); // 한글 입력 상태에서도 동작
  else if (e.code === 'KeyS') speak();
});

(async () => {
  try { D = await (await fetch('data.json')).json(); } catch { $('word').textContent = '불러오기 실패'; $('tag').textContent = '새로고침해 주세요'; return; }
  words = D.w.map(x => x[0]);
  meta = D.w.map(x => ({ ko: x[1] ? x[1].split('|') : [], pos: x[2] ? x[2].split(',') : [], topics: x[3], skip: !!x[4] }));
  meta.forEach((m, i) => { // '한정사'는 어려우니 관사·소유격·지시어로 세분화
    if (!m.pos.includes('d')) return;
    const w = words[i], k = DET[w] || 'd';
    m.pos = m.pos.map(p => p === 'd' ? k : p);
  });
  load(); rebuildPool(); render();
})();
})();
