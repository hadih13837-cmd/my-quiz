/* ============================================================
   student.js — منطق کامل صفحه مستقل آزمون
   با اتصال به سرور Supabase (خواندن آزمون + ثبت پاسخ)
   ============================================================ */

/* ===== متغیرهای محلی ===== */
let studentCurrentExam = null;
let studentPreQuestions = [];
let studentMainQuestions = [];
let studentSelectedAnswers = {};
let studentCurrentQIndex = 0;
let studentStage = 'intro';
let studentIsPreviewMode = false;
let studentTimerInterval = null;
let studentTimeLeft = 0;

/* ===== شروع صفحه آزمون ===== */
async function initStudentExam() {
  loadData();

  if (!appData.exams) appData.exams = [];

  const params = new URLSearchParams(window.location.search);
  const examId = params.get('exam');
  const isPrev = params.get('preview') === 'true';

  if (!examId) {
    renderStudentError('آزمون یافت نشد', 'لینک آزمون معتبر نیست.');
    return;
  }

  let exam = null;

  /* ۱. جستجو در localStorage */
  exam = appData.exams.find(e => e.id === examId);

  /* ۲. اگر پیدا نشد، جستجو در sessionStorage (برای پیش‌نمایش) */
  if (!exam) {
    try {
      const previewData = sessionStorage.getItem('nazrato_preview_exam_' + examId);
      if (previewData) {
        exam = JSON.parse(previewData);
        appData.exams.push(exam);
      }
    } catch (e) {
      console.warn('خطا در خواندن sessionStorage:', e);
    }
  }

  /* ۳. اگر باز هم پیدا نشد، از سرور Supabase بخوان */
  if (!exam && typeof loadExamFromServer === 'function') {
    try {
      exam = await loadExamFromServer(examId);
      if (exam) appData.exams.push(exam);
    } catch (e) {
      console.warn('خطا در خواندن از سرور:', e);
    }
  }

  if (!exam) {
    renderStudentError(
      'آزمون یافت نشد',
      'آزمون مورد نظر پیدا نشد. لطفاً از پنل مدیریت روی «پیش‌نمایش» کلیک کنید یا لینک آزمون را دوباره بررسی کنید.'
    );
    return;
  }

  /* اگر تصویر پس‌زمینه در exam نبود، از sessionStorage بخوان */
  if (!exam.bg) {
    try {
      const bg = sessionStorage.getItem('nazrato_preview_bg_' + examId);
      if (bg) exam.bg = bg;
    } catch (e) {}
  }

  studentIsPreviewMode = isPrev;
  studentCurrentExam = exam;
  studentPreQuestions = exam.preQuestions || [];
  studentMainQuestions = exam.mainQuestions || [];
  studentSelectedAnswers = {};
  studentCurrentQIndex = 0;

  /* اعتبارسنجی انتشار */
  if (!isPrev && !exam.published) {
    renderStudentError('آزمون منتشر نشده است', 'این آزمون هنوز منتشر نشده است.');
    return;
  }

  /* اعتبارسنجی زمان */
  const s = exam.settings || {};
  const now = Date.now();

  if (!isPrev) {
    if (s.startISO && new Date(s.startISO).getTime() > now) {
      renderStudentError(
        'آزمون هنوز شروع نشده است',
        `زمان شروع آزمون: ${s.startTime || 'تعیین نشده'}.`
      );
      return;
    }
    if (s.endISO && new Date(s.endISO).getTime() < now) {
      renderStudentError(
        'مهلت آزمون به پایان رسیده است',
        `زمان پایان آزمون: ${s.endTime || 'تعیین شده'}.`
      );
      return;
    }
  }

  /* تنظیم پس‌زمینه */
  const sv = document.getElementById('studentView');
  if (sv) {
    sv.style.backgroundImage = exam.bg
      ? `url(${exam.bg})`
      : 'url("https://images.unsplash.com/photo-1519817650390-64a93db51149?q=80&w=2000&auto=format&fit=crop")';
  }

  document.title = (exam.title || 'آزمون') + ' | نظراتو';

  /* شروع */
  if (s.hideIntro) {
    if (studentPreQuestions.length > 0) {
      studentStage = 'pre';
    } else {
      studentStage = 'main';
    }
    renderStudentStage();
  } else {
    studentStage = 'intro';
    renderStudentStage();
  }
}

/* ===== خطای صفحه آزمون ===== */
function renderStudentError(title, text) {
  const inner = document.getElementById('studentInner');
  if (!inner) return;

  inner.innerHTML = `
    <div class="success-card">
      <div class="s-icon" style="background:#ef4444">
        <i class="fa-solid fa-triangle-exclamation"></i>
      </div>
      <h3>${escapeHtml(title)}</h3>
      <p>${escapeHtml(text)}</p>
    </div>
  `;
}

/* ============================================================
   رندر مراحل
   ============================================================ */

function renderStudentStage() {
  const exam = studentCurrentExam;
  if (!exam) return;

  const s = exam.settings || {};
  const inner = document.getElementById('studentInner');
  if (!inner) return;

  /* --- مرحله ۱: صفحه معرفی --- */
  if (studentStage === 'intro') {
    if (studentTimerInterval) {
      clearInterval(studentTimerInterval);
      studentTimerInterval = null;
    }

    const descHtml = exam.introText
      ? sanitizeHtml(exam.introText)
      : 'آزمون را با دقت تکمیل کنید و در پایان دکمه ثبت پاسخ‌ها را بزنید.';

    inner.innerHTML = `
      ${studentIsPreviewMode ? `<div class="exam-preview-badge" onclick="closeStudentPage()">اتمام پیش‌نمایش</div>` : ''}

      <div class="exam-intro-card">
        <div class="exam-intro-title">${escapeHtml(exam.title || 'آزمون')}</div>
        <div class="exam-intro-meta">
          ${toPersian(studentMainQuestions.length)} سوال
          ${s.timing === 'total' && exam.duration ? ` · ${toPersian(exam.duration)} دقیقه` : ''}
        </div>
        <div class="exam-intro-desc">${descHtml}</div>
      </div>

      <div class="student-bottom-controls">
        ${studentIsPreviewMode ? `<button class="preview-finish-pill" onclick="closeStudentPage()">اتمام پیش‌نمایش</button>` : ''}
        <button class="exam-start-btn" onclick="startExamFlow()">شروع</button>
      </div>
    `;
    return;
  }

  /* --- مرحله ۲: سوالات قبل از آزمون --- */
  if (studentStage === 'pre') {
    const q = studentPreQuestions[studentCurrentQIndex];
    if (!q) {
      studentStage = 'main';
      studentCurrentQIndex = 0;
      renderStudentStage();
      return;
    }

    const ti = typeInfo(q.type);
    let inputHtml = '';

    if (q.type === 'long') {
      inputHtml = `
        <textarea class="student-input-box" style="min-height:120px"
                  placeholder="پاسخ خود را بنویسید"
                  oninput="studentSetTextAnswer(${studentCurrentQIndex},this.value);studentUpdatePreCounter()">${escapeHtml(studentSelectedAnswers[studentCurrentQIndex] || '')}</textarea>
      `;
    } else if (['short', 'national', 'phone'].includes(q.type)) {
      inputHtml = `
        <input type="text" class="student-input-box"
               placeholder="پاسخ خود را بنویسید"
               value="${escapeHtml(studentSelectedAnswers[studentCurrentQIndex] || '')}"
               oninput="studentSetTextAnswer(${studentCurrentQIndex},this.value);studentUpdatePreCounter()">
      `;
    } else if (ti.group === 'choice') {
      const opts = q.options || [];
      inputHtml = `
        <div class="q-options-student">
          ${opts.map((o, oi) => {
            const txt = typeof o === 'string' ? o : o.text;
            const sel = studentSelectedAnswers[studentCurrentQIndex] === oi;
            return `
              <div class="q-opt-student ${sel ? 'selected' : ''}"
                   onclick="studentSelectOption(${studentCurrentQIndex},${oi})">
                <span>${escapeHtml(txt)}</span>
                <span class="q-opt-num">${toPersian(oi + 1)}</span>
              </div>
            `;
          }).join('')}
        </div>
      `;
    } else {
      inputHtml = `
        <input type="text" class="student-input-box"
               placeholder="پاسخ خود را بنویسید"
               value="${escapeHtml(studentSelectedAnswers[studentCurrentQIndex] || '')}"
               oninput="studentSetTextAnswer(${studentCurrentQIndex},this.value);studentUpdatePreCounter()">
      `;
    }

    inner.innerHTML = `
      ${studentIsPreviewMode ? `<div class="exam-preview-badge" onclick="closeStudentPage()">اتمام پیش‌نمایش</div>` : ''}

      <div style="text-align:center;color:#fff;font-weight:800;font-size:1.15rem;margin-bottom:16px;text-shadow:0 2px 8px rgba(0,0,0,.4)">
        اطلاعات شرکت‌کننده
      </div>

      <div class="student-glass-card">
        <div class="q-card-title" style="color:#fff">
          ${toPersian(studentCurrentQIndex + 1)}. ${escapeHtml(q.text || '')}
        </div>
        ${q.image ? `<div class="student-q-image-wrap"><img src="${q.image}" alt="سوال"></div>` : ''}
        ${inputHtml}
        <div class="student-counter" id="preCounter">۰/۲۰۰۰</div>
      </div>

      <div class="student-bottom-controls">
        <div class="nav-pill-group">
          <button class="nav-pill-btn prev" onclick="studentPrevQuestion()">
            <i class="fa-solid fa-chevron-right"></i> بازگشت
          </button>
          <button class="nav-pill-btn next" onclick="studentNextQuestion()">
            ورود <i class="fa-solid fa-chevron-left"></i>
          </button>
        </div>

        ${studentPreQuestions.length > 1 ? `
          <div class="q-counter-pill">
            سوال ${toPersian(studentCurrentQIndex + 1)} از ${toPersian(studentPreQuestions.length)}
          </div>
        ` : ''}

        <div class="q-dots">
          ${studentPreQuestions.map((_, i) => `
            <button class="q-dot ${i === studentCurrentQIndex ? 'current' : ''}"
                    onclick="studentGoToQuestion(${i})">
              ${toPersian(i + 1)}
            </button>
          `).join('')}
        </div>
      </div>
    `;
    studentUpdatePreCounter();
    return;
  }

  /* --- مرحله ۳: سوالات اصلی آزمون --- */
  if (studentStage === 'main') {
    if (studentMainQuestions.length === 0) {
      inner.innerHTML = `
        <div class="success-card">
          <div class="s-icon"><i class="fa-solid fa-circle-info"></i></div>
          <h3>سوالی برای نمایش وجود ندارد</h3>
        </div>
      `;
      return;
    }

    if (studentCurrentQIndex >= studentMainQuestions.length) {
      studentCurrentQIndex = 0;
    }

    const q = studentMainQuestions[studentCurrentQIndex];
    const ti = typeInfo(q.type);

    const hasTimer = s.timing === 'total' && exam.duration > 0;

    let bodyHtml = '';

    if (ti.group === 'choice') {
      let opts = (q.options || []).map((o, origIdx) => ({ o, origIdx }));

      if (q.randomizeOptions) {
        opts = shuffleArray(opts);
      }

      bodyHtml = `
        <div class="q-options-student">
          ${opts.map(({ o, origIdx }) => {
            const txt = typeof o === 'string' ? o : o.text;
            let sel = false;

            if (
              q.type === 'multiple' &&
              Array.isArray(studentSelectedAnswers[studentCurrentQIndex])
            ) {
              sel = studentSelectedAnswers[studentCurrentQIndex].includes(origIdx);
            } else {
              sel = studentSelectedAnswers[studentCurrentQIndex] === origIdx;
            }

            return `
              <div class="q-opt-student ${sel ? 'selected' : ''}"
                   onclick="studentSelectOption(${studentCurrentQIndex},${origIdx})">
                <span>${escapeHtml(txt)}</span>
                <span class="q-opt-num">${toPersian(origIdx + 1)}</span>
              </div>
            `;
          }).join('')}
        </div>
      `;
    } else if (q.type === 'long') {
      bodyHtml = `
        <textarea class="student-input-box" style="min-height:140px"
                  placeholder="پاسخ خود را اینجا بنویسید..."
                  oninput="studentSetTextAnswer(${studentCurrentQIndex},this.value);studentUpdateMainCounter()">${escapeHtml(studentSelectedAnswers[studentCurrentQIndex] || '')}</textarea>
        <div class="student-counter" id="mainCounter">۰/۵۰۰۰</div>
      `;
    } else if (['dropdown', 'province'].includes(q.type)) {
      let opts = q.options || PROVINCES;
      if (q.randomizeOptions) opts = shuffleArray(opts);

      bodyHtml = `
        <select class="student-input-box"
                onchange="studentSetTextAnswer(${studentCurrentQIndex},this.value)">
          <option value="">انتخاب کنید...</option>
          ${opts.map(o => {
            const t = typeof o === 'string' ? o : o.text;
            return `<option ${studentSelectedAnswers[studentCurrentQIndex] === t ? 'selected' : ''}>${escapeHtml(t)}</option>`;
          }).join('')}
        </select>
      `;
    } else if (q.type === 'date') {
      bodyHtml = `
        <input type="date" class="student-input-box"
               value="${escapeHtml(studentSelectedAnswers[studentCurrentQIndex] || '')}"
               onchange="studentSetTextAnswer(${studentCurrentQIndex},this.value)">
      `;
    } else if (['number', 'score'].includes(q.type)) {
      bodyHtml = `
        <input type="number" class="student-input-box"
               min="${q.min ?? 1}" max="${q.max ?? 5}"
               placeholder="عدد بین ${toPersian(q.min ?? 1)} تا ${toPersian(q.max ?? 5)}"
               value="${escapeHtml(studentSelectedAnswers[studentCurrentQIndex] || '')}"
               oninput="studentSetTextAnswer(${studentCurrentQIndex},this.value)">
      `;
    } else {
      bodyHtml = `
        <input type="text" class="student-input-box"
               placeholder="پاسخ خود را بنویسید..."
               value="${escapeHtml(studentSelectedAnswers[studentCurrentQIndex] || '')}"
               oninput="studentSetTextAnswer(${studentCurrentQIndex},this.value)">
      `;
    }

    const last = studentCurrentQIndex === studentMainQuestions.length - 1;

    inner.innerHTML = `
      ${hasTimer ? `
        <div class="timer-top-pill" id="timerFloat">
          <i class="fa-regular fa-clock"></i>
          <span id="timerDisplay">--:--</span>
        </div>
      ` : ''}

      <div class="student-glass-card">
        <div class="q-card-title">
          ${toPersian(studentCurrentQIndex + 1)}. ${escapeHtml(q.text || '')}
        </div>
        ${q.image ? `<div class="student-q-image-wrap"><img src="${q.image}" alt="تصویر سوال"></div>` : ''}
        ${bodyHtml}
      </div>

      <div class="student-bottom-controls">
        ${studentIsPreviewMode ? `<button class="preview-finish-pill" onclick="closeStudentPage()">اتمام پیش‌نمایش</button>` : ''}

        <div class="nav-pill-group">
          <button class="nav-pill-btn prev" id="prevBtn" onclick="studentPrevQuestion()">
            <i class="fa-solid fa-chevron-right"></i> قبلی
          </button>
          ${last
            ? `<button class="nav-pill-btn submit" onclick="studentSubmitExam()">ثبت پاسخ‌ها</button>`
            : `<button class="nav-pill-btn next" onclick="studentNextQuestion()">بعدی <i class="fa-solid fa-chevron-left"></i></button>`
          }
        </div>

        <div class="q-counter-pill">
          سوال ${toPersian(studentCurrentQIndex + 1)} از ${toPersian(studentMainQuestions.length)}
        </div>

        <div class="q-dots">
          ${studentMainQuestions.map((_, i) => {
            const ans =
              studentSelectedAnswers[i] !== undefined &&
              studentSelectedAnswers[i] !== '' &&
              (!Array.isArray(studentSelectedAnswers[i]) || studentSelectedAnswers[i].length > 0);

            return `
              <button class="q-dot ${i === studentCurrentQIndex ? 'current' : ''} ${ans ? 'answered' : ''}"
                      onclick="studentGoToQuestion(${i})">
                ${toPersian(i + 1)}
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `;

    studentUpdateMainCounter();

    const prevBtn = document.getElementById('prevBtn');
    if (prevBtn) {
      if (studentCurrentQIndex === 0 || s.preventBack) prevBtn.disabled = true;
    }

    if (hasTimer && !studentTimerInterval) {
      studentTimeLeft = (exam.duration || 20) * 60;
      studentStartTimer();
    }
    return;
  }
}

/* ===== شمارنده‌ها ===== */
function studentUpdatePreCounter() {
  const el = document.getElementById('preCounter');
  if (!el) return;
  const v = studentSelectedAnswers[studentCurrentQIndex] || '';
  el.textContent = `${toPersian(String(v).length)}/۲۰۰۰`;
}

function studentUpdateMainCounter() {
  const el = document.getElementById('mainCounter');
  if (!el) return;
  const v = studentSelectedAnswers[studentCurrentQIndex] || '';
  el.textContent = `${toPersian(String(v).length)}/۵۰۰۰`;
}

/* ===== شروع آزمون از صفحه معرفی ===== */
function startExamFlow() {
  const exam = studentCurrentExam;
  if (!exam) return;

  if (studentPreQuestions.length > 0) {
    studentStage = 'pre';
  } else {
    studentStage = 'main';
  }

  studentCurrentQIndex = 0;
  studentSelectedAnswers = {};
  renderStudentStage();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ===== انتخاب گزینه ===== */
function studentSelectOption(qIdx, oIdx) {
  const qs = studentStage === 'pre' ? studentPreQuestions : studentMainQuestions;
  const q = qs[qIdx];
  if (!q) return;

  if (q.type === 'multiple') {
    if (!Array.isArray(studentSelectedAnswers[qIdx])) {
      studentSelectedAnswers[qIdx] = [];
    }
    const arr = studentSelectedAnswers[qIdx];
    const pos = arr.indexOf(oIdx);
    if (pos > -1) {
      arr.splice(pos, 1);
    } else {
      arr.push(oIdx);
    }
  } else {
    studentSelectedAnswers[qIdx] = oIdx;
  }

  renderStudentStage();
}

function studentSetTextAnswer(qIdx, v) {
  studentSelectedAnswers[qIdx] = v;
}

/* ===== ناوبری ===== */
function studentNextQuestion() {
  const qs = studentStage === 'pre' ? studentPreQuestions : studentMainQuestions;
  const q = qs[studentCurrentQIndex];

  if (q && q.required) {
    const val = studentSelectedAnswers[studentCurrentQIndex];
    const isEmpty = val === undefined || val === '' || (Array.isArray(val) && val.length === 0);
    if (isEmpty) {
      showGraphicModal('warn', 'پاسخ اجباری', 'لطفاً به این سوال پاسخ دهید تا بتوانید ادامه دهید.');
      return;
    }
  }

  if (studentCurrentQIndex < qs.length - 1) {
    studentCurrentQIndex++;
    renderStudentStage();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } else if (studentStage === 'pre') {
    studentStage = 'main';
    studentCurrentQIndex = 0;
    renderStudentStage();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

function studentPrevQuestion() {
  const s = studentCurrentExam.settings || {};
  if (s.preventBack && studentStage === 'main') return;

  if (studentCurrentQIndex > 0) {
    studentCurrentQIndex--;
    renderStudentStage();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

function studentGoToQuestion(i) {
  const s = studentCurrentExam.settings || {};
  if (s.preventBack && studentStage === 'main' && i < studentCurrentQIndex) return;

  studentCurrentQIndex = i;
  renderStudentStage();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ===== تایمر ===== */
function studentStartTimer() {
  if (studentTimerInterval) clearInterval(studentTimerInterval);

  const exam = studentCurrentExam;
  const s = exam.settings || {};
  if (!s.timing || s.timing === 'none' || !exam.duration || exam.duration <= 0) return;

  studentUpdateTimerDisplay();

  studentTimerInterval = setInterval(() => {
    studentTimeLeft--;
    studentUpdateTimerDisplay();

    const tf = document.getElementById('timerFloat');
    if (tf && studentTimeLeft <= 60) tf.classList.add('warn');

    if (studentTimeLeft <= 0) {
      clearInterval(studentTimerInterval);
      studentTimerInterval = null;
      showToast('زمان آزمون به پایان رسید', 'fa-clock');
      studentSubmitExam();
    }
  }, 1000);
}

function studentUpdateTimerDisplay() {
  const el = document.getElementById('timerDisplay');
  if (!el) return;

  const m = Math.floor(Math.max(0, studentTimeLeft) / 60);
  const sec = Math.max(0, studentTimeLeft) % 60;

  el.textContent =
    `${toPersian(String(m).padStart(2, '0'))}:` +
    `${toPersian(String(sec).padStart(2, '0'))}`;
}

/* ============================================================
   ثبت نهایی آزمون (با ذخیره در سرور)
   ============================================================ */

async function studentSubmitExam() {
  if (studentTimerInterval) {
    clearInterval(studentTimerInterval);
    studentTimerInterval = null;
  }

  const exam = studentCurrentExam;
  if (!exam) return;

  const qs = studentMainQuestions;

  /* اعتبارسنجی اجباری */
  for (let i = 0; i < qs.length; i++) {
    if (qs[i].required) {
      const v = studentSelectedAnswers[i];
      const empty = v === undefined || v === '' || (Array.isArray(v) && v.length === 0);
      if (empty) {
        studentStage = 'main';
        studentCurrentQIndex = i;
        renderStudentStage();
        showGraphicModal('warn', 'پاسخ اجباری', `لطفاً به سوال شماره ${toPersian(i + 1)} پاسخ دهید.`);
        return;
      }
    }
  }

  /* حالت پیش‌نمایش */
  if (studentIsPreviewMode) {
    const inner = document.getElementById('studentInner');
    if (inner) {
      inner.innerHTML = `
        <div class="success-card">
          <div class="s-icon" style="background:#64748b">
            <i class="fa-solid fa-magnifying-glass"></i>
          </div>
          <h3>پیش‌نمایش پایان یافت</h3>
          <p>در حالت پیش‌نمایش هیچ پاسخی ثبت نشد.</p>
          <button class="exam-start-btn" onclick="closeStudentPage()">بستن صفحه</button>
        </div>
      `;
    }
    return;
  }

  /* نام شرکت‌کننده */
  let studentName = 'ناشناس';
  if (exam.settings?.showName !== false && studentPreQuestions.length > 0) {
    const firstPre = studentSelectedAnswers[0];
    if (typeof firstPre === 'string' && firstPre.trim()) {
      studentName = firstPre.trim();
    } else {
      const nameQIdx = studentPreQuestions.findIndex(q => (q.text || '').includes('نام'));
      if (nameQIdx > -1 && studentSelectedAnswers[nameQIdx]) {
        studentName = String(studentSelectedAnswers[nameQIdx]).trim();
      }
    }
  }

  /* محاسبه نمره */
  let totalMaxScore = 0;
  let totalUserScore = 0;
  let autoCorrect = 0;
  let autoTotal = 0;
  let manualCount = 0;

  const answers = qs.map((q, idx) => {
    const ua = studentSelectedAnswers[idx];
    const pos = parseFloat(q.posScore ?? 1) || 0;
    const neg = parseFloat(q.negScore ?? 0) || 0;

    if (q.type === 'multiple' && Array.isArray(ua)) {
      const opts = q.options || [];
      const maxSc = pos;
      const userSc = ua.reduce((s, oi) => {
        const oScore = parseFloat(opts[oi]?.score) || 0;
        return s + (oScore > 0 ? oScore : (oScore < 0 ? oScore : -neg));
      }, 0);

      totalMaxScore += maxSc;
      totalUserScore += userSc;
      autoTotal++;

      const isC = userSc > 0 && Math.abs(userSc - maxSc) < 0.001;
      if (isC) autoCorrect++;

      return {
        type: q.type,
        text: q.text,
        userAnswer: ua.map(i => opts[i]?.text || '').join('، ') || '—',
        correctAnswer: opts.filter(o => (o.score || 0) > 0).map(o => o.text).join('، ') || '—',
        isCorrect: isC,
        auto: true,
        score: userSc,
        maxScore: maxSc
      };
    }

    if (['single', 'multiple', 'dropdown', 'province', 'rank'].includes(q.type)) {
      const opts = q.options || [];
      const ui = typeof ua === 'number' ? ua : -1;
      const opt = opts[ui];

      let sc = 0;
      if (opt) {
        const os = parseFloat(opt.score) || 0;
        if (os > 0) sc = os;
        else if (os < 0) sc = os;
        else if (ui >= 0) sc = -neg;
      }

      const maxSc = pos || 1;
      totalMaxScore += maxSc;
      totalUserScore += sc;
      autoTotal++;

      const isC = sc > 0 && sc >= maxSc - 0.001;
      if (isC) autoCorrect++;

      return {
        type: q.type,
        text: q.text,
        userAnswer: opt?.text || '—',
        correctAnswer: opts.filter(o => (o.score || 0) > 0).map(o => o.text).join('، ') || '—',
        isCorrect: isC,
        auto: true,
        score: sc,
        maxScore: maxSc
      };
    } else {
      manualCount++;
      return {
        type: q.type,
        text: q.text,
        userAnswer: ua ?? '—',
        correctAnswer: q.correctText || '—',
        isCorrect: null,
        auto: false,
        score: pos,
        maxScore: pos
      };
    }
  });

  let pct = 0;
  if (totalMaxScore > 0) {
    pct = Math.max(0, Math.min(100, Math.round(totalUserScore / totalMaxScore * 100)));
  } else if (autoTotal > 0) {
    pct = Math.round(autoCorrect / autoTotal * 100);
  }

  const resp = {
    id: 'r_' + Date.now(),
    studentName,
    date: new Date().toLocaleString('fa-IR'),
    autoCorrect,
    autoTotal,
    manualCount,
    pct,
    totalScore: totalUserScore,
    totalMaxScore,
    answers
  };

  /* ۱. ذخیره در localStorage */
  const stored = appData.exams.find(e => e.id === exam.id);
  if (stored) {
    stored.responses = stored.responses || [];
    stored.responses.push(resp);
    saveData();
  }

  /* ۲. ذخیره در سرور Supabase */
  let serverSaved = false;
  if (typeof submitResponseToServer === 'function') {
    try {
      serverSaved = await submitResponseToServer(exam.id, resp);
    } catch (e) {
      console.warn('خطا در ثبت پاسخ در سرور:', e);
    }
  }

  /* نمایش پیام موفقیت */
  const inner = document.getElementById('studentInner');
  if (inner) {
    inner.innerHTML = `
      <div class="success-card">
        <div class="s-icon"><i class="fa-solid fa-check"></i></div>
        <h3>پاسخ‌های شما ثبت شد</h3>
        <p>پاسخ‌های شما با موفقیت ثبت شد. از اینکه در این آزمون شرکت کردید سپاسگزاریم.</p>
        ${exam.settings?.showScore !== false ? `
          <p style="font-weight:800;color:#fff;font-size:1rem">
            نتیجه شما: ${toPersian(pct)}٪
          </p>
        ` : ''}
        ${serverSaved ? '' : `
          <p style="font-size:.75rem;color:#fbbf24;margin-top:8px">
            (پاسخ به صورت محلی ذخیره شد)
          </p>
        `}
      </div>
    `;
  }
}

/* ===== بستن صفحه آزمون ===== */
function closeStudentPage() {
  if (studentTimerInterval) {
    clearInterval(studentTimerInterval);
    studentTimerInterval = null;
  }

  if (window.opener) {
    window.close();
    return;
  }

  const base = window.location.href.split('?')[0].split('#')[0];
  const parent = base.replace(/pages\/exam\.html$/, 'index.html');
  window.location.href = parent;
}

/* ===== راه‌اندازی ===== */
window.addEventListener('DOMContentLoaded', initStudentExam);