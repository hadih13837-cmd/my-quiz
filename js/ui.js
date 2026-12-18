/* ============================================================
   ui.js — ناوبری، رابط کاربری، شیت‌ها، مودال‌ها
   شامل: navigateMain، آپدیت indicator، renderFormsList،
   بستن شیت‌ها، ذخیره تنظیمات آزمون (با اتصال به سرور)
   ============================================================ */

/* ===== آپدیت نشانگر نوار کناری ===== */
function updateIndicator(dockId, indicatorId) {
  const dock = document.getElementById(dockId);
  const ind = document.getElementById(indicatorId);
  if (!dock || dock.classList.contains('hidden')) return;

  const activeBtn = dock.querySelector('.dock-btn.active');
  if (!activeBtn || !ind) return;

  const dockRect = dock.getBoundingClientRect();
  const btnRect = activeBtn.getBoundingClientRect();

  ind.style.top = (btnRect.top - dockRect.top) + 'px';
  ind.style.left = (btnRect.left - dockRect.left) + 'px';
}

/* ===== ناوبری بین صفحات اصلی ===== */
function navigateMain(page, push = true) {
  if (isStudentView) return;

  const valid = ['profile', 'forms', 'exams', 'campaigns', 'examDetail'];
  if (!valid.includes(page)) page = 'exams';

  /* فعال کردن صفحه */
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const el = document.getElementById('page-' + page);
  if (el) el.classList.add('active');

  currentMain = page;

  /* مخفی/نمایش نوارها */
  const mainDock = document.getElementById('mainDock');
  const examDock = document.getElementById('examDock');
  if (mainDock) mainDock.classList.toggle('hidden', page === 'examDetail');
  if (examDock) examDock.classList.toggle('hidden', page !== 'examDetail');

  /* فعال کردن دکمه نوار اصلی */
  document.querySelectorAll('#mainDock .dock-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.main === page);
  });

  /* رندر صفحه مربوطه */
  if (page === 'exams' && typeof renderExamsList === 'function') renderExamsList();
  if (page === 'forms') renderFormsList();
  if (page === 'examDetail' && typeof renderExamDetail === 'function') renderExamDetail();

  /* تاریخچه */
  if (push) history.pushState({ page }, '', '#' + page);

  /* آپدیت نشانگر و اسکرول */
  setTimeout(() => {
    updateIndicator('mainDock', 'mainIndicator');
    updateIndicator('examDock', 'examIndicator');
  }, 60);

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ===== مدیریت دکمه بازگشت مرورگر ===== */
window.addEventListener('popstate', e => {
  if (isStudentView) {
    if (typeof closeStudentView === 'function') closeStudentView(false);
    return;
  }
  navigateMain(e.state?.page || 'exams', false);
});

/* ===== ریسپانسیو ===== */
window.addEventListener('resize', () => {
  updateIndicator('mainDock', 'mainIndicator');
  updateIndicator('examDock', 'examIndicator');
});

/* ===== رندر لیست نظرسنجی‌ها ===== */
function renderFormsList() {
  const c = document.getElementById('formsList');
  if (!c) return;

  const forms = [
    { title: 'پرسشنامه ثبت‌نام', status: 'منتشر شده', answers: 0, date: '۱۴۰۵/۰۹/۱۹' },
    { title: 'فرم بازخورد', status: 'منتشر شده', answers: 0, date: '۱۴۰۵/۰۹/۱۹' }
  ];

  c.innerHTML = forms.map(f => `
    <div class="list-card">
      <div class="lc-right">
        <div class="lc-title">${escapeHtml(f.title)}</div>
        <div class="lc-date">آخرین ویرایش در ${f.date}</div>
      </div>
      <div class="lc-left">
        <div class="lc-status st-published">${f.status}</div>
        <div class="lc-answers">${toPersian(f.answers)} پاسخ</div>
      </div>
    </div>
  `).join('');
}

/* ===== بستن شیت ===== */
function closeSheet(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('active');
}

/* ===== بستن مودال نتیجه ===== */
function closeResultModal() {
  const el = document.getElementById('resultModal');
  if (el) el.classList.remove('active');
}

/* ============================================================
   ذخیره اطلاعات آزمون (هم در localStorage و هم در سرور)
   ============================================================ */
function saveExamDetail() {
  if (!currentExam) return;

  /* عنوان */
  const titleInput = document.getElementById('detailTitleInput');
  if (titleInput) {
    currentExam.title = titleInput.value.trim() || 'آزمون';
  }

  /* تنظیمات */
  currentExam.settings = currentExam.settings || {};

  const preventBack = document.getElementById('preventBackInput');
  if (preventBack) currentExam.settings.preventBack = preventBack.checked;

  const showScore = document.getElementById('showScoreInput');
  if (showScore) currentExam.settings.showScore = showScore.checked;

  const showName = document.getElementById('showNameInput');
  if (showName) currentExam.settings.showName = showName.checked;

  const hideIntro = document.getElementById('hideIntroInput');
  if (hideIntro) currentExam.settings.hideIntro = hideIntro.checked;

  const maxAttempts = document.getElementById('maxAttemptsInput');
  if (maxAttempts) {
    currentExam.settings.maxAttempts =
      parseInt(faNumToEn(maxAttempts.value)) || 1;
  }

  const randomize = document.getElementById('randomizeInput');
  if (randomize) currentExam.settings.randomize = randomize.checked;

  const conditional = document.getElementById('conditionalInput');
  if (conditional) currentExam.settings.conditional = conditional.checked;

  const introEditor = document.getElementById('introTextEditor');
  if (introEditor) {
    currentExam.introText = sanitizeHtml(introEditor.innerHTML);
  }

  if (detailBgData) currentExam.bg = detailBgData;

  /* زمان‌بندی */
  if (currentExam.settings.timing === 'total') {
    const tt = document.getElementById('totalTimeInput');
    if (tt) {
      const v = parseInt(faNumToEn(tt.value));
      if (v) {
        currentExam.settings.totalTime = v;
        currentExam.duration = v;
      }
    }
  } else if (currentExam.settings.timing === 'none') {
    currentExam.duration = 0;
  }

  currentExam.updatedAt = new Date().toLocaleDateString('fa-IR');

  /* ذخیره محلی */
  saveData();
  if (typeof renderExamDetail === 'function') renderExamDetail();
  clearDirty();
  showToast('تنظیمات ذخیره شد', 'fa-circle-check');

  /* ذخیره در سرور (غیرهمگام) */
  if (typeof saveExamToServer === 'function') {
    saveExamToServer(currentExam)
      .then(ok => {
        if (ok) console.log('آزمون در سرور ذخیره شد');
        else console.warn('ذخیره در سرور ناموفق بود');
      })
      .catch(e => console.warn('خطا در ذخیره در سرور:', e));
  }
}

/* ===== آپلود تصویر پس‌زمینه آزمون ===== */
document.addEventListener('DOMContentLoaded', () => {
  const bgInput = document.getElementById('detailBgInput');
  if (bgInput) {
    bgInput.addEventListener('change', function (e) {
      const f = e.target.files[0];
      if (!f) return;

      const r = new FileReader();
      r.onload = async ev => {
        detailBgData = ev.target.result;
        if (currentExam) {
          currentExam.bg = detailBgData;
          if (typeof updateBgPreviewBox === 'function') {
            updateBgPreviewBox(detailBgData);
          }
          markDirty();

          /* آپلود تصویر به سرور (اگر تابع موجود بود) */
          if (typeof uploadImageToServer === 'function') {
            try {
              const url = await uploadImageToServer(f, 'backgrounds');
              if (url) {
                currentExam.bg = url;
                detailBgData = url;
                saveData();
                if (typeof updateBgPreviewBox === 'function') {
                  updateBgPreviewBox(url);
                }
                showToast('تصویر پس‌زمینه در سرور ذخیره شد', 'fa-cloud-upload-alt');
              }
            } catch (err) {
              console.warn('خطا در آپلود تصویر:', err);
            }
          }
        }
      };
      r.readAsDataURL(f);
    });
  }

  /* شمارنده عنوان */
  const titleInput = document.getElementById('detailTitleInput');
  if (titleInput) {
    titleInput.addEventListener('input', function (e) {
      const counter = document.getElementById('titleCounter');
      if (counter) {
        counter.textContent = toPersian(e.target.value.length) + '/۲۰۰۰';
      }
      markDirty();
    });
  }
});