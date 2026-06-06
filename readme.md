# 슈퍼 코인 러너

HTML5 Canvas + Web Audio API로 만든 달리기 게임.  
닉네임 로그인 + Supabase로 코인·의상을 영구 저장합니다.

## 파일 구조

```
super-coin-runner/
├── index.html          # HTML 뼈대 + 오버레이 UI
├── style.css           # 스타일
├── app.js              # 게임 로직 + Supabase 연동
├── supabase-schema.sql # DB 스키마 (Supabase SQL Editor에서 실행)
└── readme.md
```

## Supabase 설정

### 1. Supabase 프로젝트 만들기
https://supabase.com 에서 새 프로젝트를 만드세요.

### 2. 테이블 생성
Supabase 대시보드 → **SQL Editor** → `supabase-schema.sql` 내용을 붙여넣고 실행.

### 3. app.js 상단에 키 입력
```js
const SUPABASE_URL      = 'https://YOUR_PROJECT.supabase.co';
const SUPABASE_ANON_KEY = 'YOUR_ANON_KEY';
```
키는 Supabase 대시보드 → **Project Settings → API** 에서 확인할 수 있습니다.

## 실행 방법

Safari / Chrome으로 `index.html`을 직접 열면 됩니다.  
(로컬 파일은 Web Audio가 차단될 수 있으니, 필요하면 간단한 로컬 서버를 사용하세요)

```bash
# Python 로컬 서버 예시
python3 -m http.server 8080
# 브라우저에서 http://localhost:8080 접속
```

## 조작법

| 키 | 동작 |
|---|---|
| 스페이스 / ↑ | 점프 (두 번: 더블 점프) |
| 캔버스 클릭 / 터치 | 점프 |

## 게임 기능

- 캐릭터 4종 (남자 직모·곱슬 / 여자 긴직모·곱슬)
- 장애물: 두더지, 돌, 위험한 새
- 구름 계단 (3~4칸) 올라타기
- 코인 수집 → 점수 + 배경 시간대 변화
- 상점: 상의/하의/모자/헤어 + 점프부츠/방어막/코인부스트
- 옷장: 구매한 아이템 관리·착용
- 두 가지 월드: 🌿 일반 / 🌊 바닷가 (꽃게 등장)
- BGM + 효과음 (Web Audio API, 외부 파일 없음)
- Supabase로 닉네임별 코인·의상 영구 저장
