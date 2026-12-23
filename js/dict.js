// 사전(영영 뜻), 한글 번역, 예문 조회
const defCache = new Map();
export function prefetch(w) { if (!defCache.has(w)) defCache.set(w, fetchDef(w).then(d => { if (d) d.meanings.slice(0, 2).forEach(m => translate(m.def)); else defCache.delete(w); return d; })); return defCache.get(w); }
export async function fetchDef(w) {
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
export async function fetchWiktionary(w) {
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
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// 영영 뜻 한글 번역 (브라우저에서 번역, 결과는 localStorage에 캐시)
const TKEY = 'swipe-words-tr-v1';
let trCache = {}; try { trCache = JSON.parse(localStorage.getItem(TKEY)) || {}; } catch {}
const trPending = new Map();
export function translate(text) {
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

const exCache = new Map();
export function getExamples(w) {
  if (!exCache.has(w)) exCache.set(w, fetch('/api/examples?w=' + encodeURIComponent(w)).then(r => r.json()).then(d => { if (!d.examples || !d.examples.length) exCache.delete(w); return d.examples || []; }).catch(() => { exCache.delete(w); return []; }));
  return exCache.get(w);
}
