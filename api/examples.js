// Tatoeba 예문 프록시 (브라우저에서 직접 호출하면 CORS로 막혀서 서버를 거쳐요)
const BAD = /\b(aspie|retard(ed)?|rape[sd]?|porn\w*|sex\w*|nazi\w*|suicide|whore|slut|nigg\w*|fag\w*)\b/i;
const BASE = 'https://tatoeba.org/en/api_v0/search';

async function search(word, withKo, min = '4', max = '12') {
  const q = new URLSearchParams({ from: 'eng', to: 'kor', query: word, word_count_min: min, word_count_max: max, sort: 'relevance' });
  if (withKo) { q.set('trans_filter', 'limit'); q.set('trans_to', 'kor'); }
  const r = await fetch(`${BASE}?${q}`, { headers: { 'User-Agent': 'swipe-words/1.0' } });
  if (!r.ok) return [];
  const d = await r.json();
  return (d.results || []).map(s => ({
    en: s.text,
    ko: ((s.translations || []).flat().find(t => t.lang === 'kor') || {}).text || ''
  }));
}

module.exports = async (req, res) => {
  const word = String(req.query.w || '').toLowerCase().replace(/[^a-z'-]/g, '').slice(0, 30);
  if (!word) return res.status(400).json({ examples: [] });
  const re = new RegExp(`\\b${word}(s|es|ed|ing|d)?\\b`, 'i');
  try {
    let list = (await search(word, true)).filter(s => re.test(s.en) && !BAD.test(s.en));
    if (list.length < 3) {
      const more = (await search(word, false)).filter(s => re.test(s.en) && !BAD.test(s.en) && !list.some(x => x.en === s.en));
      list = list.concat(more);
    }
    if (list.length < 3) {
      const wide = (await search(word, false, '2', '20')).filter(s => re.test(s.en) && !BAD.test(s.en) && !list.some(x => x.en === s.en));
      list = list.concat(wide);
    }
    list.sort((a, b) => (b.ko ? 1 : 0) - (a.ko ? 1 : 0) || a.en.length - b.en.length);
    res.setHeader('Cache-Control', 'public, s-maxage=604800, stale-while-revalidate=2592000');
    res.status(200).json({ examples: list.slice(0, 3) });
  } catch {
    res.status(200).json({ examples: [] });
  }
};
