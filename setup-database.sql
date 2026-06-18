-- 칸반 보드 데이터베이스 설정
-- Supabase SQL Editor에서 순서대로 실행하세요

-- ============================================
-- 1단계: UUID 확장 활성화
-- ============================================
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================
-- 2단계: 테이블 생성
-- ============================================

-- boards 테이블 생성
CREATE TABLE IF NOT EXISTS boards (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    title VARCHAR(255) NOT NULL DEFAULT 'My Kanban Board',
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- cards 테이블 생성
CREATE TABLE IF NOT EXISTS cards (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    board_id UUID REFERENCES boards(id) ON DELETE CASCADE NOT NULL,
    title VARCHAR(500) NOT NULL,
    description TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in-progress', 'done')),
    position INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- board_members 테이블 생성 (보드 공유 기능)
CREATE TABLE IF NOT EXISTS board_members (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    board_id UUID REFERENCES boards(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'viewer' CHECK (role IN ('owner', 'editor', 'viewer')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    UNIQUE(board_id, user_id)
);

-- activity_logs 테이블 생성 (활동 로그)
CREATE TABLE IF NOT EXISTS activity_logs (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    board_id UUID REFERENCES boards(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    action_type VARCHAR(20) NOT NULL CHECK (action_type IN ('create', 'update', 'delete', 'move', 'share')),
    entity_type VARCHAR(20) NOT NULL CHECK (entity_type IN ('card', 'board', 'member')),
    entity_id UUID,
    details JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- ============================================
-- 3단계: 인덱스 생성 (성능 최적화)
-- ============================================
CREATE INDEX IF NOT EXISTS idx_boards_user_id ON boards(user_id);
CREATE INDEX IF NOT EXISTS idx_cards_board_id ON cards(board_id);
CREATE INDEX IF NOT EXISTS idx_cards_board_status ON cards(board_id, status);
CREATE INDEX IF NOT EXISTS idx_cards_position ON cards(board_id, status, position);
CREATE INDEX IF NOT EXISTS idx_board_members_board_id ON board_members(board_id);
CREATE INDEX IF NOT EXISTS idx_board_members_user_id ON board_members(user_id);
CREATE INDEX IF NOT EXISTS idx_activity_logs_board_id ON activity_logs(board_id);
CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at ON activity_logs(created_at DESC);

-- ============================================
-- 4단계: updated_at 자동 업데이트 함수
-- ============================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = TIMEZONE('utc'::text, NOW());
    RETURN NEW;
END;
$$ language 'plpgsql';

-- ============================================
-- 5단계: updated_at 트리거 설정
-- ============================================
DROP TRIGGER IF EXISTS update_boards_updated_at ON boards;
CREATE TRIGGER update_boards_updated_at
    BEFORE UPDATE ON boards
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_cards_updated_at ON cards;
CREATE TRIGGER update_cards_updated_at
    BEFORE UPDATE ON cards
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- board_members는 updated_at 없음 (필요시 추가)
-- activity_logs는 updated_at 없음 (로그는 수정되지 않음)

-- ============================================
-- 6단계: Row Level Security (RLS) 활성화
-- ============================================
ALTER TABLE boards ENABLE ROW LEVEL SECURITY;
ALTER TABLE cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE board_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;

-- ============================================
-- 7단계: RLS 정책 설정 (boards)
-- ============================================

-- 기존 정책 삭제 (있다면)
DROP POLICY IF EXISTS "Users can view their own boards" ON boards;
DROP POLICY IF EXISTS "Users can create their own boards" ON boards;
DROP POLICY IF EXISTS "Users can update their own boards" ON boards;
DROP POLICY IF EXISTS "Users can delete their own boards" ON boards;

-- boards 정책: 사용자는 자신의 보드 또는 공유된 보드를 볼 수 있음
CREATE POLICY "Users can view their own boards"
    ON boards FOR SELECT
    USING (
        auth.uid() = user_id
        OR EXISTS (
            SELECT 1 FROM board_members
            WHERE board_members.board_id = boards.id
            AND board_members.user_id = auth.uid()
        )
    );

-- boards 정책: 사용자는 자신의 보드를 생성할 수 있음
CREATE POLICY "Users can create their own boards"
    ON boards FOR INSERT
    WITH CHECK (auth.uid() = user_id);

-- boards 정책: 사용자는 자신의 보드 또는 editor 권한이 있는 보드를 수정할 수 있음
CREATE POLICY "Users can update their own boards"
    ON boards FOR UPDATE
    USING (
        auth.uid() = user_id
        OR EXISTS (
            SELECT 1 FROM board_members
            WHERE board_members.board_id = boards.id
            AND board_members.user_id = auth.uid()
            AND board_members.role IN ('owner', 'editor')
        )
    );

-- boards 정책: 사용자는 자신의 보드를 삭제할 수 있음
CREATE POLICY "Users can delete their own boards"
    ON boards FOR DELETE
    USING (auth.uid() = user_id);

-- ============================================
-- 8단계: RLS 정책 설정 (cards)
-- ============================================

-- 기존 정책 삭제 (있다면)
DROP POLICY IF EXISTS "Users can view cards in their boards" ON cards;
DROP POLICY IF EXISTS "Users can create cards in their boards" ON cards;
DROP POLICY IF EXISTS "Users can update cards in their boards" ON cards;
DROP POLICY IF EXISTS "Users can delete cards in their boards" ON cards;

-- cards 정책: 사용자는 자신의 보드 또는 공유된 보드의 카드를 볼 수 있음
CREATE POLICY "Users can view cards in their boards"
    ON cards FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM boards
            WHERE boards.id = cards.board_id
            AND (
                boards.user_id = auth.uid()
                OR EXISTS (
                    SELECT 1 FROM board_members
                    WHERE board_members.board_id = boards.id
                    AND board_members.user_id = auth.uid()
                )
            )
        )
    );

-- cards 정책: editor 이상 권한이 있으면 카드를 생성할 수 있음
CREATE POLICY "Users can create cards in their boards"
    ON cards FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM boards
            WHERE boards.id = cards.board_id
            AND (
                boards.user_id = auth.uid()
                OR EXISTS (
                    SELECT 1 FROM board_members
                    WHERE board_members.board_id = boards.id
                    AND board_members.user_id = auth.uid()
                    AND board_members.role IN ('owner', 'editor')
                )
            )
        )
    );

-- cards 정책: editor 이상 권한이 있으면 카드를 수정할 수 있음
CREATE POLICY "Users can update cards in their boards"
    ON cards FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM boards
            WHERE boards.id = cards.board_id
            AND (
                boards.user_id = auth.uid()
                OR EXISTS (
                    SELECT 1 FROM board_members
                    WHERE board_members.board_id = boards.id
                    AND board_members.user_id = auth.uid()
                    AND board_members.role IN ('owner', 'editor')
                )
            )
        )
    );

-- cards 정책: editor 이상 권한이 있으면 카드를 삭제할 수 있음
CREATE POLICY "Users can delete cards in their boards"
    ON cards FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM boards
            WHERE boards.id = cards.board_id
            AND (
                boards.user_id = auth.uid()
                OR EXISTS (
                    SELECT 1 FROM board_members
                    WHERE board_members.board_id = boards.id
                    AND board_members.user_id = auth.uid()
                    AND board_members.role IN ('owner', 'editor')
                )
            )
        )
    );

-- ============================================
-- 9단계: RLS 정책 설정 (board_members)
-- ============================================

-- 기존 정책 삭제 (있다면)
DROP POLICY IF EXISTS "Users can view board members" ON board_members;
DROP POLICY IF EXISTS "Board owners can add members" ON board_members;
DROP POLICY IF EXISTS "Board owners can update members" ON board_members;
DROP POLICY IF EXISTS "Board owners can remove members" ON board_members;

-- board_members 정책: 보드 멤버는 같은 보드의 다른 멤버를 볼 수 있음
CREATE POLICY "Users can view board members"
    ON board_members FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM boards
            WHERE boards.id = board_members.board_id
            AND (
                boards.user_id = auth.uid()
                OR EXISTS (
                    SELECT 1 FROM board_members bm
                    WHERE bm.board_id = boards.id
                    AND bm.user_id = auth.uid()
                )
            )
        )
    );

-- board_members 정책: 보드 소유자만 멤버를 추가할 수 있음
CREATE POLICY "Board owners can add members"
    ON board_members FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM boards
            WHERE boards.id = board_members.board_id
            AND boards.user_id = auth.uid()
        )
    );

-- board_members 정책: 보드 소유자만 멤버 권한을 수정할 수 있음
CREATE POLICY "Board owners can update members"
    ON board_members FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM boards
            WHERE boards.id = board_members.board_id
            AND boards.user_id = auth.uid()
        )
    );

-- board_members 정책: 보드 소유자만 멤버를 제거할 수 있음
CREATE POLICY "Board owners can remove members"
    ON board_members FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM boards
            WHERE boards.id = board_members.board_id
            AND boards.user_id = auth.uid()
        )
    );

-- ============================================
-- 10단계: RLS 정책 설정 (activity_logs)
-- ============================================

-- 기존 정책 삭제 (있다면)
DROP POLICY IF EXISTS "Users can view activity logs" ON activity_logs;
DROP POLICY IF EXISTS "Users can create activity logs" ON activity_logs;

-- activity_logs 정책: 보드 멤버는 활동 로그를 볼 수 있음
CREATE POLICY "Users can view activity logs"
    ON activity_logs FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM boards
            WHERE boards.id = activity_logs.board_id
            AND (
                boards.user_id = auth.uid()
                OR EXISTS (
                    SELECT 1 FROM board_members
                    WHERE board_members.board_id = boards.id
                    AND board_members.user_id = auth.uid()
                )
            )
        )
    );

-- activity_logs 정책: 보드에 접근 권한이 있는 사용자는 로그를 생성할 수 있음
CREATE POLICY "Users can create activity logs"
    ON activity_logs FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM boards
            WHERE boards.id = activity_logs.board_id
            AND (
                boards.user_id = auth.uid()
                OR EXISTS (
                    SELECT 1 FROM board_members
                    WHERE board_members.board_id = boards.id
                    AND board_members.user_id = auth.uid()
                )
            )
        )
    );

-- ============================================
-- 11단계: 사용자 생성 시 기본 보드 자동 생성
-- ============================================

-- 기존 함수 및 트리거 삭제 (있다면)
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user();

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
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user();

-- ============================================
-- 완료!
-- ============================================
-- 이제 Table Editor에서 boards와 cards 테이블을 확인할 수 있습니다.
