# scripts/.cache/ko.json 을 가공해 data/data.json 생성 (뜻 정리, 원형 뜻 채우기, 주제 묶기, 낱글자·고유명사 제외)
import os,json,collections,re
HERE=os.path.dirname(os.path.abspath(__file__))
d=json.load(open(os.path.join(HERE,'.cache','ko.json')))
words=[w.strip() for w in open(os.path.join(HERE,'words.txt')) if w.strip()]
G={
 '컴퓨터·IT':['computing','programming','software','internet','telecommunications','electronics'],
 '비즈니스·금융':['business','finance','economics','accounting','banking','commerce','insurance','marketing'],
 '스포츠':['sports','ball-games','cricket','baseball','football','golf','tennis','basketball','card-games-'],
 '정치·법':['government','politics','law','diplomacy'],
 '군사·전쟁':['military','war','weaponry'],
 '의학·건강':['medicine','pathology','pharmacology','anatomy','healthcare'],
 '생물·자연':['biology','botany','zoology','ecology','geology','meteorology','weather','astronomy','geography'],
 '과학·수학':['physics','chemistry','mathematics','natural-sciences','physical-sciences','statistics','geometry'],
 '공학·기술':['engineering','electrical-engineering','manufacturing','mechanical-engineering','architecture','construction','automotive'],
 '음악·예술':['music','arts','visual-arts','literature','poetry','theater','dance','painting','photography'],
 '미디어·엔터':['media','entertainment','television','broadcasting','film','publishing','journalism','games','video-games'],
 '교통·항해':['transport','nautical','aviation','rail-transport','railways','vehicles','maritime'],
 '음식·요리':['food','cooking','beverages','drinks','agriculture'],
 '인문·종교':['linguistics','philosophy','religion','psychology','history','education','sociology','mythology','human-sciences'],
}
rev={t:gi for gi,(g,ts) in enumerate(G.items()) for t in ts}
POS={'noun':'n','verb':'v','adj':'a','adv':'r','prep':'p','pron':'pr','conj':'c','det':'d','article':'d','intj':'i','num':'nu'}
def clean(ko): return [k for k in ko if not (k.startswith('-') or k.endswith('-')) and len(k)<=14][:3]
kos={w:clean(d[w][0]) for w in words}
# 직접 작성한 품사별 뜻(scripts/glosses/*.tsv)이 있으면 사전 자료보다 우선
import glob
for f in sorted(glob.glob(os.path.join(HERE,'glosses','*.tsv'))):
    for line in open(f,encoding='utf-8'):
        line=line.rstrip('\n')
        if not line.strip(): continue
        w,g=line.split('\t',1)
        if w in kos: kos[w]=g.split('|')
def stems(w):
    c=[]
    if w.endswith('ies'): c.append(w[:-3]+'y')
    if w.endswith('es'): c.append(w[:-2])
    if w.endswith('s'): c.append(w[:-1])
    if w.endswith('ied'): c.append(w[:-3]+'y')
    if w.endswith('ed'): c+= [w[:-2],w[:-1]]
    if w.endswith('ing'): c+=[w[:-3],w[:-3]+'e']
    if w.endswith('ly'): c.append(w[:-2])
    if w.endswith('er'): c+=[w[:-2],w[:-1]]
    return c
filled=0
for w in words:
    if kos[w]: continue
    for s in stems(w):
        if len(s)>=3 and kos.get(s):
            kos[w]=kos[s]; filled+=1; break
BLOCK={'google','ebay','david','yahoo','microsoft','facebook','youtube','paypal','linux','myspace','wikipedia','aol','msn','cnn','bbc','usa','uk','eu'}
out=[];cnt=collections.Counter();skip=0
for w in words:
    ko,pos,tp=d[w]
    ps=[]
    for p in pos:
        c=POS.get(p)
        if c and c not in ps: ps.append(c)
    ts=sorted({rev[t] for t in tp if t in rev})
    for t in ts: cnt[t]+=1
    sk=0
    if w in BLOCK: sk=1
    if len(w)==1 and w not in ('a','i'): sk=1
    elif pos and all(p in ('name','character','symbol') for p in pos): sk=1
    skip+=sk
    e=[w,'|'.join(kos[w]),','.join(ps),ts]
    if sk: e.append(1)
    out.append(e)
print('lemma filled',filled,'skipped',skip,'ko now',sum(1 for w in words if kos[w]))
print([e[0] for e in out if len(e)>4][:60])
json.dump({'t':list(G),'topicOrder':[i for i,_ in cnt.most_common()],'w':out},open(os.path.join(HERE,'..','data','data.json'),'w'),ensure_ascii=False,separators=(',',':'))
