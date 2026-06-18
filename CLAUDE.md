# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 프로젝트 개요
칸반 보드는 Vanilla JavaScript로 구현된 작업 관리 애플리케이션입니다. 현재 localStorage를 사용하여 브라우저에 데이터를 저장하며, 향후 MySQL 또는 PostgreSQL 데이터베이스 연동이 계획되어 있습니다.

## 중요 규칙

### Git 워크플로우
- **절대 git rebase 사용 금지** - 항상 merge만 사용
- **절대 git merge 사용 금지** - 단순 커밋만 수행
- 커밋 메시지는 명확하고 간결하게 작성

### 작업 범위
- **상위 폴더 접근 금지** - 이 kanba 폴더 외부의 파일은 읽거나 수정하지 않음
- 작업은 현재 디렉토리(`/home/ubuntu/work/kosa-vibecoding-2026-3rd/src/exercise/taqz915/day03/kanba`) 내에서만 수행

### 테스트 및 검증
- **Playwright 사용 금지** - E2E 테스트 시 Playwright를 사용하지 않음
- 수동 브라우저 테스트 또는 다른 도구 활용
- 작업 후 검증은 브라우저에서 직접 확인

## 기술 스택
- **Frontend**: Vanilla JavaScript (ES6+), HTML5, CSS3
- **Storage**: Browser localStorage
- **향후 계획**: Python/Node.js 백엔드, MySQL/PostgreSQL 데이터베이스

## 프로젝트 구조
```
kanba/
├── index.html          # 메인 HTML 파일 (칸반 보드 구조)
├── script.js           # 모든 JavaScript 로직 (카드 관리, 드래그 앤 드롭)
├── style.css           # 모든 스타일 (레이아웃, 컴포넌트, 애니메이션)
├── PRD.md              # 제품 요구사항 문서
├── TRD.md              # 기술 요구사항 문서
├── USER_FLOW.md        # 사용자 플로우 문서
├── DATABASE_DESIGN.md  # 데이터베이스 설계 (향후 백엔드 연동용)
├── DESIGN_SYSTEM.md    # 디자인 시스템 가이드
└── TASKS.md            # 작업 목록 및 로드맵
```

## 개발 환경

### 실행 방법
브라우저에서 `index.html` 파일을 직접 열거나 로컬 서버 사용:

```bash
# Python 3 로컬 서버
python -m http.server 8000

# Node.js live-server (설치 필요)
npx live-server

# VS Code Live Server 확장 사용
```

접속: http://localhost:8000

### 브라우저 요구사항
- localStorage API 지원
- HTML5 Drag and Drop API 지원
- CSS Grid 지원
- ES6 문법 지원 (Chrome, Firefox, Safari, Edge 최신 버전)

## 핵심 아키텍처

### 데이터 구조
```javascript
// cards 객체: 전역 상태 관리
cards = {
    'todo': [
        { id: 1234567890, title: "제목", description: "설명" }
    ],
    'in-progress': [],
    'done': []
}
```

### 주요 함수 플로우

#### 카드 생성
```
addCardBtn click → showModal() → 사용자 입력 → saveCard() 
→ cards 배열 추가 → saveCards() (localStorage) → renderAllCards()
```

#### 드래그 앤 드롭
```
handleDragStart (카드 ID, 원본 컬럼 저장)
→ handleDragOver (시각적 피드백)
→ handleDrop (카드 이동, localStorage 저장)
→ handleDragEnd (상태 초기화)
```

#### 데이터 지속성
```
DOMContentLoaded → loadCards() → localStorage 읽기 
→ cards 객체 복원 → renderAllCards()
```

### 이벤트 리스너 등록
`initializeEventListeners()` 함수에서 모든 이벤트 등록:
- 카드 추가 버튼 클릭
- 모달 닫기
- 드래그 앤 드롭 이벤트
- 모달 외부 클릭

## 코딩 규칙

### JavaScript 스타일
- Vanilla JS 사용 (프레임워크 없음)
- ES6+ 문법 활용 (const/let, arrow function, template literal)
- 함수는 단일 책임 원칙 준수
- 카멜케이스 변수명 (`currentColumn`, `cardElement`)
- 명확한 함수명 (동사+명사: `saveCard`, `renderCards`, `updateCardCount`)

### HTML 규칙
- 의미있는 HTML 태그 사용
- data-* 속성으로 메타데이터 저장 (`data-status`, `data-card-id`)
- 한글 UI 텍스트 사용

### CSS 규칙
- 클래스 기반 스타일 (ID 선택자 최소화)
- 케밥케이스 클래스명 (`add-card-btn`, `card-list`)
- 모바일 우선 반응형 디자인
- CSS Grid 레이아웃 사용
- 애니메이션은 `transition` 또는 `@keyframes` 활용

### 보안
- XSS 방지: `textContent` 사용 (innerHTML 지양)
- 사용자 입력은 `.trim()` 처리
- 백엔드 연동 시: Prepared Statements, CSRF 토큰, HTTPS 필수

## 일반적인 작업

### 새 기능 추가
1. `script.js`에 함수 작성
2. 필요 시 `initializeEventListeners()`에 이벤트 추가
3. `style.css`에 스타일 정의
4. localStorage 관련 작업 시 `saveCards()` 호출 필수

### 카드 데이터 구조 변경
1. `script.js`의 카드 객체 구조 수정
2. `createCardElement()` 렌더링 로직 업데이트
3. `saveCard()` 생성 로직 업데이트
4. 기존 localStorage 데이터 마이그레이션 고려

### 새 컬럼 추가
1. `index.html`에 `.column` 구조 추가
2. `cards` 객체에 새 상태 추가 (예: `'review': []`)
3. CSS Grid 조정 (`grid-template-columns`)
4. localStorage 키 변경 시 마이그레이션 필요

### 백엔드 API 연동 준비
1. `DATABASE_DESIGN.md` 참고하여 스키마 생성
2. RESTful API 엔드포인트 구현 (`TRD.md` 참고)
3. `script.js`의 `saveCards()` → API 호출로 변경
4. `loadCards()` → API GET 요청으로 변경
5. 에러 핸들링 및 로딩 상태 추가

## 알려진 제한사항
- localStorage 용량 제한 (보통 5-10MB)
- 한 브라우저에서만 데이터 유지 (다른 디바이스 동기화 불가)
- 다중 사용자 협업 미지원
- 카드 순서 정렬 기능 없음 (드래그 앤 드롭만 가능)
- 오프라인 전용 (백엔드 없음)

## 향후 로드맵
자세한 내용은 `TASKS.md` 참고:
- **Phase 1 개선**: ESC 키 지원, 접근성 개선, 애니메이션 추가
- **Phase 2**: 백엔드 API, 사용자 인증, 데이터베이스 연동
- **Phase 3**: 다중 사용자 협업, 실시간 동기화
- **Phase 4**: 고급 기능 (태그, 마감일, 첨부파일, 알림)

## 디버깅

### 데이터 확인
```javascript
// 브라우저 콘솔에서 실행
localStorage.getItem('kanban-cards')  // 저장된 데이터 확인
JSON.parse(localStorage.getItem('kanban-cards'))  // 파싱된 데이터
```

### 데이터 초기화
```javascript
localStorage.removeItem('kanban-cards')
location.reload()
```

### 일반적인 문제
- **카드가 사라짐**: localStorage 확인, 브라우저 시크릿 모드인지 확인
- **드래그가 안됨**: 브라우저 Drag and Drop API 지원 확인
- **스타일 안보임**: 파일 경로 확인, 브라우저 캐시 클리어

## 문서 참고
- 제품 기획: `PRD.md`
- 기술 스펙: `TRD.md`
- 사용자 플로우: `USER_FLOW.md`
- DB 설계: `DATABASE_DESIGN.md`
- 디자인 가이드: `DESIGN_SYSTEM.md`
- 작업 목록: `TASKS.md`
