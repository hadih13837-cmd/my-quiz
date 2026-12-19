/* ============================================================
   auth.js — احراز هویت با Supabase
   ============================================================ */

let currentUser = null;

async function initAuthUI() {
  const client = initSupabase();
  if (!client) {
    showAuthScreen();
    return;
  }

  /* بررسی نشست فعلی */
  const { data: { session } } = await client.auth.getSession();
  if (session && session.user) {
    currentUser = session.user;
    hideAuthScreen();
    onUserLoggedIn(currentUser);
  } else {
    showAuthScreen();
  }
}

function showAuthScreen() {
  const s = document.getElementById('authScreen');
  const app = document.getElementById('appShell');
  if (s) s.classList.remove('hidden');
  if (app) app.classList.add('hidden');
}

function hideAuthScreen() {
  const s = document.getElementById('authScreen');
  const app = document.getElementById('appShell');
  if (s) s.classList.add('hidden');
  if (app) app.classList.remove('hidden');
}

function switchAuthTab(tab) {
  const loginTab = document.getElementById('authLoginTab');
  const regTab = document.getElementById('authRegisterTab');
  const loginForm = document.getElementById('authLoginForm');
  const regForm = document.getElementById('authRegisterForm');
  if (!loginTab) return;
  loginTab.classList.toggle('active', tab === 'login');
  regTab.classList.toggle('active', tab === 'register');
  loginForm.classList.toggle('hidden', tab !== 'login');
  regForm.classList.toggle('hidden', tab !== 'register');
  const err = document.getElementById('authError');
  if (err) err.classList.add('hidden');
}

function authError(msg) {
  const err = document.getElementById('authError');
  if (err) { err.textContent = msg; err.classList.remove('hidden'); }
}

async function doLogin() {
  const client = initSupabase();
  if (!client) return authError('اتصال به سرور برقرار نیست');

  const email = document.getElementById('loginEmail')?.value.trim();
  const password = document.getElementById('loginPassword')?.value;

  if (!email || !password) return authError('لطفاً ایمیل و رمز عبور را وارد کنید');

  try {
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;

    currentUser = data.user;
    hideAuthScreen();
    onUserLoggedIn(currentUser);
    showToast('خوش آمدید!', 'fa-circle-check');
  } catch (e) {
    authError(e.message || 'خطا در ورود');
  }
}

async function doRegister() {
  const client = initSupabase();
  if (!client) return authError('اتصال به سرور برقرار نیست');

  const name = document.getElementById('regName')?.value.trim();
  const email = document.getElementById('regEmail')?.value.trim();
  const password = document.getElementById('regPassword')?.value;

  if (!name) return authError('لطفاً نام خود را وارد کنید');
  if (!email) return authError('لطفاً ایمیل را وارد کنید');
  if (!password || password.length < 6) return authError('رمز عبور باید حداقل ۶ کاراکتر باشد');

  try {
    const { data, error } = await client.auth.signUp({
      email,
      password,
      options: { data: { full_name: name } }
    });
    if (error) throw error;

    currentUser = data.user;
    hideAuthScreen();
    onUserLoggedIn(currentUser);
    showToast('حساب ساخته شد!', 'fa-circle-check');
  } catch (e) {
    authError(e.message || 'خطا در ثبت‌نام');
  }
}

async function doLogout() {
  const client = initSupabase();
  if (!client) return;
  try {
    await client.auth.signOut();
    currentUser = null;
    showAuthScreen();
    showToast('از حساب خارج شدید', 'fa-right-from-bracket');
  } catch (e) {
    showToast('خطا در خروج', 'fa-triangle-exclamation');
  }
}

function onUserLoggedIn(user) {
  /* نمایش ایمیل در پروفایل */
  const emailEl = document.getElementById('userEmailLabel');
  if (emailEl && user.email) {
    emailEl.textContent = user.email;
  }

  /* بارگذاری آزمون‌های کاربر از سرور */
  if (typeof loadUserExamsFromServer === 'function') {
    loadUserExamsFromServer().then(() => {
      const hash = window.location.hash.replace('#', '') || 'exams';
      navigateMain(hash === 'examDetail' ? 'exams' : hash, false);
      renderFormsList();
      renderExamsList();
      setTimeout(() => {
        updateIndicator('mainDock', 'mainIndicator');
        updateIndicator('examDock', 'examIndicator');
      }, 120);
    });
  } else {
    const hash = window.location.hash.replace('#', '') || 'exams';
    navigateMain(hash === 'examDetail' ? 'exams' : hash, false);
    renderFormsList();
    renderExamsList();
  }
}