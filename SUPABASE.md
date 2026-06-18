# Supabase 설정 가이드

칸반 보드 애플리케이션을 위한 Supabase 설정 방법입니다.

## 1. Supabase 프로젝트 생성

### 1.1 계정 생성 및 프로젝트 만들기
1. https://supabase.com 접속
2. "Start your project" 클릭하여 회원가입/로그인
3. "New Project" 클릭
4. 프로젝트 정보 입력:
   - **Name**: kanban-board (또는 원하는 이름)
   - **Database Password**: 강력한 비밀번호 생성 (저장 필수!)
   - **Region**: Northeast Asia (Seoul) 선택 (한국과 가장 가까움)
   - **Pricing Plan**: Free (무료) 선택
5. "Create new project" 클릭 (프로젝트 생성에 1-2분 소요)

### 1.2 API 키 확인
프로젝트가 생성되면:
1. 좌측 사이드바에서 **Settings** (톱니바퀴 아이콘) 클릭
2. **API** 메뉴 선택
3. 다음 정보를 복사하여 저장:
   - **Project URL**: `https://xxxxx.supabase.co`
   - **anon public key**: `eyJhbGc...` (긴 토큰)

## 2. 인증(Authentication) 설정

### 2.1 이메일 인증 활성화
1. 좌측 사이드바에서 **Authentication** 클릭
2. **Providers** 탭 선택
3. **Email** 항목 확인 (기본적으로 활성화되어 있음)
4. 설정:
   - **Enable Email provider**: ON
   - **Confirm email**: ON (이메일 확인 필수)
   - **Secure email change**: ON (이메일 변경 시 확인)

### 2.2 Google OAuth 설정

#### Google Cloud Console 설정
1. https://console.cloud.google.com 접속
2. 프로젝트 선택 또는 신규 생성
3. **APIs & Services** > **Credentials** 이동
4. **+ CREATE CREDENTIALS** > **OAuth client ID** 클릭
5. **Configure consent screen** 클릭 (처음인 경우)
   - User Type: **External** 선택
   - App name: "Kanban Board"
   - User support email: 본인 이메일
   - Developer contact email: 본인 이메일
   - **Save and Continue**
6. **Scopes** 페이지: 그냥 **Save and Continue**
7. **Test users** (선택사항): **Save and Continue**
8. **OAuth client ID** 생성으로 돌아가기:
   - Application type: **Web application**
   - Name: "Kanban Board Web"
   - **Authorized redirect URIs** 추가:
     ```
     https://xxxxx.supabase.co/auth/v1/callback
     ```
     (xxxxx는 본인의 Supabase 프로젝트 ID)
   - **CREATE** 클릭
9. **Client ID**와 **Client Secret** 복사

#### Supabase에 Google OAuth 등록
1. Supabase 대시보드 > **Authentication** > **Providers**
2. **Google** 항목 찾기
3. **Enable** 토글 ON
4. Google Cloud Console에서 복사한 정보 입력:
   - **Client ID**: 붙여넣기
   - **Client Secret**: 붙여넣기
5. **Save** 클릭

### 2.3 GitHub OAuth 설정

#### GitHub OAuth App 생성
1. https://github.com/settings/developers 접속
2. **OAuth Apps** > **New OAuth App** 클릭
3. 정보 입력:
   - **Application name**: Kanban Board
   - **Homepage URL**: `https://본인아이디.github.io/kanban` (GitHub Pages URL)
   - **Authorization callback URL**:
     ```
     https://xxxxx.supabase.co/auth/v1/callback
     ```
     (xxxxx는 본인의 Supabase 프로젝트 ID)
4. **Register application** 클릭
5. **Client ID** 복사
6. **Generate a new client secret** 클릭하여 **Client Secret** 복사

#### Supabase에 GitHub OAuth 등록
1. Supabase 대시보드 > **Authentication** > **Providers**
2. **GitHub** 항목 찾기
3. **Enable** 토글 ON
4. GitHub에서 복사한 정보 입력:
   - **Client ID**: 붙여넣기
   - **Client Secret**: 붙여넣기
5. **Save** 클릭

## 3. 데이터베이스 설정

### 3.1 테이블 생성

#### SQL Editor에서 실행
1. 좌측 사이드바에서 **SQL Editor** 클릭
2. **+ New query** 클릭
3. 먼저 UUID 확장을 활성화합니다:

```sql
-- UUID 확장 활성화 (gen_random_uuid 함수 사용을 위해)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
```

4. **RUN** 버튼을 클릭하여 실행
5. 새로운 쿼리를 열고 (**+ New query**) 아래 SQL을 복사하여 붙여넣기:

```sql
-- boards 테이블 생성
CREATE TABLE boards (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    title VARCHAR(255) NOT NULL DEFAULT 'My Kanban Board',
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- cards 테이블 생성
CREATE TABLE cards (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    board_id UUID REFERENCES boards(id) ON DELETE CASCADE NOT NULL,
    title VARCHAR(500) NOT NULL,
    description TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in-progress', 'done')),
    position INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 인덱스 생성 (성능 최적화)
CREATE INDEX idx_boards_user_id ON boards(user_id);
CREATE INDEX idx_cards_board_id ON cards(board_id);
CREATE INDEX idx_cards_board_status ON cards(board_id, status);
CREATE INDEX idx_cards_position ON cards(board_id, status, position);

-- updated_at 자동 업데이트 함수
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = TIMEZONE('utc'::text, NOW());
    RETURN NEW;
END;
$$ language 'plpgsql';

-- updated_at 트리거 설정
CREATE TRIGGER update_boards_updated_at BEFORE UPDATE ON boards
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_cards_updated_at BEFORE UPDATE ON cards
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
```

6. **RUN** 버튼 클릭하여 실행
7. "Success. No rows returned" 메시지 확인

### 3.2 Row Level Security (RLS) 정책 설정

테이블 보안을 위해 RLS 정책을 설정합니다:

```sql
-- boards 테이블 RLS 활성화
ALTER TABLE boards ENABLE ROW LEVEL SECURITY;

-- cards 테이블 RLS 활성화
ALTER TABLE cards ENABLE ROW LEVEL SECURITY;

-- boards 정책: 사용자는 자신의 보드만 볼 수 있음
CREATE POLICY "Users can view their own boards"
    ON boards FOR SELECT
    USING (auth.uid() = user_id);

-- boards 정책: 사용자는 자신의 보드를 생성할 수 있음
CREATE POLICY "Users can create their own boards"
    ON boards FOR INSERT
    WITH CHECK (auth.uid() = user_id);

-- boards 정책: 사용자는 자신의 보드를 수정할 수 있음
CREATE POLICY "Users can update their own boards"
    ON boards FOR UPDATE
    USING (auth.uid() = user_id);

-- boards 정책: 사용자는 자신의 보드를 삭제할 수 있음
CREATE POLICY "Users can delete their own boards"
    ON boards FOR DELETE
    USING (auth.uid() = user_id);

-- cards 정책: 사용자는 자신의 보드에 속한 카드만 볼 수 있음
CREATE POLICY "Users can view cards in their boards"
    ON cards FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM boards
            WHERE boards.id = cards.board_id
            AND boards.user_id = auth.uid()
        )
    );

-- cards 정책: 사용자는 자신의 보드에 카드를 생성할 수 있음
CREATE POLICY "Users can create cards in their boards"
    ON cards FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM boards
            WHERE boards.id = cards.board_id
            AND boards.user_id = auth.uid()
        )
    );

-- cards 정책: 사용자는 자신의 보드에 속한 카드를 수정할 수 있음
CREATE POLICY "Users can update cards in their boards"
    ON cards FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM boards
            WHERE boards.id = cards.board_id
            AND boards.user_id = auth.uid()
        )
    );

-- cards 정책: 사용자는 자신의 보드에 속한 카드를 삭제할 수 있음
CREATE POLICY "Users can delete cards in their boards"
    ON cards FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM boards
            WHERE boards.id = cards.board_id
            AND boards.user_id = auth.uid()
        )
    );
```

SQL Editor에서 위 쿼리를 실행하여 RLS 정책을 설정합니다.

### 3.3 초기 보드 자동 생성 (선택사항)

사용자가 처음 로그인할 때 기본 보드를 자동 생성하는 함수:

```sql
-- 사용자 생성 시 기본 보드 자동 생성 함수
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
    INSERT INTO public.boards (user_id, title, description)
    VALUES (
        NEW.id,
        'My Kanban Board',
        'Welcome to your personal kanban board!'
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 트리거 생성
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
```

## 4. 환경 변수 설정

### 4.1 `config.js` 파일 생성

프로젝트 루트에 `config.js` 파일 생성:

```javascript
// Supabase 설정
const SUPABASE_CONFIG = {
    url: 'https://xxxxx.supabase.co',  // 본인의 프로젝트 URL
    anonKey: 'eyJhbGc...'                // 본인의 anon key
};
```

⚠️ **중요**: GitHub에 푸시하기 전에 `.gitignore`에 추가하거나, 실제 배포 시에는 환경변수를 사용하세요.

### 4.2 GitHub Pages 배포 시 환경변수

GitHub Actions를 사용할 경우:

1. GitHub 저장소 > **Settings** > **Secrets and variables** > **Actions**
2. **New repository secret** 클릭
3. 추가할 시크릿:
   - Name: `SUPABASE_URL`, Value: `https://xxxxx.supabase.co`
   - Name: `SUPABASE_ANON_KEY`, Value: `eyJhbGc...`

## 5. 테스트

### 5.1 데이터베이스 테스트
1. Supabase 대시보드 > **Table Editor** 클릭
2. `boards`와 `cards` 테이블이 보이는지 확인
3. **Insert row** 버튼으로 테스트 데이터 추가 (선택)

### 5.2 인증 테스트
1. 애플리케이션에서 회원가입/로그인 시도
2. Supabase 대시보드 > **Authentication** > **Users** 에서 사용자 확인
3. Google/GitHub 로그인 버튼 클릭 시 OAuth 플로우 작동 확인

## 6. 문제 해결

### Google OAuth 오류
- **Error: redirect_uri_mismatch**
  - Google Cloud Console에서 Authorized redirect URIs 확인
  - Supabase 프로젝트 URL이 정확한지 확인

### GitHub OAuth 오류
- **Authorization callback URL mismatch**
  - GitHub OAuth App 설정에서 callback URL 확인
  - `https://프로젝트ID.supabase.co/auth/v1/callback` 형식 확인

### RLS 정책 오류
- **permission denied for table**
  - SQL Editor에서 RLS 정책이 올바르게 생성되었는지 확인
  - `auth.uid()`가 올바르게 동작하는지 확인

### CORS 오류
- GitHub Pages에서 Supabase로 요청 시 CORS 오류 발생하지 않음
- 로컬 테스트 시 `file://` 프로토콜 대신 로컬 서버 사용 필수

## 7. 유용한 링크

- [Supabase 공식 문서](https://supabase.com/docs)
- [Supabase Auth 문서](https://supabase.com/docs/guides/auth)
- [Supabase JavaScript Client](https://supabase.com/docs/reference/javascript/introduction)
- [Row Level Security 가이드](https://supabase.com/docs/guides/auth/row-level-security)

## 8. 보안 권장사항

1. **절대 anon key를 직접 코드에 하드코딩하지 마세요**
   - 환경변수 또는 별도 설정 파일 사용
   - `.gitignore`에 설정 파일 추가

2. **RLS 정책을 반드시 설정하세요**
   - RLS 없이는 모든 사용자가 모든 데이터에 접근 가능

3. **이메일 확인을 활성화하세요**
   - 스팸 계정 방지

4. **Rate limiting 고려**
   - Supabase는 기본적으로 rate limiting 제공
   - 필요 시 추가 설정 가능

5. **정기적인 백업**
   - Supabase 대시보드에서 백업 스케줄 설정
