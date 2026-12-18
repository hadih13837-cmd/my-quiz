/* ============================================================
   ui.js — ناوبری، رابط کاربری، شیت‌ها، مودال‌ها
   شامل: navigateMain، آپدیت indicator، renderFormsList،
   بستن شیت‌ها، ریسپانسیو، ذخیره تنظیمات با اتصال به سرور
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

  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const el = document.getElementById('page-' + page);
  if (el) el.classList.add('active');

  currentMain = page;

  const mainDock = document.getElementById('mainDock');
  const examDock = document.getElementById('examDock');
  if (mainDock) mainDock.classList.toggle('hidden', page === 'examDetail');
  if (examDock) examDock.classList.toggle('hidden', page !== 'examDetail');

  document.querySelectorAll('#mainDock .dock-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.main === page);
  });

  if (page === 'exams' && typeof renderExamsList === 'function') renderExamsList();
  if (page === 'forms') renderFormsList();
  if (page === 'examDetail' && typeof renderExamDetail === 'function') renderExamDetail();

  if (push) history.pushState({ page }, '', '#' + page);

  setTimeout(() => {
    updateIndicator('mainDock', 'mainIndicator');
    updateIndicator('examDock', 'examIndicator');
  }, 60);

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

window.addEventListener('popstate', e => {
  if (isStudentView) {
    if (typeof closeStudentView === 'function') closeStudentView(false);
    return;
  }
  navigateMain(e.state?.page || 'exams', false);
});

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

/* ===== ذخیره اطلاعات آزمون (با اتصال به سرور) ===== */
function saveExamDetail() {
  if (!currentExam) return;

  const titleInput = document.getElementById('detailTitleInput');
  if (titleInput) {
    currentExam.title = titleInput.value.trim() || 'آزمون';
  }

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

  /* ۱. ذخیره در localStorage */
  saveData();

  /* ۲. ذخیره در سرور Supabase */
  if (typeof saveExamToServer === 'function') {
    saveExamToServer(currentExam).then(ok => {
      if (ok) {
        console.log('✅ آزمون در سرور ذخیره شد');
      } else {
        console.warn('⚠️ ذخیره در سرور ناموفق بود (فقط محلی ذخیره شد)');
      }
    });
  }

  if (typeof renderExamDetail === 'function') renderExamDetail();
  clearDirty();
  showToast('تنظیمات ذخیره شد', 'fa-circle-check');
}

/* ===== آپلود تصویر پس‌زمینه آزمون ===== */
document.addEventListener('DOMContentLoaded', () => {
  const bgInput = document.getElementById('detailBgInput');
  if (bgInput) {
    bgInput.addEventListener('change', function (e) {
      const f = e.target.files[0];
      if (!f) return;

      /* ابتدا آپلود به سرور (اگر ممکن بود) */
      if (typeof uploadImageToServer === 'function') {
        uploadImageToServer(f, 'backgrounds').then(url => {
          if (url) {
            detailBgData = url;
            if (currentExam) {
              currentExam.bg = url;
              if (typeof updateBgPreviewBox === 'function') {
                updateBgPreviewBox(url);
              }
              markDirty();
            }
          } else {
            /* اگر آپلود به سرور ناموفق بود، به base64 برمی‌گردیم */
            const r = new FileReader();
            r.onload = ev => {
              detailBgData = ev.target.result;
              if (currentExam) {
                currentExam.bg = detailBgData;
                if (typeof updateBgPreviewBox === 'function') {
                  updateBgPreviewBox(detailBgData);
                }
                markDirty();
              }
            };
            r.readAsDataURL(f);
          }
        });
      } else {
        /* حالت محلی */
        const r = new FileReader();
        r.onload = ev => {
          detailBgData = ev.target.result;
          if (currentExam) {
            currentExam.bg = detailBgData;
            if (typeof updateBgPreviewBox === 'function') {
              updateBgPreviewBox(detailBgData);
            }
            markDirty();
          }
        };
        r.readAsDataURL(f);
      }
    });
  }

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