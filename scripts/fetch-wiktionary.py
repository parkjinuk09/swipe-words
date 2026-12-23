# Wiktionary(kaikki.org)에서 단어별 한글 뜻·품사·주제를 모아 scripts/.cache/ko.json 으로 저장
import os, sys, json, urllib.request, urllib.parse
HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, '.cache'); os.makedirs(CACHE, exist_ok=True)
from concurrent.futures import ThreadPoolExecutor
words=[w.strip() for w in open(os.path.join(HERE, 'words.txt')) if w.strip()]
def get(w):
    p=w[0]+'/'+(w[:2] if len(w)>1 else w+'/'+w)
    url=f"https://kaikki.org/dictionary/English/meaning/{p}/{urllib.parse.quote(w)}.jsonl"
    for _ in range(3):
        try:
            data=urllib.request.urlopen(url,timeout=60).read().decode()
            break
        except Exception as e:
            data=None
    if not data: return w,[[],[],[]]
    out=[]; pos=[]; tp=[]
    for l in data.splitlines():
        d=json.loads(l)
        if d.get('word')!=w: continue
        if d.get('pos') and d['pos'] not in pos: pos.append(d['pos'])
        for s in d.get('senses',[]):
            for t in s.get('topics',[]):
                if t not in tp: tp.append(t)
        ts=list(d.get('translations',[]))
        for s in d.get('senses',[]): ts+=s.get('translations',[])
        for t in ts:
            if t.get('lang_code')=='ko' and t.get('word') and t['word'] not in out: out.append(t['word'])
    return w,[out[:4],pos,tp]
with ThreadPoolExecutor(24) as ex:
    res=dict(ex.map(get,words))
json.dump(res,open(os.path.join(CACHE, 'ko.json'),'w'),ensure_ascii=False,separators=(',',':'))
print(len(res),sum(1 for v in res.values() if v[0]))
