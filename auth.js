// Supabase 클라이언트 초기화
const supabaseClient = (() => {
    try {
        if (!window.supabase) {
            throw new Error('Supabase SDK가 로드되지 않았습니다.');
        }

        const client = window.supabase.createClient(
            SUPABASE_CONFIG.url,
            SUPABASE_CONFIG.anonKey
        );

        console.log('Supabase 클라이언트 초기화 완료');
        return client;
    } catch (error) {
        console.error('Supabase 초기화 오류:', error);
        alert('Supabase 연결에 실패했습니다. 페이지를 새로고침해주세요.');
        return null;
    }
})();

// DOM 요소
const loginForm = document.getElementById('login-form');
const signupForm = document.getElementById('signup-form');
const errorMessage = document.getElementById('error-message');
const successMessage = document.getElementById('success-message');
const loading = document.getElementById('loading');

// 탭 전환
document.querySelectorAll('.auth-tab').forEach(tab => {
    tab.addEventListener('click', () => {
        const targetTab = tab.dataset.tab;

        // 탭 활성화
        document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');

        // 폼 전환
        document.querySelectorAll('.auth-form').forEach(form => form.classList.remove('active'));
        document.getElementById(`${targetTab}-form`).classList.add('active');

        // 메시지 초기화
        hideMessages();
    });
});

// 로그인 처리
loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    console.log('로그인 시도');

    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;

    if (!email || !password) {
        showError('이메일과 비밀번호를 입력해주세요.');
        return;
    }

    hideMessages();
    showLoading();

    try {
        console.log('Supabase 로그인 요청:', email);

        const { data, error } = await supabaseClient.auth.signInWithPassword({
            email: email,
            password: password
        });

        console.log('로그인 응답:', { data, error });

        if (error) throw error;

        hideLoading();
        showSuccess('로그인 성공!');
        setTimeout(() => {
            window.location.href = 'index.html';
        }, 500);

    } catch (error) {
        console.error('로그인 오류:', error);
        hideLoading();
        showError(error.message || '로그인 중 오류가 발생했습니다.');
    }
});

// 회원가입 처리
signupForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    console.log('회원가입 시도');

    const email = document.getElementById('signup-email').value.trim();
    const password = document.getElementById('signup-password').value;
    const passwordConfirm = document.getElementById('signup-password-confirm').value;

    // 유효성 검증
    if (!email || !password || !passwordConfirm) {
        showError('모든 필드를 입력해주세요.');
        return;
    }

    // 비밀번호 확인
    if (password !== passwordConfirm) {
        showError('비밀번호가 일치하지 않습니다.');
        return;
    }

    if (password.length < 6) {
        showError('비밀번호는 최소 6자 이상이어야 합니다.');
        return;
    }

    hideMessages();
    showLoading();

    try {
        console.log('Supabase 회원가입 요청:', email);

        const { data, error } = await supabaseClient.auth.signUp({
            email: email,
            password: password,
            options: {
                emailRedirectTo: window.location.origin + '/index.html'
            }
        });

        console.log('회원가입 응답:', { data, error });

        if (error) throw error;

        hideLoading();

        // Supabase 설정에 따라 이메일 확인이 필요할 수도, 아닐 수도 있음
        if (data.user && data.user.identities && data.user.identities.length === 0) {
            showError('이미 가입된 이메일입니다.');
        } else {
            showSuccess('회원가입 성공! 이메일을 확인하여 인증을 완료해주세요. (이메일 확인이 비활성화된 경우 바로 로그인 가능)');
            // 폼 초기화
            signupForm.reset();
        }

    } catch (error) {
        console.error('회원가입 오류:', error);
        hideLoading();
        showError(error.message || '회원가입 중 오류가 발생했습니다.');
    }
});

// Google 로그인
document.getElementById('google-login').addEventListener('click', async () => {
    console.log('Google 로그인 시도');

    hideMessages();
    showLoading();

    try {
        const { data, error } = await supabaseClient.auth.signInWithOAuth({
            provider: 'google',
            options: {
                redirectTo: `${window.location.origin}${window.location.pathname.replace('auth.html', 'index.html')}`
            }
        });

        console.log('Google OAuth 응답:', { data, error });

        if (error) throw error;

        // OAuth는 자동으로 리디렉트됨
        console.log('Google OAuth 리디렉트 진행 중...');

    } catch (error) {
        console.error('Google 로그인 오류:', error);
        hideLoading();
        showError(error.message || 'Google 로그인 중 오류가 발생했습니다. OAuth 설정을 확인해주세요.');
    }
});

// GitHub 로그인
document.getElementById('github-login').addEventListener('click', async () => {
    console.log('GitHub 로그인 시도');

    hideMessages();
    showLoading();

    try {
        const { data, error } = await supabaseClient.auth.signInWithOAuth({
            provider: 'github',
            options: {
                redirectTo: `${window.location.origin}${window.location.pathname.replace('auth.html', 'index.html')}`
            }
        });

        console.log('GitHub OAuth 응답:', { data, error });

        if (error) throw error;

        // OAuth는 자동으로 리디렉트됨
        console.log('GitHub OAuth 리디렉트 진행 중...');

    } catch (error) {
        console.error('GitHub 로그인 오류:', error);
        hideLoading();
        showError(error.message || 'GitHub 로그인 중 오류가 발생했습니다. OAuth 설정을 확인해주세요.');
    }
});

// 비밀번호 찾기
document.getElementById('forgot-password-link').addEventListener('click', async (e) => {
    e.preventDefault();

    const email = document.getElementById('login-email').value;

    if (!email) {
        showError('이메일을 먼저 입력해주세요.');
        return;
    }

    hideMessages();
    showLoading();

    try {
        const { error } = await supabaseClient.auth.resetPasswordForEmail(email, {
            redirectTo: window.location.origin + '/auth.html'
        });

        if (error) throw error;

        hideLoading();
        showSuccess('비밀번호 재설정 링크가 이메일로 전송되었습니다.');

    } catch (error) {
        hideLoading();
        showError(error.message);
    }
});

// 이미 로그인된 사용자 체크
async function checkAuth() {
    const { data: { user } } = await supabaseClient.auth.getUser();

    if (user) {
        window.location.href = 'index.html';
    }
}

// 페이지 로드 시 인증 상태 확인
checkAuth();

// 유틸리티 함수
function showError(message) {
    errorMessage.textContent = message;
    errorMessage.classList.add('show');
}

function showSuccess(message) {
    successMessage.textContent = message;
    successMessage.classList.add('show');
}

function hideMessages() {
    errorMessage.classList.remove('show');
    successMessage.classList.remove('show');
}

function showLoading() {
    loading.classList.add('show');
    document.querySelectorAll('button').forEach(btn => btn.disabled = true);
}

function hideLoading() {
    loading.classList.remove('show');
    document.querySelectorAll('button').forEach(btn => btn.disabled = false);
}
