/* ============================================================
   exams.js — مدیریت آزمون‌ها
   شامل: لیست آزمون‌ها، ویزارد ساخت، باز کردن جزئیات،
   عملیات آزمون (پیش‌نمایش، لینک، حذف، انتشار، کپی)
   ============================================================ */

/* ===== رندر لیست آزمون‌ها ===== */
function renderExamsList() {
  const c = document.getElementById('examsList');
  if (!c) return;

  if (!appData.exams || appData.exams.length === 0) {
    c.className = '';
    c.innerHTML = `
      <div class="illus-card">
        <div class="illus"><i class="fa-regular fa-id-card"></i></div>
        <p>هنوز آزمونی نساخته‌اید. روی دکمه «آزمون جدید» بزنید تا اولین آزمون را بسازید.</p>
      </div>
    `;
    return;
  }

  c.className = 'list-grid';
  c.innerHTML = appData.exams.slice().reverse().map(ex => {
    const st = ex.status || 'editing';
    const stCls =
      st === 'published' ? 'st-published' :
      st === 'editing'   ? 'st-editing'   : 'st-done';
    const stLabel =
      st === 'published' ? 'منتشر شده' :
      st === 'editing'   ? 'در حال ویرایش' : 'به اتمام رسیده';

    return `
      <div class="list-card" onclick="openExamDetail('${ex.id}')">
        <div class="lc-right">
          <div class="lc-title">${escapeHtml(ex.title || 'آزمون بدون عنوان')}</div>
          <div class="lc-date">
            آخرین ویرایش در ${escapeHtml(ex.updatedAt || ex.createdAt || '')}
          </div>
        </div>
        <div class="lc-left">
          <div class="lc-status ${stCls}">${stLabel}</div>
          <div class="lc-answers">${toPersian((ex.responses || []).length)} پاسخ</div>
        </div>
      </div>
    `;
  }).join('');
}

/* ===== باز کردن جزئیات آزمون ===== */
function openExamDetail(id) {
  const ex = appData.exams.find(e => e.id === id);
  if (!ex) return;

  currentExam = ex;
  preQuestions = ex.preQuestions || [];
  mainQuestions = ex.mainQuestions || [];
  detailBgData = ex.bg || '';
  clearDirty();

  navigateMain('examDetail');
  if (typeof switchExamTab === 'function') switchExamTab('questions');
}

/* ===== تغییر تب در جزئیات آزمون ===== */
function switchExamTab(tab) {
  currentExamTab = tab;

  const qTab = document.getElementById('detailQuestionsTab');
  const sTab = document.getElementById('detailSettingsTab');
  const rTab = document.getElementById('detailResultsTab');

  if (qTab) qTab.classList.toggle('hidden', tab !== 'questions');
  if (sTab) sTab.classList.toggle('hidden', tab !== 'settings');
  if (rTab) rTab.classList.toggle('hidden', tab !== 'results');

  document.querySelectorAll('#examDock .dock-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.etab === tab);
  });

  if (typeof renderExamDetail === 'function') renderExamDetail();
  if (tab === 'results' && currentExam && window.NazratoCloud && !window.NazratoCloud.localMode) {
    window.NazratoCloud.refreshResponses(currentExam)
      .then(() => { if (typeof renderExamResults === 'function') renderExamResults(); })
      .catch(error => console.warn('به‌روزرسانی پاسخ‌ها ناموفق بود:', error));
  }

  setTimeout(() => updateIndicator('examDock', 'examIndicator'), 60);
}

/* ============================================================
   عملیات‌های آزمون
   ============================================================ */
async function detailAction(action) {
  if (!currentExam) return;

  /* --- پیش‌نمایش در صفحه مستقل --- */
  if (action === 'preview') {
    /* ذخیره آزمون در sessionStorage برای انتقال به تب جدید */
    try {
      sessionStorage.setItem(
        'nazrato_preview_exam_' + currentExam.id,
        JSON.stringify(currentExam)
      );
    } catch (e) {
      console.warn('sessionStorage پر است:', e);
    }

    const base = window.location.href.split('?')[0].split('#')[0];
    const baseDir = base.substring(0, base.lastIndexOf('/') + 1);
    const url = `${baseDir}pages/exam.html?exam=${encodeURIComponent(currentExam.id)}&preview=true`;

    // پنجره را پیش از درخواست شبکه باز می‌کنیم تا مسدودکننده popup مانع نشود.
    const w = window.open('about:blank', '_blank');
    if (!w) {
      showToast('مرورگر پنجره جدید را مسدود کرد. لطفاً اجازه بدهید.', 'fa-triangle-exclamation');
      return;
    }
    if (window.NazratoCloud && !window.NazratoCloud.localMode) {
      const saved = await window.NazratoCloud.saveExam(currentExam);
      if (saved?.error) { w.close(); showToast('ذخیره آنلاین پیش‌نمایش ناموفق بود', 'fa-triangle-exclamation'); return; }
    }
    w.location.href = url;
    showToast('صفحه پیش‌نمایش در تب جدید باز شد', 'fa-up-right-from-square');
  }

  /* --- دریافت لینک آزمون --- */
  else if (action === 'link') {
    if (!currentExam.published) {
      showToast('ابتدا آزمون را منتشر کنید.', 'fa-triangle-exclamation');
      return;
    }
    const base = window.location.href.split('?')[0].split('#')[0];
    const baseDir = base.substring(0, base.lastIndexOf('/') + 1);
    const url = `${baseDir}pages/exam.html?exam=${encodeURIComponent(currentExam.id)}`;
    copyText(url);
    showToast('لینک آزمون کپی شد', 'fa-link');
  }

  /* --- گزارش --- */
  else if (action === 'report') {
    if (typeof exportReport === 'function') exportReport(currentExam);
  }

  /* --- حذف --- */
  else if (action === 'delete') {
    showGraphicModal(
      'warn',
      'حذف آزمون',
      'آیا از حذف این آزمون مطمئن هستید؟ این عمل قابل بازگشت نیست.',
      async () => {
        if (window.NazratoCloud && !window.NazratoCloud.localMode) {
          const deletion = await window.NazratoCloud.deleteExam(currentExam.id);
          if (deletion?.error) { showToast('حذف آنلاین آزمون ناموفق بود', 'fa-triangle-exclamation'); return; }
        }
        appData.exams = appData.exams.filter(e => e.id !== currentExam.id);
        saveData();
        currentExam = null;
        closeGraphicModal();
        navigateMain('exams');
        showToast('آزمون حذف شد', 'fa-trash-can');
      }
    );
  }

  /* --- انتشار / لغو انتشار --- */
  else if (action === 'publish') {
    if (currentExam.published) {
      currentExam.published = false;
      currentExam.status = 'editing';
      saveData();
      if (window.NazratoCloud && !window.NazratoCloud.localMode) {
        const result = await window.NazratoCloud.saveExam(currentExam);
        if (result?.error) { showToast('ذخیره وضعیت انتشار ناموفق بود', 'fa-triangle-exclamation'); return; }
      }
      if (typeof renderExamDetail === 'function') renderExamDetail();
      showToast('انتشار لغو شد', 'fa-ban');
    } else {
      currentExam.published = true;
      currentExam.status = 'published';
      saveData();
      if (window.NazratoCloud && !window.NazratoCloud.localMode) {
        const result = await window.NazratoCloud.saveExam(currentExam);
        if (result?.error) { currentExam.published = false; currentExam.status = 'editing'; saveData(); showToast('انتشار آنلاین ناموفق بود', 'fa-triangle-exclamation'); return; }
      }
      if (typeof renderExamDetail === 'function') renderExamDetail();
      showToast('آزمون منتشر شد', 'fa-upload');
    }
    renderExamsList();
  }

  /* --- کپی آزمون --- */
  else if (action === 'copy') {
    const cp = JSON.parse(JSON.stringify(currentExam));
    cp.id = 'ex_' + Date.now();
    cp.title = (cp.title || 'آزمون') + ' (کپی)';
    cp.responses = [];
    cp.published = false;
    cp.status = 'editing';
    appData.exams.push(cp);
    saveData();
    openExamDetail(cp.id);
    showToast('کپی شد', 'fa-clone');
  }
}

/* ============================================================
   ویزارد ساخت آزمون جدید
   ============================================================ */

function openWizard() {
  wizardStep = 1;
  wizardData = {
    mode: 'raw',
    title: '',
    bg: '',
    limits: 'none',
    auth: 'none',
    thresholds: [
      { max: 1, text: 'نمره کمتر از ۱' },
      { max: 1, text: 'نمره بیشتر از ۱' }
    ],
    media: '',
    intro: '',
    hideIntro: false,
    startISO: '',
    endISO: '',
    startTime: '',
    endTime: '',
    preventBack: false,
    showScore: true,
    randomize: false,
    maxAttempts: 1,
    timing: 'none',
    totalTime: 20,
    perQuestion: 60
  };
  renderWizard();
  const ov = document.getElementById('wizardOverlay');
  if (ov) ov.classList.add('active');
}

function requestCloseWizard() {
  if (
    wizardStep === 1 &&
    !document.getElementById('wTitle')?.value.trim() &&
    !wizardData.bg &&
    !wizardData.media
  ) {
    closeWizard();
    return;
  }
  const m = document.getElementById('abandonModal');
  if (m) m.classList.add('active');
}

function closeAbandonModal() {
  const m = document.getElementById('abandonModal');
  if (m) m.classList.remove('active');
}

function confirmAbandon() {
  closeAbandonModal();
  closeWizard();
}

function closeWizard() {
  const ov = document.getElementById('wizardOverlay');
  if (ov) ov.classList.remove('active');
}

function wizardNext() {
  if (wizardStep === 1) {
    const t = document.getElementById('wTitle')?.value.trim() || '';
    wizardData.title = t;
    if (!t) {
      showToast('عنوان آزمون را وارد کنید', 'fa-triangle-exclamation');
      return;
    }
  }
  if (wizardStep === 3) {
    wizardData.intro = document.getElementById('wIntroEditor')?.innerHTML || '';
  }
  if (wizardStep === 4) {
    finishWizard();
    return;
  }
  wizardStep++;
  renderWizard();
}

function wizardPrev() {
  if (wizardStep > 1) {
    wizardStep--;
    renderWizard();
  }
}

function renderWizard() {
  const label = document.getElementById('wizardStepLabel');
  if (label) {
    label.textContent =
      `مرحله ${toPersian(wizardStep)} از ۴ · ` +
      ['شروع', 'تنظیمات', 'زمان‌بندی', 'رفتار آزمون'][wizardStep - 1];
  }

  const prevBtn = document.getElementById('wizardPrevBtn');
  if (prevBtn) prevBtn.style.display = wizardStep > 1 ? 'block' : 'none';

  const body = document.getElementById('wizardBody');
  if (!body) return;

  /* --- مرحله ۱ --- */
  if (wizardStep === 1) {
    body.innerHTML = `
      <div class="wizard-tabs">
        <button class="${wizardData.mode === 'raw' ? 'active' : ''}"
                onclick="wizardData.mode='raw';renderWizard()">ساخت آزمون خام</button>
        <button class="${wizardData.mode === 'ai' ? 'active' : ''}"
                onclick="wizardData.mode='ai';renderWizard()">ساخت با هوش مصنوعی</button>
      </div>

      <div class="field-label">عنوان آزمون</div>
      <div class="field-box">
        <input type="text" id="wTitle"
               value="${escapeHtml(wizardData.title)}"
               placeholder="عنوان را وارد کنید"
               onkeydown="if(event.key==='Enter')wizardNext()">
      </div>

      <button class="wizard-next" onclick="wizardNext()">ساخت آزمون</button>

      <div class="big-title" style="font-size:1rem;margin-top:14px">قالب‌های آماده</div>
      <div class="wizard-tpl"
           onclick="wizardData.title='پرسشنامه خودشناسی چهار بعدی';renderWizard()">
        پرسشنامه خودشناسی چهار بعدی
      </div>
    `;
  }

  /* --- مرحله ۲ --- */
  else if (wizardStep === 2) {
    body.innerHTML = `
      <div class="field-label">تصویر پس‌زمینه</div>
      <div class="media-upload" id="wBgBox"
           onclick="document.getElementById('wBgInput').click()">
        <div class="m-title">تصویر پس‌زمینه</div>
        <p>تصویر انتخاب‌شده در پس‌زمینه آزمون نمایش داده می‌شود.</p>
        <p style="font-weight:700;color:#444">
          برای انتخاب کلیک کنید یا تصویر را اینجا رها کنید
        </p>
        <input type="file" id="wBgInput" accept="image/*"
               style="display:none" onchange="wizardBgUpload(event)">
      </div>

      <div class="field-label">محدودیت ورود پاسخ‌دهندگان</div>
      <div class="wizard-pill-group">
        <button class="wizard-pill ${wizardData.limits === 'none' ? 'active' : ''}"
                onclick="wizardData.limits='none';renderWizard()">بدون محدودیت</button>
        <button class="wizard-pill ${wizardData.limits === 'email' ? 'active' : ''}"
                onclick="wizardData.limits='email';renderWizard()">فقط ایمیل</button>
        <button class="wizard-pill ${wizardData.limits === 'mobile' ? 'active' : ''}"
                onclick="wizardData.limits='mobile';renderWizard()">فقط بله</button>
        <button class="wizard-pill ${wizardData.limits === 'both' ? 'active' : ''}"
                onclick="wizardData.limits='both';renderWizard()">فقط ایمیل و بله</button>
      </div>

      <div class="field-label">احراز هویت پاسخ‌دهندگان</div>
      <div class="wizard-pill-group">
        <button class="wizard-pill ${wizardData.auth === 'none' ? 'active' : ''}"
                onclick="wizardData.auth='none';renderWizard()">غیرفعال</button>
        <button class="wizard-pill ${wizardData.auth === 'messenger' ? 'active' : ''}"
                onclick="wizardData.auth='messenger';renderWizard()">پیام‌رسان</button>
        <button class="wizard-pill ${wizardData.auth === 'sms' ? 'active' : ''}"
                onclick="wizardData.auth='sms';renderWizard()">پیامک</button>
      </div>

      <div class="threshold-box">
        <div class="threshold-title">حد نصاب‌ها و متن‌های پایانی آزمون</div>
        <div id="wizThresholdList"></div>
        <div style="text-align:center">
          <button class="threshold-btn" onclick="addWizThreshold()">
            <i class="fa-solid fa-plus"></i> افزودن بازه نمره
          </button>
        </div>
      </div>

      <button class="wizard-next" onclick="wizardNext()">مرحله بعد</button>
    `;
    renderWizThresholds();
    updateWizardBgPreview();
  }

  /* --- مرحله ۳ --- */
  else if (wizardStep === 3) {
    body.innerHTML = `
      <div class="field-label">رسانه معرفی آزمون</div>
      <div class="media-upload"
           onclick="document.getElementById('wMediaInput').click()">
        <div class="m-title">رسانه معرفی آزمون</div>
        <p>یک تصویر یا ویدئو کنار متن معرفی صفحه اول نمایش داده می‌شود.</p>
        <p style="font-weight:700;color:#444">
          برای انتخاب کلیک کنید یا فایل را اینجا رها کنید
        </p>
        <input type="file" id="wMediaInput" accept="image/*,video/*"
               style="display:none" onchange="wizardMediaUpload(event)">
      </div>

      <div class="field-label">متن توضیحات اولیه آزمون</div>
      <div class="rich-editor">
        <div class="rich-content" contenteditable="true"
             id="wIntroEditor" placeholder="توضیحات اولیه آزمون...">
          ${wizardData.intro || ''}
        </div>
      </div>

      <div class="setting-row">
        <div class="setting-label">صفحه اولیه آزمون نمایش داده نشود</div>
        <label class="switch">
          <input type="checkbox" ${wizardData.hideIntro ? 'checked' : ''}
                 onchange="wizardData.hideIntro=this.checked">
          <span class="slider"></span>
        </label>
      </div>

      <div class="field-label">زمان آغاز پاسخ‌دهی به آزمون</div>
      <div class="field-box" onclick="openDateTimePicker('start')">
        <span id="wizStartTimeDisplay"
              style="flex:1;font-weight:700;color:#888;font-size:.84rem">
          ${wizardData.startTime || 'برای انتخاب کلیک کنید'}
        </span>
        <i class="fa-regular fa-calendar"></i>
      </div>

      <div class="field-label">زمان پایان پاسخ‌دهی به آزمون</div>
      <div class="field-box" onclick="openDateTimePicker('end')">
        <span id="wizEndTimeDisplay"
              style="flex:1;font-weight:700;color:#888;font-size:.84rem">
          ${wizardData.endTime || 'برای انتخاب کلیک کنید'}
        </span>
        <i class="fa-regular fa-calendar"></i>
      </div>

      <button class="wizard-next" onclick="wizardNext()">مرحله بعد</button>
    `;
  }

  /* --- مرحله ۴ --- */
  else if (wizardStep === 4) {
    body.innerHTML = `
      <div class="setting-row">
        <div class="setting-label">بازگشت به سوال قبلی غیرفعال باشد</div>
        <label class="switch">
          <input type="checkbox" ${wizardData.preventBack ? 'checked' : ''}
                 onchange="wizardData.preventBack=this.checked">
          <span class="slider"></span>
        </label>
      </div>

      <div class="setting-row">
        <div class="setting-label">نمایش نمره پس از پایان آزمون</div>
        <label class="switch">
          <input type="checkbox" ${wizardData.showScore ? 'checked' : ''}
                 onchange="wizardData.showScore=this.checked">
          <span class="slider"></span>
        </label>
      </div>

      <div class="setting-row">
        <div class="setting-label">ترتیب نمایش سوالات تصادفی باشد</div>
        <label class="switch">
          <input type="checkbox" ${wizardData.randomize ? 'checked' : ''}
                 onchange="wizardData.randomize=this.checked">
          <span class="slider"></span>
        </label>
      </div>

      <div class="field-label">حداکثر تعداد تلاش</div>
      <div class="field-box">
        <input type="number" value="${wizardData.maxAttempts}" min="1"
               onchange="wizardData.maxAttempts=parseInt(faNumToEn(this.value))||1">
      </div>

      <div class="field-label">زمان‌بندی آزمون</div>
      <div class="wizard-pill-group">
        <button class="wizard-pill ${wizardData.timing === 'none' ? 'active' : ''}"
                onclick="wizardData.timing='none';renderWizard()">بدون زمان</button>
        <button class="wizard-pill ${wizardData.timing === 'total' ? 'active' : ''}"
                onclick="wizardData.timing='total';renderWizard()">زمان کل</button>
        <button class="wizard-pill ${wizardData.timing === 'per' ? 'active' : ''}"
                onclick="wizardData.timing='per';renderWizard()">زمان هر سوال</button>
      </div>

      ${wizardData.timing === 'total' ? `
        <div class="field-label">زمان کل (دقیقه)</div>
        <div class="field-box">
          <input type="number" value="${wizardData.totalTime}" min="1"
                 onchange="wizardData.totalTime=parseInt(faNumToEn(this.value))||20">
        </div>
      ` : ''}

      ${wizardData.timing === 'per' ? `
        <div class="field-label">زمان هر سوال (ثانیه)</div>
        <div class="field-box">
          <input type="number" value="${wizardData.perQuestion}" min="1"
                 onchange="wizardData.perQuestion=parseInt(faNumToEn(this.value))||60">
        </div>
      ` : ''}

      <button class="wizard-next" onclick="wizardNext()">
        <i class="fa-regular fa-bookmark"></i> ذخیره اطلاعات
      </button>
    `;
  }
}

/* ===== آپلود تصویر پس‌زمینه در ویزارد ===== */
function wizardBgUpload(e) {
  const f = e.target.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = ev => {
    wizardData.bg = ev.target.result;
    updateWizardBgPreview();
  };
  r.readAsDataURL(f);
}

function updateWizardBgPreview() {
  const box = document.getElementById('wBgBox');
  if (!box) return;
  let prev = box.querySelector('.media-preview');
  if (wizardData.bg) {
    if (!prev) {
      prev = document.createElement('div');
      prev.className = 'media-preview';
      box.appendChild(prev);
    }
    prev.style.backgroundImage = `url(${wizardData.bg})`;
  } else if (prev) {
    prev.remove();
  }
}

/* ===== آپلود رسانه معرفی ===== */
function wizardMediaUpload(e) {
  const f = e.target.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = ev => { wizardData.media = ev.target.result; };
  r.readAsDataURL(f);
}

/* ===== حد نصاب‌های ویزارد ===== */
function addWizThreshold() {
  wizardData.thresholds.push({
    max: wizardData.thresholds.length + 1,
    text: 'متن پایانی...'
  });
  renderWizThresholds();
}

function renderWizThresholds() {
  const el = document.getElementById('wizThresholdList');
  if (!el) return;
  el.innerHTML = wizardData.thresholds.map((t, i) => `
    <div class="threshold-row">
      <span style="font-size:.78rem;font-weight:700;color:#444">
        نمره کمتر از ${toPersian(t.max)}
      </span>
      <input type="text" value="${escapeHtml(t.text)}"
             oninput="wizardData.thresholds[${i}].text=this.value">
      <button class="threshold-btn"
              onclick="wizardData.thresholds.splice(${i},1);renderWizThresholds()">
        <i class="fa-solid fa-trash-can"></i>
      </button>
    </div>
  `).join('');
}

/* ===== نهایی‌سازی ویزارد ===== */
function finishWizard() {
  const id = 'ex_' + Date.now();
  const exam = {
    id,
    title: wizardData.title || 'آزمون جدید',
    duration:
      wizardData.timing === 'total' ? wizardData.totalTime :
      wizardData.timing === 'per'   ? (Math.ceil((wizardData.perQuestion * 1) / 60) || 20) : 0,
    bg: wizardData.bg || '',
    preQuestions: [],
    mainQuestions: [],
    responses: [],
    status: 'editing',
    published: false,
    thresholds: wizardData.thresholds || [],
    introText: document.getElementById('wIntroEditor')?.innerHTML || wizardData.intro || '',
    media: wizardData.media || '',
    createdAt: new Date().toLocaleDateString('fa-IR'),
    updatedAt: new Date().toLocaleDateString('fa-IR'),
    settings: {
      preventBack: wizardData.preventBack,
      showName: true,
      showScore: wizardData.showScore,
      formDisplay: 'step',
      startTime: wizardData.startTime || '',
      endTime: wizardData.endTime || '',
      startISO: wizardData.startISO || '',
      endISO: wizardData.endISO || '',
      limits: wizardData.limits,
      auth: wizardData.auth,
      hideIntro: wizardData.hideIntro,
      randomize: wizardData.randomize,
      maxAttempts: wizardData.maxAttempts,
      timing: wizardData.timing,
      totalTime: wizardData.totalTime || 20,
      perQuestion: wizardData.perQuestion || 60
    }
  };

  appData.exams.push(exam);
  saveData();
  closeWizard();
  openExamDetail(id);
  showToast('آزمون با موفقیت ایجاد شد', 'fa-circle-check');
}