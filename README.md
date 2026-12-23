# Swipe Words

Google 10000 words 영단어 스와이프 암기 사이트. 아는 단어는 왼쪽, 모르는 단어는 오른쪽.

## 폴더 구조

```
index.html          화면 뼈대
css/style.css       스타일
js/app.js           화면·학습 로직(스와이프, 복습 스케줄, 필터)
js/constants.js     복습 간격, 품사·난이도·주제 이름
js/dict.js          영영 뜻·한글 번역·예문 조회
data/data.json      단어 9,894개 (한글 뜻, 품사, 주제)
api/examples.js     Tatoeba 예문 프록시 (Vercel 함수)
scripts/            data.json 생성 스크립트
```

## 학습 규칙
- 모르는 단어: 먼저 뜻을 보여주고, 5 / 12 / 30장 뒤에 다시 등장
- 아는 단어: 30 / 120 / 400장 뒤에 재확인, 4번 연속 맞히면 완전 암기
- 진행 상황은 브라우저(localStorage)에 저장

## 데이터 다시 만들기
```bash
python3 scripts/fetch-wiktionary.py   # scripts/.cache/ko.json 생성 (수 분 걸림)
python3 scripts/build-data.py         # data/data.json 생성
```

단어 목록: [first20hours/google-10000-english](https://github.com/first20hours/google-10000-english) · 한글 뜻: Wiktionary(kaikki.org) · 영영 뜻: Free Dictionary API / Wiktionary · 예문: Tatoeba
