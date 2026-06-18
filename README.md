# 칸반 보드 (Kanban Board)

작업을 효율적으로 관리하는 칸반 보드 애플리케이션입니다.

## 🚀 주요 기능

- ✅ **사용자 인증**
  - 이메일 회원가입/로그인
  - Google OAuth 로그인
  - GitHub OAuth 로그인
  
- 📋 **칸반 보드**
  - To Do, In Progress, Done 3개 컬럼
  - 드래그 앤 드롭으로 카드 이동
  - 카드 생성, 수정, 삭제
  
- 🔒 **데이터 보안**
  - Supabase를 통한 사용자별 데이터 분리
  - Row Level Security (RLS) 적용
  
- 📱 **반응형 디자인**
  - 데스크톱, 태블릿, 모바일 최적화

## 🛠️ 기술 스택

- **Frontend**: Vanilla JavaScript, HTML5, CSS3
- **Backend**: Supabase (PostgreSQL, Authentication)
- **배포**: GitHub Pages
- **인증**: Supabase Auth (Email, Google OAuth, GitHub OAuth)

## 📦 설치 및 실행

### 1. 저장소 클론

\`\`\`bash
git clone <repository-url>
cd kanba
\`\`\`

### 2. Supabase 설정

\`SUPABASE.md\` 파일을 참고하여 Supabase 프로젝트를 설정합니다.

### 3. 로컬 서버 실행

\`\`\`bash
python3 -m http.server 8001
\`\`\`

브라우저에서 http://localhost:8001 접속

## 🌐 GitHub Pages 배포

### 1. GitHub 저장소 생성 및 푸시

\`\`\`bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin <your-repo-url>
git push -u origin main
\`\`\`

### 2. GitHub Pages 활성화

1. GitHub 저장소 > **Settings** > **Pages**
2. **Source**: Deploy from a branch
3. **Branch**: gh-pages 선택, / (root) 선택
4. **Save** 클릭

### 3. OAuth Redirect URI 업데이트

배포 후 Supabase와 OAuth 제공자에서 Redirect URI를 업데이트해야 합니다:

**Supabase**
- Authentication > URL Configuration
- Site URL: \`https://your-username.github.io/kanba\`

**Google Cloud Console**
- Authorized redirect URIs에 추가:
  \`\`\`
  https://kmrpixvqrmbitdweqpmx.supabase.co/auth/v1/callback
  \`\`\`

**GitHub OAuth App**
- Authorization callback URL:
  \`\`\`
  https://kmrpixvqrmbitdweqpmx.supabase.co/auth/v1/callback
  \`\`\`

## 📚 문서

- [PRD.md](PRD.md) - 제품 요구사항 문서
- [TRD.md](TRD.md) - 기술 요구사항 문서
- [USER_FLOW.md](USER_FLOW.md) - 사용자 플로우
- [DATABASE_DESIGN.md](DATABASE_DESIGN.md) - 데이터베이스 설계
- [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) - 디자인 시스템
- [SUPABASE.md](SUPABASE.md) - Supabase 설정 가이드
- [TASKS.md](TASKS.md) - 작업 목록 및 로드맵
- [CLAUDE.md](CLAUDE.md) - Claude Code 가이드

## 🧪 테스트

브라우저에서 `test.html` 페이지를 열어 유닛 테스트를 실행할 수 있습니다.

\`\`\`
http://localhost:8001/test.html
\`\`\`

## 🔐 보안

- **절대 private key를 코드에 포함하지 마세요**
- Supabase anon key는 공개 가능 (RLS로 보호됨)
- Row Level Security (RLS) 정책 필수 설정
- HTTPS 사용 (GitHub Pages는 자동 지원)

## 📝 라이선스

MIT License

## 👤 작성자

taqz915

## 🤝 기여

Issues와 Pull Requests를 환영합니다!
