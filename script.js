// Supabase 클라이언트 초기화
const supabaseClient = window.supabase.createClient(
    SUPABASE_CONFIG.url,
    SUPABASE_CONFIG.anonKey
);

let currentColumn = null;
let currentUser = null;
let currentBoardId = null;
let currentBoardOwnerId = null;
let currentUserRole = null;
let cards = {
    'todo': [],
    'in-progress': [],
    'done': []
};

document.addEventListener('DOMContentLoaded', async () => {
    await checkAuthAndInit();
});

// 인증 확인 및 초기화
async function checkAuthAndInit() {
    const { data: { user } } = await supabaseClient.auth.getUser();

    if (!user) {
        window.location.href = 'auth.html';
        return;
    }

    currentUser = user;
    document.getElementById('user-email').textContent = user.email;

    // 로그아웃 버튼 이벤트
    document.getElementById('logout-btn').addEventListener('click', logout);

    // 보드 목록 로드
    await loadBoardList();

    // 사용자의 보드 가져오기 또는 생성
    await getOrCreateBoard();

    // 카드 로드
    await loadCardsFromSupabase();

    // 이벤트 리스너 초기화
    initializeEventListeners();

    // 카드 렌더링
    renderAllCards();

    // UI 권한 업데이트
    updateUIPermissions();

    // 공유 멤버 수 업데이트
    await updateShareBadge();
}

// UI 권한 업데이트 (소유자만 특정 버튼 표시)
function updateUIPermissions() {
    const shareBtn = document.getElementById('share-btn');
    const addCardBtns = document.querySelectorAll('.add-card-btn');

    // 공유 버튼: 소유자만 표시
    if (currentUserRole === 'owner') {
        shareBtn.style.display = 'block';
    } else {
        shareBtn.style.display = 'none';
    }

    // 카드 추가 버튼: owner와 editor만 표시
    if (currentUserRole === 'owner' || currentUserRole === 'editor') {
        addCardBtns.forEach(btn => btn.style.display = 'block');
    } else {
        addCardBtns.forEach(btn => btn.style.display = 'none');
    }
}

// 공유 멤버 수 배지 업데이트
async function updateShareBadge() {
    const shareBtn = document.getElementById('share-btn');

    // 기존 배지 제거
    const existingBadge = shareBtn.querySelector('.share-badge');
    if (existingBadge) {
        existingBadge.remove();
    }

    // 소유자가 아니면 배지 표시 안함
    if (currentUserRole !== 'owner') {
        return;
    }

    // 멤버 수 조회
    const { data: members, error } = await supabaseClient
        .from('board_members')
        .select('id')
        .eq('board_id', currentBoardId);

    if (error) {
        console.error('멤버 수 조회 오류:', error);
        return;
    }

    const memberCount = members ? members.length : 0;

    // 멤버가 있으면 배지 표시
    if (memberCount > 0) {
        const badge = document.createElement('span');
        badge.className = 'share-badge';
        badge.textContent = memberCount;
        shareBtn.appendChild(badge);
    }
}

// 로그아웃
async function logout() {
    const { error } = await supabaseClient.auth.signOut();
    if (error) {
        alert('로그아웃 중 오류가 발생했습니다.');
        return;
    }
    window.location.href = 'auth.html';
}

// 보드 목록 로드
async function loadBoardList() {
    const boardSelect = document.getElementById('board-select');
    boardSelect.innerHTML = '<option value="">로딩 중...</option>';

    // 1. 자신이 소유한 보드 조회
    const { data: ownBoards, error: ownError } = await supabaseClient
        .from('boards')
        .select('*')
        .eq('user_id', currentUser.id);

    // 2. 공유받은 보드 조회
    const { data: sharedData, error: sharedError } = await supabaseClient
        .from('board_members')
        .select('board_id, role, boards(id, title, user_id)')
        .eq('user_id', currentUser.id);

    boardSelect.innerHTML = '';

    // 자신의 보드 추가 (그룹 없이)
    if (ownBoards && ownBoards.length > 0) {
        ownBoards.forEach(board => {
            const option = document.createElement('option');
            option.value = board.id;
            option.textContent = board.title;
            option.dataset.ownerid = board.user_id;
            option.dataset.role = 'owner';
            boardSelect.appendChild(option);
        });
    }

    // 공유받은 보드 추가 - 소유자 이메일 표시
    if (sharedData && sharedData.length > 0) {
        // 모든 소유자 ID 수집
        const ownerIds = sharedData.map(item => item.boards.user_id);

        // Edge Function으로 이메일 가져오기
        let emailMap = {};
        try {
            const { data: emailData, error: emailError } = await supabaseClient.functions.invoke('get-user-email', {
                body: { userIds: ownerIds }
            });

            if (emailError) {
                console.error('이메일 조회 오류:', emailError);
            } else if (emailData && emailData.emailMap) {
                emailMap = emailData.emailMap;
            }
        } catch (err) {
            console.error('Edge Function 호출 오류:', err);
        }

        // 공유받은 보드 옵션 추가
        sharedData.forEach(item => {
            const ownerEmail = emailMap[item.boards.user_id] || item.boards.user_id.substring(0, 8) + '...';
            const roleText = item.role === 'editor' ? '편집자' : '뷰어';

            const option = document.createElement('option');
            option.value = item.boards.id;
            option.textContent = `${ownerEmail}의 칸반보드 (${roleText})`;
            option.dataset.ownerid = item.boards.user_id;
            option.dataset.role = item.role;
            boardSelect.appendChild(option);
        });
    }

    // 보드가 하나도 없으면
    if ((!ownBoards || ownBoards.length === 0) && (!sharedData || sharedData.length === 0)) {
        const option = document.createElement('option');
        option.value = '';
        option.textContent = '보드 없음 (자동 생성 중...)';
        boardSelect.appendChild(option);
    }
}

// 보드 전환
async function switchBoard(e) {
    const boardId = e.target.value;
    if (!boardId) return;

    const selectedOption = e.target.options[e.target.selectedIndex];
    currentBoardId = boardId;
    currentBoardOwnerId = selectedOption.dataset.ownerid;
    currentUserRole = selectedOption.dataset.role;

    console.log('보드 전환:', currentBoardId, '역할:', currentUserRole);

    // 카드 다시 로드
    await loadCardsFromSupabase();
    renderAllCards();

    // UI 권한 업데이트
    updateUIPermissions();

    // 공유 멤버 수 업데이트
    await updateShareBadge();
}

// 보드 가져오기 또는 생성
async function getOrCreateBoard() {
    const boardSelect = document.getElementById('board-select');

    // 드롭다운에서 첫 번째 보드 선택
    if (boardSelect.options.length > 0 && boardSelect.options[0].value) {
        const firstOption = boardSelect.options[0];
        currentBoardId = firstOption.value;
        currentBoardOwnerId = firstOption.dataset.ownerid;
        currentUserRole = firstOption.dataset.role;
        boardSelect.value = currentBoardId;
        console.log('첫 번째 보드 선택:', currentBoardId, '역할:', currentUserRole);
        return;
    }

    // 보드가 하나도 없으면 새로 생성
    const { data: newBoard, error: createError } = await supabaseClient
        .from('boards')
        .insert([
            {
                user_id: currentUser.id,
                title: 'My Kanban Board',
                description: 'Welcome to your personal kanban board!'
            }
        ])
        .select()
        .single();

    if (createError) {
        console.error('보드 생성 오류:', createError);
        return;
    }

    currentBoardId = newBoard.id;
    currentBoardOwnerId = newBoard.user_id;
    currentUserRole = 'owner';

    // 보드 목록 다시 로드
    await loadBoardList();
    boardSelect.value = currentBoardId;
}

// 사용자 역할 확인
async function checkUserRole() {
    const { data, error } = await supabaseClient
        .from('board_members')
        .select('role')
        .eq('board_id', currentBoardId)
        .eq('user_id', currentUser.id)
        .single();

    if (error) {
        console.error('역할 조회 오류:', error);
        currentUserRole = 'viewer';
        return;
    }

    currentUserRole = data ? data.role : 'viewer';
}

function initializeEventListeners() {
    const addCardBtns = document.querySelectorAll('.add-card-btn');
    addCardBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            currentColumn = e.target.dataset.column;
            showModal('card-modal');
        });
    });

    // 모달 닫기 버튼
    document.querySelectorAll('.close').forEach(closeBtn => {
        closeBtn.addEventListener('click', (e) => {
            const modalId = e.target.dataset.modal;
            hideModal(modalId);
        });
    });

    document.getElementById('save-card').addEventListener('click', saveCard);

    // 모달 외부 클릭 시 닫기
    window.addEventListener('click', (e) => {
        if (e.target.classList.contains('modal')) {
            hideModal(e.target.id);
        }
    });

    const cardLists = document.querySelectorAll('.card-list');
    cardLists.forEach(list => {
        list.addEventListener('dragover', handleDragOver);
        list.addEventListener('drop', handleDrop);
        list.addEventListener('dragleave', handleDragLeave);
    });

    // 공유 버튼
    document.getElementById('share-btn').addEventListener('click', openShareModal);

    // 활동 로그 버튼
    document.getElementById('activity-btn').addEventListener('click', openActivitySidebar);
    document.getElementById('close-activity').addEventListener('click', closeActivitySidebar);

    // 멤버 초대 버튼
    document.getElementById('invite-member-btn').addEventListener('click', inviteMember);

    // 보드 선택 드롭다운
    document.getElementById('board-select').addEventListener('change', switchBoard);
}

function showModal(modalId) {
    const modal = document.getElementById(modalId);
    modal.classList.add('show');
    if (modalId === 'card-modal') {
        document.getElementById('card-title').value = '';
        document.getElementById('card-description').value = '';
        document.getElementById('card-title').focus();
    }
}

function hideModal(modalId) {
    const modal = document.getElementById(modalId);
    modal.classList.remove('show');
}

async function saveCard() {
    const title = document.getElementById('card-title').value.trim();
    const description = document.getElementById('card-description').value.trim();

    if (!title) {
        alert('카드 제목을 입력해주세요!');
        return;
    }

    // Supabase에 카드 저장
    const { data, error } = await supabaseClient
        .from('cards')
        .insert([
            {
                board_id: currentBoardId,
                title: title,
                description: description,
                status: currentColumn,
                position: cards[currentColumn].length
            }
        ])
        .select()
        .single();

    if (error) {
        console.error('카드 저장 오류:', error);
        alert('카드 저장 중 오류가 발생했습니다.');
        return;
    }

    // 로컬 상태 업데이트
    const card = {
        id: data.id,
        title: data.title,
        description: data.description
    };

    cards[currentColumn].push(card);
    renderAllCards();
    hideModal('card-modal');

    // 활동 로그 기록
    await logActivity('create', 'card', data.id, {
        title: title,
        status: currentColumn
    });
}

function renderAllCards() {
    Object.keys(cards).forEach(status => {
        renderCards(status);
        updateCardCount(status);
    });
}

function renderCards(status) {
    const listId = status === 'in-progress' ? 'in-progress-list' : `${status}-list`;
    const cardList = document.getElementById(listId);
    cardList.innerHTML = '';

    cards[status].forEach(card => {
        const cardElement = createCardElement(card, status);
        cardList.appendChild(cardElement);
    });
}

function createCardElement(card, status) {
    const cardDiv = document.createElement('div');
    cardDiv.className = 'card';
    cardDiv.draggable = true;
    cardDiv.dataset.cardId = card.id;
    cardDiv.dataset.status = status;

    const titleDiv = document.createElement('div');
    titleDiv.className = 'card-title';
    titleDiv.textContent = card.title;

    cardDiv.appendChild(titleDiv);

    if (card.description) {
        const descDiv = document.createElement('div');
        descDiv.className = 'card-description';
        descDiv.textContent = card.description;
        cardDiv.appendChild(descDiv);
    }

    // 삭제 버튼: owner와 editor만 표시
    if (currentUserRole === 'owner' || currentUserRole === 'editor') {
        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'card-delete';
        deleteBtn.textContent = '삭제';
        deleteBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            deleteCard(card.id, status);
        });
        cardDiv.appendChild(deleteBtn);
    }

    // 드래그: owner와 editor만 가능
    if (currentUserRole === 'owner' || currentUserRole === 'editor') {
        cardDiv.draggable = true;
        cardDiv.addEventListener('dragstart', handleDragStart);
        cardDiv.addEventListener('dragend', handleDragEnd);
    } else {
        cardDiv.draggable = false;
    }

    return cardDiv;
}

async function deleteCard(cardId, status) {
    if (!confirm('이 카드를 삭제하시겠습니까?')) {
        return;
    }

    // Supabase에서 카드 삭제
    const { error } = await supabaseClient
        .from('cards')
        .delete()
        .eq('id', cardId);

    if (error) {
        console.error('카드 삭제 오류:', error);
        alert('카드 삭제 중 오류가 발생했습니다.');
        return;
    }

    // 로컬 상태 업데이트
    const deletedCard = cards[status].find(card => card.id === cardId);
    cards[status] = cards[status].filter(card => card.id !== cardId);
    renderAllCards();

    // 활동 로그 기록
    await logActivity('delete', 'card', cardId, {
        title: deletedCard ? deletedCard.title : '삭제된 카드',
        status: status
    });
}

function handleDragStart(e) {
    e.target.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/html', e.target.innerHTML);
    e.dataTransfer.setData('cardId', e.target.dataset.cardId);
    e.dataTransfer.setData('fromStatus', e.target.dataset.status);
}

function handleDragEnd(e) {
    e.target.classList.remove('dragging');

    document.querySelectorAll('.card-list').forEach(list => {
        list.classList.remove('drag-over');
    });
}

function handleDragOver(e) {
    if (e.preventDefault) {
        e.preventDefault();
    }

    e.dataTransfer.dropEffect = 'move';
    e.currentTarget.classList.add('drag-over');

    return false;
}

function handleDragLeave(e) {
    e.currentTarget.classList.remove('drag-over');
}

async function handleDrop(e) {
    if (e.stopPropagation) {
        e.stopPropagation();
    }

    e.preventDefault();

    const cardId = e.dataTransfer.getData('cardId');
    const fromStatus = e.dataTransfer.getData('fromStatus');
    const toStatus = e.currentTarget.closest('.column').dataset.status;

    if (fromStatus !== toStatus) {
        const cardIndex = cards[fromStatus].findIndex(card => card.id === cardId);
        if (cardIndex !== -1) {
            // Supabase에서 카드 상태 업데이트
            const { error } = await supabaseClient
                .from('cards')
                .update({ status: toStatus, position: cards[toStatus].length })
                .eq('id', cardId);

            if (error) {
                console.error('카드 이동 오류:', error);
                alert('카드 이동 중 오류가 발생했습니다.');
                e.currentTarget.classList.remove('drag-over');
                return false;
            }

            // 로컬 상태 업데이트
            const [card] = cards[fromStatus].splice(cardIndex, 1);
            cards[toStatus].push(card);
            renderAllCards();

            // 활동 로그 기록
            await logActivity('move', 'card', cardId, {
                title: card.title,
                from: fromStatus,
                to: toStatus
            });
        }
    }

    e.currentTarget.classList.remove('drag-over');

    return false;
}

function updateCardCount(status) {
    const column = document.querySelector(`.column[data-status="${status}"]`);
    const countElement = column.querySelector('.card-count');
    countElement.textContent = cards[status].length;
}

// Supabase에서 카드 로드
async function loadCardsFromSupabase() {
    if (!currentBoardId) return;

    const { data, error } = await supabaseClient
        .from('cards')
        .select('*')
        .eq('board_id', currentBoardId)
        .order('position', { ascending: true });

    if (error) {
        console.error('카드 로드 오류:', error);
        return;
    }

    // 상태별로 카드 분류
    cards = {
        'todo': [],
        'in-progress': [],
        'done': []
    };

    data.forEach(card => {
        cards[card.status].push({
            id: card.id,
            title: card.title,
            description: card.description
        });
    });
}

// 레거시 함수 (호환성 유지)
function saveCards() {
    // Supabase 사용으로 더이상 localStorage 사용 안함
    console.log('Supabase에 저장됨');
}

function loadCards() {
    // Supabase 사용으로 더이상 localStorage 사용 안함
    console.log('Supabase에서 로드됨');
}

// ============================================
// 보드 공유 기능
// ============================================

// 공유 모달 열기
async function openShareModal() {
    showModal('share-modal');
    await loadBoardMembers();
}

// 보드 멤버 목록 로드
async function loadBoardMembers() {
    const membersList = document.getElementById('members-list');
    membersList.innerHTML = '<p class="loading">멤버 목록을 불러오는 중...</p>';

    // 보드 소유자만 멤버 목록을 볼 수 있음
    if (currentUserRole !== 'owner') {
        membersList.innerHTML = '<p class="error">보드 소유자만 멤버 목록을 볼 수 있습니다.</p>';
        return;
    }

    // 보드 소유자 정보 가져오기
    const { data: ownerData, error: ownerError } = await supabaseClient
        .from('boards')
        .select('user_id')
        .eq('id', currentBoardId)
        .single();

    if (ownerError) {
        membersList.innerHTML = '<p class="error">멤버 목록을 불러올 수 없습니다.</p>';
        return;
    }

    // 멤버 목록 가져오기 (RLS에서 자신의 멤버십만 보이므로 직접 쿼리)
    const { data: members, error } = await supabaseClient
        .from('board_members')
        .select(`
            id,
            user_id,
            role,
            created_at
        `)
        .eq('board_id', currentBoardId);

    if (error) {
        console.error('멤버 조회 오류:', error);
        membersList.innerHTML = '<p class="error">멤버 목록을 불러올 수 없습니다.</p>';
        return;
    }

    // 멤버들의 user_id 수집
    const memberUserIds = members ? members.map(m => m.user_id) : [];
    const allUserIds = [currentBoardOwnerId, ...memberUserIds];

    // Edge Function으로 이메일 가져오기
    let userEmailMap = {};
    try {
        const { data: emailData, error: emailError } = await supabaseClient.functions.invoke('get-user-email', {
            body: { userIds: allUserIds }
        });

        if (emailError) {
            console.error('이메일 조회 오류:', emailError);
        } else if (emailData && emailData.emailMap) {
            userEmailMap = emailData.emailMap;
        }
    } catch (err) {
        console.error('Edge Function 호출 오류:', err);
    }

    // 소유자와 멤버를 합쳐서 표시
    membersList.innerHTML = '';

    // 소유자 표시
    const ownerEmail = currentBoardOwnerId === currentUser.id
        ? currentUser.email
        : (userEmailMap[currentBoardOwnerId] || '보드 소유자');

    const ownerDiv = document.createElement('div');
    ownerDiv.className = 'member-item owner';
    ownerDiv.innerHTML = `
        <div class="member-info">
            <span class="member-email">${ownerEmail}${currentBoardOwnerId === currentUser.id ? ' (나)' : ''}</span>
            <span class="member-role owner-badge">소유자</span>
        </div>
    `;
    membersList.appendChild(ownerDiv);

    // 멤버 목록 표시
    if (members && members.length > 0) {
        for (const member of members) {
            const memberDiv = document.createElement('div');
            memberDiv.className = 'member-item';

            const roleText = member.role === 'editor' ? '편집자' : '뷰어';
            const isCurrentUser = member.user_id === currentUser.id;
            const canRemove = currentBoardOwnerId === currentUser.id && !isCurrentUser;

            // 이메일 가져오기
            const memberEmail = isCurrentUser
                ? currentUser.email
                : (userEmailMap[member.user_id] || member.user_id.substring(0, 8) + '...');

            // 권한 수정 드롭다운 (소유자만 가능, 자신은 제외)
            const roleSelect = currentBoardOwnerId === currentUser.id && !isCurrentUser
                ? `<select class="role-select" data-member-id="${member.id}" data-current-role="${member.role}">
                     <option value="viewer" ${member.role === 'viewer' ? 'selected' : ''}>뷰어</option>
                     <option value="editor" ${member.role === 'editor' ? 'selected' : ''}>편집자</option>
                   </select>`
                : `<span class="member-role ${member.role}">${roleText}</span>`;

            memberDiv.innerHTML = `
                <div class="member-info">
                    <span class="member-email">${memberEmail}${isCurrentUser ? ' (나)' : ''}</span>
                    ${roleSelect}
                </div>
                ${canRemove ? `<button class="remove-member-btn" data-member-id="${member.id}">제거</button>` : ''}
            `;
            membersList.appendChild(memberDiv);

            // 권한 변경 이벤트
            const roleSelectElement = memberDiv.querySelector('.role-select');
            if (roleSelectElement) {
                roleSelectElement.addEventListener('change', async (e) => {
                    await changeMemberRole(member.id, e.target.value, memberEmail);
                });
            }

            // 제거 버튼 이벤트
            if (canRemove) {
                memberDiv.querySelector('.remove-member-btn').addEventListener('click', () => {
                    removeMember(member.id);
                });
            }
        }
    }

    if (members.length === 0) {
        const noMembers = document.createElement('p');
        noMembers.className = 'no-members';
        noMembers.textContent = '아직 초대된 멤버가 없습니다.';
        membersList.appendChild(noMembers);
    }
}

// 멤버 초대
async function inviteMember() {
    const email = document.getElementById('invite-email').value.trim();
    const role = document.getElementById('invite-role').value;

    if (!email) {
        alert('이메일 주소를 입력해주세요.');
        return;
    }

    // 소유자만 멤버를 초대할 수 있음
    if (currentBoardOwnerId !== currentUser.id) {
        alert('보드 소유자만 멤버를 초대할 수 있습니다.');
        return;
    }

    // 자기 자신을 초대하는 경우 방지
    if (email === currentUser.email) {
        alert('자기 자신을 초대할 수 없습니다.');
        return;
    }

    try {
        // Edge Function을 통해 이메일로 사용자 찾기
        const { data, error } = await supabaseClient.functions.invoke('get-user-by-email', {
            body: { email }
        });

        // 에러 처리
        if (error) {
            console.error('사용자 조회 오류:', error);

            // FunctionsHttpError (non-2xx status code) = 사용자 없음
            if (error.message && error.message.includes('non-2xx status code')) {
                alert(`'${email}' 이메일로 가입된 사용자를 찾을 수 없습니다.\n\n해당 이메일로 회원가입을 먼저 해주세요.`);
                return;
            }

            // 기타 에러
            alert('사용자 조회 중 오류가 발생했습니다.\n잠시 후 다시 시도해주세요.');
            return;
        }

        // 데이터 없음
        if (!data) {
            alert(`'${email}' 이메일로 가입된 사용자를 찾을 수 없습니다.\n\n해당 이메일로 회원가입을 먼저 해주세요.`);
            return;
        }

        // 사용자 정보 확인
        if (!data.user) {
            alert(`'${email}' 이메일로 가입된 사용자를 찾을 수 없습니다.\n\n해당 이메일로 회원가입을 먼저 해주세요.`);
            return;
        }

        const userId = data.user.id;

        // 이미 멤버인지 확인
        const { data: existingMember } = await supabaseClient
            .from('board_members')
            .select('id')
            .eq('board_id', currentBoardId)
            .eq('user_id', userId)
            .single();

        if (existingMember) {
            alert('이미 보드에 참여 중인 멤버입니다.');
            return;
        }

        // 멤버 추가
        const { error: insertError } = await supabaseClient
            .from('board_members')
            .insert([{
                board_id: currentBoardId,
                user_id: userId,
                role: role
            }]);

        if (insertError) {
            console.error('멤버 추가 오류:', insertError);
            alert('멤버 초대 중 오류가 발생했습니다.');
            return;
        }

        // 활동 로그 기록
        await logActivity('share', 'member', userId, { email, role });

        // 멤버 목록 새로고침
        await loadBoardMembers();

        // 입력 필드 초기화
        document.getElementById('invite-email').value = '';

        alert(`${email}을(를) ${role === 'editor' ? '편집자' : '뷰어'}로 초대했습니다.`);

        // 공유 멤버 수 업데이트
        await updateShareBadge();
    } catch (err) {
        console.error('멤버 초대 오류:', err);
        alert('멤버 초대 중 예상치 못한 오류가 발생했습니다.');
    }
}

// 멤버 권한 변경
async function changeMemberRole(memberId, newRole, memberEmail) {
    const { error } = await supabaseClient
        .from('board_members')
        .update({ role: newRole })
        .eq('id', memberId);

    if (error) {
        console.error('권한 변경 오류:', error);
        alert('권한 변경 중 오류가 발생했습니다.');
        await loadBoardMembers(); // 원래 상태로 복구
        return;
    }

    // 활동 로그 기록
    await logActivity('update', 'member', memberId, {
        email: memberEmail,
        role: newRole
    });

    // 성공 메시지
    const roleText = newRole === 'editor' ? '편집자' : '뷰어';
    alert(`${memberEmail}님의 권한을 ${roleText}로 변경했습니다.`);
}

// 멤버 제거
async function removeMember(memberId) {
    if (!confirm('이 멤버를 제거하시겠습니까?')) {
        return;
    }

    const { error } = await supabaseClient
        .from('board_members')
        .delete()
        .eq('id', memberId);

    if (error) {
        console.error('멤버 제거 오류:', error);
        alert('멤버 제거 중 오류가 발생했습니다.');
        return;
    }

    await logActivity('delete', 'member', memberId, {});
    await loadBoardMembers();

    // 공유 멤버 수 업데이트
    await updateShareBadge();
}

// ============================================
// 활동 로그 기능
// ============================================

// 활동 로그 사이드바 열기
async function openActivitySidebar() {
    const sidebar = document.getElementById('activity-sidebar');
    sidebar.classList.add('show');
    await loadActivityLogs();
}

// 활동 로그 사이드바 닫기
function closeActivitySidebar() {
    const sidebar = document.getElementById('activity-sidebar');
    sidebar.classList.remove('show');
}

// 활동 로그 로드
async function loadActivityLogs() {
    const activityList = document.getElementById('activity-list');
    activityList.innerHTML = '<p class="loading">활동 로그를 불러오는 중...</p>';

    // 1. 자신이 소유한 보드 ID 가져오기
    const { data: ownBoards } = await supabaseClient
        .from('boards')
        .select('id, title')
        .eq('user_id', currentUser.id);

    // 2. 공유받은 보드 ID 가져오기
    const { data: sharedBoards } = await supabaseClient
        .from('board_members')
        .select('board_id, boards(id, title)')
        .eq('user_id', currentUser.id);

    // 모든 접근 가능한 보드 ID 수집
    const allBoardIds = [];
    const boardTitleMap = {};

    if (ownBoards) {
        ownBoards.forEach(board => {
            allBoardIds.push(board.id);
            boardTitleMap[board.id] = board.title;
        });
    }

    if (sharedBoards) {
        sharedBoards.forEach(item => {
            allBoardIds.push(item.board_id);
            boardTitleMap[item.board_id] = item.boards.title;
        });
    }

    if (allBoardIds.length === 0) {
        activityList.innerHTML = '<p class="no-activity">접근 가능한 보드가 없습니다.</p>';
        return;
    }

    // 3. 모든 보드의 활동 로그 가져오기
    const { data, error } = await supabaseClient
        .from('activity_logs')
        .select('*')
        .in('board_id', allBoardIds)
        .order('created_at', { ascending: false })
        .limit(100);

    if (error) {
        console.error('활동 로그 조회 오류:', error);
        activityList.innerHTML = '<p class="error">활동 로그를 불러올 수 없습니다.</p>';
        return;
    }

    activityList.innerHTML = '';

    if (data && data.length > 0) {
        // 4. 모든 user_id 수집 (활동 로그의 user_id + 초대된 사용자 ID)
        const userIds = new Set();
        data.forEach(log => {
            if (log.user_id) userIds.add(log.user_id);
            // 멤버 초대 시 초대된 사용자 ID
            if (log.entity_type === 'member' && log.entity_id) {
                userIds.add(log.entity_id);
            }
        });

        // 5. Edge Function으로 이메일 가져오기
        let userEmailMap = {};
        if (userIds.size > 0) {
            try {
                const { data: emailData, error: emailError } = await supabaseClient.functions.invoke('get-user-email', {
                    body: { userIds: Array.from(userIds) }
                });

                if (emailError) {
                    console.error('이메일 조회 오류:', emailError);
                } else if (emailData && emailData.emailMap) {
                    userEmailMap = emailData.emailMap;
                }
            } catch (err) {
                console.error('Edge Function 호출 오류:', err);
            }
        }

        // 6. 활동 로그 렌더링
        data.forEach(log => {
            const logDiv = document.createElement('div');
            logDiv.className = 'activity-item';

            const message = formatActivityMessage(log, userEmailMap);
            const timeAgo = getTimeAgo(log.created_at);
            const boardTitle = boardTitleMap[log.board_id] || '알 수 없는 보드';

            // 활동한 사용자 이메일
            const userEmail = userEmailMap[log.user_id] || 'Unknown';

            // 현재 보드가 아닌 경우 보드 이름 표시
            const boardLabel = log.board_id !== currentBoardId
                ? `<span class="board-label">[${boardTitle}]</span> `
                : '';

            logDiv.innerHTML = `
                <div class="activity-icon ${log.action_type}">${getActivityIcon(log.action_type)}</div>
                <div class="activity-content">
                    <p class="activity-message">${boardLabel}<strong>${userEmail}</strong>님이 ${message}</p>
                    <p class="activity-time">${timeAgo}</p>
                </div>
            `;

            activityList.appendChild(logDiv);
        });
    } else {
        activityList.innerHTML = '<p class="no-activity">아직 활동 로그가 없습니다.</p>';
    }
}

// 활동 로그 기록
async function logActivity(actionType, entityType, entityId, details) {
    const { error } = await supabaseClient
        .from('activity_logs')
        .insert([{
            board_id: currentBoardId,
            user_id: currentUser.id,
            action_type: actionType,
            entity_type: entityType,
            entity_id: entityId,
            details: details
        }]);

    if (error) {
        console.error('활동 로그 기록 오류:', error);
    }
}

// 활동 메시지 포맷팅
function formatActivityMessage(log, userEmailMap = {}) {
    const { action_type, entity_type, details } = log;

    if (entity_type === 'card') {
        const title = details?.title || '카드';
        switch (action_type) {
            case 'create':
                return `<strong>${title}</strong> 카드를 생성했습니다.`;
            case 'update':
                return `<strong>${title}</strong> 카드를 수정했습니다.`;
            case 'delete':
                return `<strong>${title}</strong> 카드를 삭제했습니다.`;
            case 'move':
                const fromText = getStatusText(details?.from);
                const toText = getStatusText(details?.to);
                return `<strong>${title}</strong> 카드를 <em>${fromText}</em>에서 <em>${toText}</em>로 이동했습니다.`;
            default:
                return '카드 활동';
        }
    } else if (entity_type === 'member') {
        switch (action_type) {
            case 'share':
                // entity_id가 초대된 사용자 ID
                const invitedUserEmail = userEmailMap[log.entity_id] || details?.email || '멤버';
                const roleText = details?.role === 'editor' ? '편집자' : '뷰어';
                return `<strong>${invitedUserEmail}</strong>님을 ${roleText}로 초대했습니다.`;
            case 'update':
                // entity_id가 권한 변경된 사용자 ID
                const updatedUserEmail = userEmailMap[log.entity_id] || details?.email || '멤버';
                const updatedRoleText = details?.role === 'editor' ? '편집자' : '뷰어';
                return `<strong>${updatedUserEmail}</strong>님의 권한을 ${updatedRoleText}로 변경했습니다.`;
            case 'delete':
                // entity_id가 제거된 사용자 ID
                const removedUserEmail = userEmailMap[log.entity_id] || '멤버';
                return `<strong>${removedUserEmail}</strong>님을 제거했습니다.`;
            default:
                return '멤버 활동';
        }
    } else if (entity_type === 'board') {
        switch (action_type) {
            case 'create':
                return '보드를 생성했습니다.';
            case 'update':
                return '보드를 수정했습니다.';
            default:
                return '보드 활동';
        }
    }

    return '활동';
}

// 상태 텍스트 변환
function getStatusText(status) {
    const statusMap = {
        'todo': 'To Do',
        'in-progress': 'In Progress',
        'done': 'Done'
    };
    return statusMap[status] || status;
}

// 활동 아이콘
function getActivityIcon(actionType) {
    const iconMap = {
        'create': '➕',
        'update': '✏️',
        'delete': '🗑️',
        'move': '↔️',
        'share': '👥'
    };
    return iconMap[actionType] || '📌';
}

// 시간 표시 (몇 분 전, 몇 시간 전)
function getTimeAgo(timestamp) {
    const now = new Date();
    const past = new Date(timestamp);
    const diffMs = now - past;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) {
        return '방금 전';
    } else if (diffMins < 60) {
        return `${diffMins}분 전`;
    } else if (diffHours < 24) {
        return `${diffHours}시간 전`;
    } else if (diffDays < 7) {
        return `${diffDays}일 전`;
    } else {
        return past.toLocaleDateString('ko-KR');
    }
}
