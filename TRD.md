# TRD (Technical Requirements Document)

## 기술 스택

### 현재 구현 (Phase 2 완료)
- **Frontend**: Vanilla JavaScript (ES6+), HTML5, CSS3
- **Backend**: Supabase (BaaS - Backend as a Service)
- **Database**: PostgreSQL (Supabase 제공)
- **Authentication**: Supabase Auth (Email, Google OAuth, GitHub OAuth)
- **API**: Supabase JavaScript Client SDK
- **배포**: GitHub Pages
- **CDN**: jsDelivr (Supabase JS SDK)
- **Browser Support**: 최신 Chrome, Firefox, Safari, Edge

## 시스템 아키텍처

### 현재 구조 (Phase 2 구현)
```
GitHub Pages (HTTPS)
│
├── index.html (칸반 보드)
├── auth.html (로그인/회원가입)
├── style.css
├── script.js
├── auth.js
└── config.js (Supabase 설정)
    │
    ↓ Supabase JS SDK
    │
Supabase Cloud
│
├── Authentication
│   ├── Email/Password
│   ├── Google OAuth
│   └── GitHub OAuth
│
├── PostgreSQL Database
│   ├── boards 테이블
│   └── cards 테이블
│
└── Row Level Security (RLS)
    └── 사용자별 데이터 보호
```

## 데이터 구조

### Supabase 데이터베이스 스키마

#### boards 테이블
```sql
CREATE TABLE boards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) NOT NULL,
    title VARCHAR(255) NOT NULL DEFAULT 'My Kanban Board',
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

#### cards 테이블
```sql
CREATE TABLE cards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    board_id UUID REFERENCES boards(id) NOT NULL,
    title VARCHAR(500) NOT NULL,
    description TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'todo',
    position INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

### 클라이언트 측 데이터 구조
```javascript
// 로컬 상태 (script.js)
cards = {
    'todo': [
        {
            id: 'uuid-v4',
            title: "카드 제목",
            description: "카드 설명"
        }
    ],
    'in-progress': [],
    'done': []
}
```

## 주요 기능 구현

### 1. 카드 생성 플로우
1. 사용자가 "카드 추가" 버튼 클릭
2. 모달 표시 및 포커스
3. 제목 입력 (필수), 설명 입력 (선택)
4. 저장 시 유효성 검증 (제목 비어있지 않은지)
5. cards 객체에 추가
6. localStorage 저장
7. UI 렌더링

### 2. 드래그 앤 드롭 구현
- **Drag Start**: 드래그 시작 시 카드 ID와 원본 컬럼 정보 저장
- **Drag Over**: 드롭 가능 영역 시각적 표시
- **Drop**: 카드 데이터 이동 및 저장
- **Drag End**: 드래그 상태 초기화

### 3. 데이터 동기화
- 모든 변경사항 즉시 localStorage에 저장
- 페이지 로드 시 localStorage에서 데이터 복원
- JSON 직렬화/역직렬화

## 성능 요구사항
- 페이지 초기 로딩: 1초 이내
- 카드 생성/이동: 100ms 이내 UI 반영
- 드래그 앤 드롭: 부드러운 애니메이션 (60fps)

## 브라우저 호환성
- localStorage API 지원 필수
- HTML5 Drag and Drop API 지원 필수
- CSS Grid 지원 필수
- ES6 문법 지원 필수

## 보안 고려사항

### 현재 (Phase 1)
- XSS 방지: textContent 사용으로 스크립트 주입 방지
- 사용자 입력 trim() 처리

### 향후 백엔드 연동 시 (Phase 2)
- HTTPS 통신 필수
- SQL Injection 방지 (Prepared Statements)
- CSRF 토큰
- Rate Limiting
- 입력 데이터 검증 (프론트엔드 + 백엔드)

## 에러 핸들링
- localStorage 실패 시 alert로 사용자에게 알림
- 빈 제목 입력 시 경고 메시지
- 카드 삭제 시 확인 다이얼로그

## 확장성 고려사항
- 컬럼 ID를 하드코딩하지 않고 data-attribute로 관리
- 카드 렌더링 함수 분리로 재사용성 확보
- 이벤트 위임 패턴으로 성능 최적화
- 모듈화 가능한 함수 구조
