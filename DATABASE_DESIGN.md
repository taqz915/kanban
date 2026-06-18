# DATABASE DESIGN

## 개요
현재 칸반 보드는 localStorage를 사용하지만, 향후 MySQL 또는 PostgreSQL과 같은 관계형 데이터베이스 연동을 위한 스키마 설계입니다.

## 데이터베이스 선택 옵션

### MySQL 8.0+
- 널리 사용되는 오픈소스 RDBMS
- 우수한 성능과 안정성
- 풍부한 생태계 및 커뮤니티 지원

### PostgreSQL 13+
- 고급 기능 지원 (JSON, 배열 타입 등)
- ACID 완벽 준수
- 복잡한 쿼리 및 데이터 무결성에 강점

## ERD (Entity Relationship Diagram)

```
┌─────────────────┐       ┌─────────────────┐       ┌─────────────────┐
│     users       │       │     boards      │       │     cards       │
├─────────────────┤       ├─────────────────┤       ├─────────────────┤
│ id (PK)         │───┐   │ id (PK)         │───┐   │ id (PK)         │
│ email           │   └──<│ user_id (FK)    │   └──<│ board_id (FK)   │
│ username        │       │ title           │       │ title           │
│ password_hash   │       │ description     │       │ description     │
│ created_at      │       │ created_at      │       │ status          │
│ updated_at      │       │ updated_at      │       │ position        │
│                 │       │                 │       │ created_at      │
│                 │       │                 │       │ updated_at      │
└─────────────────┘       └─────────────────┘       └─────────────────┘
                                                              │
                          ┌─────────────────┐                │
                          │   card_labels   │                │
                          ├─────────────────┤                │
                          │ id (PK)         │                │
                          │ card_id (FK)    │<───────────────┘
                          │ label_name      │
                          │ color           │
                          │ created_at      │
                          └─────────────────┘
```

## 테이블 스키마

### 1. users (사용자)
사용자 계정 정보를 관리합니다.

```sql
CREATE TABLE users (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    email VARCHAR(255) UNIQUE NOT NULL,
    username VARCHAR(100) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_email (email)
);
```

**컬럼 설명:**
- `id`: 사용자 고유 식별자
- `email`: 로그인 및 식별용 이메일 (중복 불가)
- `username`: 화면에 표시될 사용자 이름
- `password_hash`: bcrypt 또는 argon2로 해시된 비밀번호
- `created_at`: 계정 생성 시간
- `updated_at`: 계정 정보 마지막 수정 시간

### 2. boards (보드)
각 사용자가 여러 개의 칸반 보드를 가질 수 있습니다.

```sql
CREATE TABLE boards (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_id (user_id)
);
```

**컬럼 설명:**
- `id`: 보드 고유 식별자
- `user_id`: 보드 소유자 (users 테이블 참조)
- `title`: 보드 제목 (예: "프로젝트 A", "개인 작업")
- `description`: 보드 설명 (선택)
- `created_at`: 보드 생성 시간
- `updated_at`: 보드 마지막 수정 시간

**비즈니스 로직:**
- 현재 단계에서는 사용자당 하나의 기본 보드만 사용
- Phase 3에서 다중 보드 기능 지원

### 3. cards (카드)
칸반 보드의 개별 작업 카드입니다.

```sql
CREATE TABLE cards (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    board_id BIGINT NOT NULL,
    title VARCHAR(500) NOT NULL,
    description TEXT,
    status ENUM('todo', 'in-progress', 'done') NOT NULL DEFAULT 'todo',
    position INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (board_id) REFERENCES boards(id) ON DELETE CASCADE,
    INDEX idx_board_status (board_id, status),
    INDEX idx_board_position (board_id, status, position)
);
```

**컬럼 설명:**
- `id`: 카드 고유 식별자
- `board_id`: 소속 보드 (boards 테이블 참조)
- `title`: 카드 제목
- `description`: 카드 상세 설명
- `status`: 카드 상태 ('todo', 'in-progress', 'done')
- `position`: 같은 컬럼 내에서의 카드 순서 (드래그 앤 드롭 순서 유지)
- `created_at`: 카드 생성 시간
- `updated_at`: 카드 마지막 수정 시간

### 4. card_labels (카드 레이블) - 향후 확장
카드에 태그/레이블을 추가하는 기능입니다.

```sql
CREATE TABLE card_labels (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    card_id BIGINT NOT NULL,
    label_name VARCHAR(100) NOT NULL,
    color VARCHAR(7) DEFAULT '#667eea',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (card_id) REFERENCES cards(id) ON DELETE CASCADE,
    INDEX idx_card_id (card_id)
);
```

**컬럼 설명:**
- `id`: 레이블 고유 식별자
- `card_id`: 레이블이 속한 카드 (cards 테이블 참조)
- `label_name`: 레이블 이름 (예: "긴급", "버그", "기능")
- `color`: 레이블 색상 (HEX 코드)
- `created_at`: 레이블 생성 시간

## PostgreSQL 전용 기능 활용 (선택사항)

PostgreSQL을 사용할 경우 추가 기능을 활용할 수 있습니다:

### JSON 타입 활용
```sql
-- cards 테이블에 metadata 컬럼 추가
ALTER TABLE cards ADD COLUMN metadata JSONB;

-- 예시: 체크리스트, 첨부파일 정보 등을 JSON으로 저장
-- {"checklist": ["항목1", "항목2"], "attachments": [{"name": "file.pdf", "url": "..."}]}
```

### 배열 타입 활용
```sql
-- 간단한 태그를 배열로 저장
ALTER TABLE cards ADD COLUMN tags TEXT[];
```

## 인덱스 전략

### 조회 성능 최적화
```sql
-- 사용자별 보드 조회
CREATE INDEX idx_user_id ON boards(user_id);

-- 보드별 카드 조회 (상태별)
CREATE INDEX idx_board_status ON cards(board_id, status);

-- 카드 정렬 (같은 컬럼 내 position으로 정렬)
CREATE INDEX idx_board_position ON cards(board_id, status, position);

-- 이메일 로그인 조회
CREATE INDEX idx_email ON users(email);
```

## 데이터 무결성 규칙

### CASCADE 삭제
- 사용자 삭제 시 → 해당 사용자의 모든 보드 삭제
- 보드 삭제 시 → 해당 보드의 모든 카드 삭제
- 카드 삭제 시 → 해당 카드의 모든 레이블 삭제

### NOT NULL 제약
- 필수 데이터: title, email, status 등
- 선택 데이터: description, metadata 등

## 샘플 데이터

```sql
-- 사용자 생성
INSERT INTO users (email, username, password_hash) 
VALUES ('user@example.com', 'John Doe', '$2b$10$...');

-- 보드 생성
INSERT INTO boards (user_id, title, description) 
VALUES (1, 'My Kanban Board', 'Main project board');

-- 카드 생성
INSERT INTO cards (board_id, title, description, status, position) 
VALUES 
(1, 'Setup project', 'Initialize repository', 'done', 1),
(1, 'Design database', 'Create ERD', 'in-progress', 1),
(1, 'Implement API', 'RESTful endpoints', 'todo', 1);
```

## 주요 쿼리

### 보드의 모든 카드 조회 (상태별 그룹화)
```sql
SELECT status, 
       JSON_ARRAYAGG(
           JSON_OBJECT(
               'id', id,
               'title', title,
               'description', description,
               'position', position
           ) ORDER BY position
       ) as cards
FROM cards
WHERE board_id = ?
GROUP BY status;
```

### 카드 상태 변경
```sql
UPDATE cards 
SET status = ?, updated_at = CURRENT_TIMESTAMP 
WHERE id = ?;
```

### 카드 순서 변경
```sql
-- 같은 컬럼 내에서 카드를 특정 위치로 이동
UPDATE cards 
SET position = ? 
WHERE id = ?;

-- 다른 카드들의 position 재조정
UPDATE cards 
SET position = position + 1 
WHERE board_id = ? AND status = ? AND position >= ?;
```

## 마이그레이션 전략

### Phase 1 → Phase 2 전환
1. localStorage 데이터를 JSON으로 Export
2. 데이터베이스 스키마 생성
3. Export한 데이터를 데이터베이스로 Import
4. 프론트엔드 API 호출로 변경
5. localStorage는 오프라인 캐시로 활용 가능

### 데이터 백업 및 복구
```sql
-- 백업
mysqldump -u username -p database_name > backup.sql

-- 복구
mysql -u username -p database_name < backup.sql
```

## 성능 고려사항

### 읽기 최적화
- 자주 조회되는 컬럼에 인덱스 설정
- 보드 단위로 캐싱 (Redis 활용 가능)
- 페이지네이션 (카드 수가 많을 경우)

### 쓰기 최적화
- Bulk Insert 활용 (여러 카드 한 번에 생성)
- 불필요한 인덱스 최소화
- 트랜잭션 적절히 활용

## 확장 가능성

### Phase 3: 협업 기능
```sql
-- 보드 멤버 테이블
CREATE TABLE board_members (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    board_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    role ENUM('owner', 'editor', 'viewer') DEFAULT 'viewer',
    FOREIGN KEY (board_id) REFERENCES boards(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY unique_board_member (board_id, user_id)
);

-- 카드 담당자 테이블
CREATE TABLE card_assignees (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    card_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    FOREIGN KEY (card_id) REFERENCES cards(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 카드 댓글 테이블
CREATE TABLE card_comments (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    card_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    comment TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (card_id) REFERENCES cards(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
```

### Phase 4: 알림 및 활동 로그
```sql
-- 활동 로그 테이블
CREATE TABLE activity_logs (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    board_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    action_type ENUM('create', 'update', 'delete', 'move') NOT NULL,
    entity_type ENUM('card', 'board', 'comment') NOT NULL,
    entity_id BIGINT NOT NULL,
    details JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (board_id) REFERENCES boards(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
```
