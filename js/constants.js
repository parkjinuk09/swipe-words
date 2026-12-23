// 학습 간격, 품사·난이도·주제 이름 등 고정 값
export const GAPS = [5, 12, 30];        // 모르는 단어: 모른다고 한 횟수별 재등장 간격(카드 수)
export const KGAPS = [30, 120, 400];     // 맞힌 단어: 1·2·3단계 후 재확인 간격, 4번째 맞히면 완전 암기
export const DET = { the: 'ar', a: 'ar', an: 'ar', my: 'ps', your: 'ps', his: 'ps', her: 'ps', its: 'ps', our: 'ps', their: 'ps', whose: 'ps', this: 'dm', that: 'dm', these: 'dm', those: 'dm' };
export const POS = { n: '명사', v: '동사', a: '형용사', r: '부사', p: '전치사', pr: '대명사', c: '접속사', ar: '관사', ps: '소유격', dm: '지시어', d: '수량·한정어', x: '조동사', ab: '기타', i: '감탄사', nu: '수사' };
export const LEVELS = [
  { id: 1, name: '입문', desc: '1–1000', max: 1000 },
  { id: 2, name: '초급', desc: '1001–3000', max: 3000 },
  { id: 3, name: '중급', desc: '3001–6000', max: 6000 },
  { id: 4, name: '고급', desc: '6001+', max: Infinity }
];
export const TOPIC_KO = { computing: '컴퓨터', law: '법', sports: '스포츠', music: '음악', medicine: '의학', business: '비즈니스', finance: '금융', military: '군사', religion: '종교', mathematics: '수학', biology: '생물', chemistry: '화학', physics: '물리', transport: '교통', education: '교육', politics: '정치', government: '정부', food: '음식', nautical: '항해', anatomy: '해부', geography: '지리', literature: '문학', history: '역사', economics: '경제', engineering: '공학', architecture: '건축', art: '예술', botany: '식물', zoology: '동물', electronics: '전자', games: '게임', photography: '사진', linguistics: '언어학', geology: '지질', astronomy: '천문', clothing: '의류', theater: '연극', film: '영화', television: '방송', internet: '인터넷', telecommunications: '통신', aviation: '항공', automotive: '자동차', vehicles: '탈것', agriculture: '농업', psychology: '심리', philosophy: '철학', sociology: '사회', medicine_: '의학', pharmacology: '약학', mathematics_: '수학', mechanics: '기계', music_: '음악', construction: '건설', weather: '날씨', mining: '광업', chemistry_: '화학', sexuality: '성', fashion: '패션', media: '미디어', journalism: '언론', mythology: '신화', cooking: '요리', accounting: '회계', banking: '은행', insurance: '보험', statistics: '통계', software: '소프트웨어', programming: '프로그래밍', mathematics__: '수학' };
export const POSKO = { noun: '명사', verb: '동사', adjective: '형용사', adverb: '부사', preposition: '전치사', pronoun: '대명사', conjunction: '접속사', determiner: '한정어', interjection: '감탄사', article: '관사', numeral: '수사', number: '수사', contraction: '축약형', particle: '불변화사', phrase: '구', prefix: '접두사', suffix: '접미사' };
