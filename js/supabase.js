/* Nazrato cloud adapter — Supabase JS v2 */
(function () {
  const cfg = window.NAZRATO_SUPABASE || {};
  const configured = /^https:\/\/.+\.supabase\.co$/.test(cfg.url || '') &&
    cfg.anonKey && !String(cfg.anonKey).includes('YOUR_');
  let client = null;
  let user = null;

  function gate(message, localAllowed = true) {
    document.body.classList.add('cloud-locked');
    let el = document.getElementById('cloudGate');
    if (!el) {
      el = document.createElement('section');
      el.id = 'cloudGate';
      el.className = 'cloud-gate';
      document.body.appendChild(el);
    }
    el.innerHTML = `
      <div class="cloud-gate-card">
        <div class="cloud-brand"><i class="fa-solid fa-cloud-arrow-up"></i></div>
        <h1>نظراتو آنلاین</h1>
        <p class="cloud-message">${message}</p>
        ${configured ? `
          <form id="cloudLoginForm" class="cloud-login-form">
            <label>ایمیل مدیر</label><input id="cloudEmail" type="email" autocomplete="username" required placeholder="ایمیل حساب مدیر">
            <label>رمز عبور</label><input id="cloudPassword" type="password" autocomplete="current-password" required placeholder="رمز عبور">
            <button type="submit" class="cloud-primary">ورود به پنل مدیریت</button>
          </form>
        ` : ''}
        <div id="cloudGateError" class="cloud-error" role="alert"></div>
        ${localAllowed ? '<button id="cloudLocalBtn" class="cloud-secondary">ادامه در حالت محلی (بدون همگام‌سازی)</button>' : ''}
        <small>برای ورود آنلاین، حساب مدیر را در بخش Authentication پروژه Supabase ایجاد کنید.</small>
      </div>`;
    if (configured) {
      el.querySelector('#cloudLoginForm').addEventListener('submit', async e => {
        e.preventDefault();
        const btn = el.querySelector('.cloud-primary');
        btn.disabled = true; btn.textContent = 'در حال ورود…';
        const { data, error } = await client.auth.signInWithPassword({
          email: el.querySelector('#cloudEmail').value.trim(),
          password: el.querySelector('#cloudPassword').value
        });
        if (error) {
          el.querySelector('#cloudGateError').textContent = 'ورود ناموفق بود: ' + error.message;
          btn.disabled = false; btn.textContent = 'ورود به پنل مدیریت';
          return;
        }
        user = data.user;
        try {
          await hydrateAdmin();
          unlockAdmin();
          if (typeof renderExamsList === 'function') renderExamsList();
        } catch (loadError) {
          el.querySelector('#cloudGateError').textContent = 'ورود انجام شد، اما دریافت آزمون‌ها ناموفق بود: ' + loadError.message;
          btn.disabled = false; btn.textContent = 'تلاش دوباره';
        }
      });
    }
    if (localAllowed) el.querySelector('#cloudLocalBtn').addEventListener('click', () => {
      window.NazratoCloud.localMode = true;
      unlockAdmin();
    });
  }

  function unlockAdmin() {
    document.body.classList.remove('cloud-locked');
    const gateEl = document.getElementById('cloudGate');
    if (gateEl) gateEl.remove();
    let bar = document.getElementById('cloudAccountBar');
    if (!bar) {
      bar = document.createElement('div'); bar.id = 'cloudAccountBar'; bar.className = 'cloud-account-bar';
      document.body.appendChild(bar);
    }
    bar.innerHTML = window.NazratoCloud.localMode
      ? '<span><i class="fa-solid fa-hard-drive"></i> حالت محلی</span>'
      : `<span><i class="fa-solid fa-cloud-check"></i> همگام‌سازی آنلاین فعال</span><button id="cloudLogout">خروج</button>`;
    const logout = bar.querySelector('#cloudLogout');
    if (logout) logout.addEventListener('click', async () => {
      await client.auth.signOut(); user = null; gate('برای مدیریت آزمون‌ها وارد حساب مدیر شوید.', false);
    });
  }

  function examPayload(exam) {
    const copy = JSON.parse(JSON.stringify(exam || {}));
    delete copy.responses;
    return copy;
  }

  async function saveExam(exam) {
    if (!client || !user || !exam?.id) return { error: new Error('حساب مدیر وارد نشده است.') };
    return client.rpc('nazrato_save_exam', {
      p_exam_id: String(exam.id), p_payload: examPayload(exam), p_published: !!exam.published
    });
  }

  async function syncAll(exams) {
    if (!client || !user || window.NazratoCloud.localMode) return;
    for (const exam of (exams || [])) {
      const { error } = await saveExam(exam);
      if (error) console.error('Supabase save exam:', exam.id, error);
    }
  }

  async function hydrateAdmin() {
    const { data, error } = await client.rpc('nazrato_get_my_exams');
    if (error) throw error;
    const remote = (data || []).map(row => ({ ...row.payload, id: row.id, published: row.published, responses: [] }));
    const local = Array.isArray(appData?.exams) ? appData.exams : [];
    const remoteIds = new Set(remote.map(x => String(x.id)));
    const localById = new Map(local.map(x => [String(x.id), x]));
    const legacy = local.filter(x => !remoteIds.has(String(x.id)));
    appData.exams = [...remote, ...legacy];
    // پاسخ‌های قدیمی آزمون‌هایی که قبلاً در ابر وجود داشته‌اند نیز یک‌بار منتقل شوند.
    for (const exam of remote) {
      const old = localById.get(String(exam.id));
      if (old?.responses?.length) {
        const { error: importError } = await client.rpc('nazrato_import_responses', {
          p_exam_id: String(exam.id), p_responses: old.responses
        });
        if (importError) console.warn('مهاجرت پاسخ‌های محلی:', importError);
      }
    }
    for (const exam of legacy) {
      const oldResponses = Array.isArray(exam.responses) ? exam.responses : [];
      const { error: saveError } = await saveExam(exam);
      if (saveError) console.error('مهاجرت آزمون قدیمی:', saveError);
      else if (oldResponses.length) {
        const { error: importError } = await client.rpc('nazrato_import_responses', {
          p_exam_id: String(exam.id), p_responses: oldResponses
        });
        if (importError) console.warn('مهاجرت پاسخ‌های قدیمی:', importError);
      }
    }
    for (const exam of appData.exams) {
      const { data: rows, error: responseError } = await client.rpc('nazrato_get_exam_responses', { p_exam_id: String(exam.id) });
      if (!responseError) exam.responses = (rows || []).map(row => row.response || row);
      else console.warn('دریافت پاسخ‌ها:', responseError);
    }
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(appData)); } catch (_) {}
  }

  function ensureClient() {
    if (!client && configured && window.supabase?.createClient) {
      client = window.supabase.createClient(cfg.url, cfg.anonKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
      });
    }
    return client;
  }

  async function startAdmin() {
    if (!configured || !window.supabase?.createClient) {
      gate('برای فعال‌کردن نسخه آنلاین، ابتدا Project URL و anon key را در فایل <b>js/supabase-config.js</b> وارد کنید. سپس تنظیمات دیتابیس را با فایل <b>supabase/schema.sql</b> اجرا کنید.');
      return false;
    }
    ensureClient();
    const { data, error } = await client.auth.getSession();
    if (error) console.warn(error);
    user = data?.session?.user || null;
    if (!user) {
      gate('برای مشاهده و مدیریت آزمون‌های آنلاین، با حساب مدیر وارد شوید.', false);
      return false;
    }
    try { await hydrateAdmin(); }
    catch (e) { gate('خطا در دریافت اطلاعات از پایگاه داده: ' + e.message, false); return false; }
    unlockAdmin();
    return true;
  }

  async function getExam(id, preview) {
    if (!ensureClient()) throw new Error('اتصال Supabase تنظیم نشده است.');
    if (preview) {
      const { data: mine, error: mineError } = await client.rpc('nazrato_get_my_exams');
      if (!mineError) {
        const found = (mine || []).find(x => String(x.id) === String(id));
        if (found) return { ...found.payload, id: found.id, published: found.published, responses: [] };
      }
      try {
        const cached = sessionStorage.getItem('nazrato_preview_exam_' + id);
        if (cached) return JSON.parse(cached);
      } catch (_) {}
      throw new Error('آزمون برای پیش‌نمایش در حساب مدیر پیدا نشد.');
    }
    const { data, error } = await client.rpc('nazrato_get_public_exam', { p_exam_id: String(id) });
    if (error) throw error;
    if (!data) throw new Error('آزمون یافت نشد یا هنوز منتشر نشده است.');
    return { ...data, id: String(id), published: true, responses: [] };
  }

  async function submitResponse(examId, studentName, answers) {
    if (!ensureClient()) throw new Error('اتصال آنلاین برقرار نیست.');
    const { data, error } = await client.rpc('nazrato_submit_exam_response', {
      p_exam_id: String(examId), p_student_name: studentName || 'ناشناس', p_answers: answers || []
    });
    if (error) throw error;
    return data;
  }

  async function refreshResponses(exam) {
    if (!client || !user || !exam?.id || window.NazratoCloud.localMode) return;
    const { data, error } = await client.rpc('nazrato_get_exam_responses', { p_exam_id: String(exam.id) });
    if (error) throw error;
    exam.responses = (data || []).map(row => row.response || row);
    return exam.responses;
  }

  async function deleteExam(id) {
    if (!client || !user) return { error: new Error('حساب مدیر وارد نشده است.') };
    return client.rpc('nazrato_delete_exam', { p_exam_id: String(id) });
  }

  window.NazratoCloud = {
    configured, localMode: false, startAdmin, syncAll, saveExam, getExam,
    submitResponse, refreshResponses, deleteExam,
    get client() { return client; }, get user() { return user; }
  };
})();
