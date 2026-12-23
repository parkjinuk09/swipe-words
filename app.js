(() => {
const KEY = 'swipe-words-v1';
const GAPS = [5, 12, 30]; // 몰라요 누적 횟수에 따라 다시 나오는 간격(카드 수)
const $ = id => document.getElementById(id);
const el = { card: $('card'), word: $('word'), rank: $('rank'), tag: $('tag'), back: $('back'),
  known: $('sKnown'), learning: $('sLearning'), left: $('sLeft'), fill: $('barFill'),
  undo: $('btnUndo'), done: $('done'), stack: $('stack') };

let words = [];
let S = { next: 0, tick: 0, known: [], review: [] }; // review: {i, due, miss}
let cur = null, history = [], flipped = false, busy = false;
const defCache = new Map();

const load = () => { try { Object.assign(S, JSON.parse(localStorage.getItem(KEY)) || {}); } catch {} };
const save = () => localStorage.setItem(KEY, JSON.stringify(S));

function pick() {
  const due = S.review.filter(r => r.due <= S.tick).sort((a, b) => a.due - b.due)[0];
  if (due) return { i: due.i, review: due.miss };
  if (S.next < words.length) return { i: S.next, review: 0 };
  const r = S.review.slice().sort((a, b) => a.due - b.due)[0]; // 새 단어가 없으면 복습을 앞당김
  return r ? { i: r.i, review: r.miss } : null;
}

function render() {
  cur = pick();
  const total = words.length, k = S.known.length;
  el.known.textContent = k; el.learning.textContent = S.review.length;
  el.left.textContent = total - k - S.review.length;
  el.fill.style.width = (k / total * 100) + '%';
  el.undo.disabled = !history.length;
  if (!cur) { el.stack.hidden = true; el.done.hidden = false; return; }
  el.stack.hidden = false; el.done.hidden = true;
  el.word.textContent = words[cur.i];
  el.rank.textContent = `#${cur.i + 1}`;
  el.tag.textContent = cur.review ? `복습 · ${cur.review}회 틀림` : '';
  flipped = false; el.card.classList.remove('flipped');
  el.back.innerHTML = ''; el.back.scrollTop = 0;
  prefetch(words[cur.i]);
}

function answer(known) {
  if (!cur || busy) return;
  busy = true;
  history.push(JSON.stringify(S)); if (history.length > 30) history.shift();
  const rIdx = S.review.findIndex(r => r.i === cur.i);
  const prev = rIdx >= 0 ? S.review.splice(rIdx, 1)[0] : null;
  if (!prev && cur.i === S.next) S.next++;
  S.tick++;
  if (known) S.known.push(cur.i);
  else { const miss = (prev ? prev.miss : 0) + 1; S.review.push({ i: cur.i, miss, due: S.tick + GAPS[Math.min(miss - 1, GAPS.length - 1)] }); }
  save();
  const dir = known ? -1 : 1;
  el.card.classList.add('anim');
  el.card.style.transform = `translate(${dir * 600}px,40px) rotate(${dir * 25}deg)`;
  el.card.style.opacity = 0;
  setTimeout(() => {
    el.card.classList.remove('anim'); el.card.style.transition = 'none';
    el.card.style.transform = ''; el.card.style.opacity = ''; stamps(0, 0);
    render(); void el.card.offsetWidth; el.card.style.transition = ''; busy = false;
    speak();
  }, 300);
}

function undo() {
  if (!history.length || busy) return;
  S = JSON.parse(history.pop()); save(); render();
}

function stamps(k, u) {
  el.card.querySelector('.stamp.known').style.opacity = k;
  el.card.querySelector('.stamp.unknown').style.opacity = u;
}

// 드래그
let sx = 0, sy = 0, dx = 0, drag = false, moved = false;
el.card.addEventListener('pointerdown', e => {
  if (busy || (flipped && e.target.closest('.back a'))) return;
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
  if (Math.abs(dx) > 100) return answer(dx < 0);
  el.card.classList.add('anim'); el.card.style.transform = ''; stamps(0, 0);
};
el.card.addEventListener('pointerup', end);
el.card.addEventListener('pointercancel', end);

function flip() {
  if (!cur) return;
  flipped = !flipped; el.card.classList.toggle('flipped', flipped);
  if (flipped) showDef(words[cur.i]);
}

// 뜻 조회 (Free Dictionary API)
function prefetch(w) { if (!defCache.has(w)) defCache.set(w, fetchDef(w)); return defCache.get(w); }
async function fetchDef(w) {
  try {
    const r = await fetch('https://api.dictionaryapi.dev/api/v2/entries/en/' + encodeURIComponent(w));
    if (!r.ok) return null;
    const d = (await r.json())[0];
    const ph = d.phonetic || (d.phonetics.find(p => p.text) || {}).text || '';
    const meanings = d.meanings.slice(0, 3).map(m => ({ pos: m.partOfSpeech, def: m.definitions[0].definition, ex: m.definitions.find(x => x.example)?.example }));
    return { ph, meanings };
  } catch { return null; }
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
async function showDef(w) {
  const link = `<a href="https://en.dict.naver.com/#/search?query=${encodeURIComponent(w)}" target="_blank" rel="noopener">네이버 사전에서 한글 뜻 보기 ↗</a>`;
  el.back.innerHTML = `<h3>${esc(w)}</h3><div class="load">불러오는 중…</div>`;
  const d = await prefetch(w);
  if (words[cur.i] !== w) return;
  if (!d) { el.back.innerHTML = `<h3>${esc(w)}</h3><p class="ex">영영 뜻을 찾지 못했어요.</p>${link}`; return; }
  el.back.innerHTML = `<h3>${esc(w)}</h3><div class="ph">${esc(d.ph)}</div>` +
    d.meanings.map(m => `<span class="pos">${esc(m.pos)}</span><p>${esc(m.def)}</p>${m.ex ? `<p class="ex">“${esc(m.ex)}”</p>` : ''}`).join('') + link;
}

function speak() {
  if (!cur || !('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(words[cur.i]); u.lang = 'en-US'; u.rate = .9; speechSynthesis.speak(u);
}

$('btnKnown').onclick = () => answer(true);
$('btnUnknown').onclick = () => answer(false);
$('btnUndo').onclick = undo;
$('btnSpeak').onclick = speak;
$('reset').onclick = () => { if (confirm('진행 상황을 모두 지울까요?')) { S = { next: 0, tick: 0, known: [], review: [] }; history = []; save(); render(); } };
addEventListener('keydown', e => {
  if (e.key === 'ArrowLeft') answer(true);
  else if (e.key === 'ArrowRight') answer(false);
  else if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); flip(); }
  else if (e.key.toLowerCase() === 'z') undo();
  else if (e.key.toLowerCase() === 's') speak();
});

(async () => {
  load();
  words = (await (await fetch('words.txt')).text()).split('\n').map(s => s.trim()).filter(Boolean);
  render();
})();
})();
