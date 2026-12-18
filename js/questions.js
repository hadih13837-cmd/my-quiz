/* ============================================================
   questions.js — مدیریت سوالات آزمون
   شامل: رندر سوالات، افزودن، ویرایش، حذف، کپی،
   درگ‌اند‌دراپ، فرم سوال، گزینه‌ها، تصویر سوال (با سرور)
   ============================================================ */

/* ===== رندر کلی جزئیات آزمون ===== */
function renderExamDetail() {
  if (!currentExam) return;

  const titleEl = document.getElementById('detailTitle');
  if (titleEl) titleEl.textContent = currentExam.title || 'آزمون';

  const pBtn = document.getElementById('publishBtn');
  if (pBtn) {
    if (currentExam.published) {
      pBtn.innerHTML = '<i class="fa-solid fa-ban"></i><span>لغو انتشار</span>';
      pBtn.classList.add('published');
    } else {
      pBtn.innerHTML = '<i class="fa-solid fa-upload"></i><span>انتشار آزمون</span>';
      pBtn.classList.remove('published');
    }
  }

  if (currentExamTab === 'questions') {
    renderQuestionSection('pre', preQuestions, 'preQuestionsList');
    renderQuestionSection('main', mainQuestions, 'mainQuestionsList');
  }

  if (currentExamTab === 'settings') {
    const tInput = document.getElementById('detailTitleInput');
    if (tInput) tInput.value = currentExam.title || '';

    const tCount = document.getElementById('titleCounter');
    if (tCount) tCount.textContent = toPersian((currentExam.title || '').length) + '/۲۰۰۰';

    const s = currentExam.settings || {};

    const sDisp = document.getElementById('detailStartTimeDisplay');
    if (sDisp) {
      sDisp.textContent = s.startTime || 'برای انتخاب کلیک کنید';
      sDisp.style.color = s.startTime ? '#111' : '#888';
    }

    const eDisp = document.getElementById('detailEndTimeDisplay');
    if (eDisp) {
      eDisp.textContent = s.endTime || 'برای انتخاب کلیک کنید';
      eDisp.style.color = s.endTime ? '#111' : '#888';
    }

    const pb = document.getElementById('preventBackInput');
    if (pb) pb.checked = !!s.preventBack;

    const ss = document.getElementById('showScoreInput');
    if (ss) ss.checked = s.showScore !== false;

    if (typeof setDisplayMode === 'function') setDisplayMode(s.formDisplay || 'step', true);

    const ma = document.getElementById('maxAttemptsInput');
    if (ma) ma.value = toPersian(s.maxAttempts || 1);

    const rnd = document.getElementById('randomizeInput');
    if (rnd) rnd.checked = !!s.randomize;

    const cond = document.getElementById('conditionalInput');
    if (cond) cond.checked = !!s.conditional;

    if (typeof setAuthMode === 'function') setAuthMode(s.auth || 'none', true);
    if (typeof setTimingMode === 'function') setTimingMode(s.timing || 'none', true);

    const sn = document.getElementById('showNameInput');
    if (sn) sn.checked = s.showName !== false;

    const hi = document.getElementById('hideIntroInput');
    if (hi) hi.checked = !!s.hideIntro;

    const introEd = document.getElementById('introTextEditor');
    if (introEd) introEd.innerHTML = currentExam.introText || '';

    if (typeof renderThresholds === 'function') renderThresholds();
    if (typeof updateBgPreviewBox === 'function') updateBgPreviewBox(currentExam.bg);
  }

  if (currentExamTab === 'results' && typeof renderExamResults === 'function') {
    renderExamResults();
  }
}

/* ===== رندر بخش سوالات ===== */
function renderQuestionSection(section, arr, containerId) {
  const c = document.getElementById(containerId);
  if (!c) return;

  if (!arr || arr.length === 0) {
    c.innerHTML = section === 'pre'
      ? `<div class="illus-card">
           <div class="illus"><i class="fa-regular fa-id-card"></i></div>
           <p>سوال‌هایی مثل نام و نام خانوادگی را اینجا اضافه کنید تا شرکت‌کنندگان پیش از شروع آزمون به آن‌ها پاسخ دهند.</p>
         </div>`
      : `<div class="illus-card">
           <div class="illus"><i class="fa-solid fa-clipboard-list"></i></div>
           <p>سوال‌های اصلی آزمون را اینجا اضافه کنید تا شرکت‌کنندگان پس از شروع آزمون به آن‌ها پاسخ دهند.</p>
         </div>`;
    return;
  }

  c.innerHTML = arr.map((q, i) => {
    const ti = typeInfo(q.type);
    let scoreInfo = '';

    if (section !== 'pre') {
      const ps = parseFloat(q.posScore ?? q.score ?? 0) || 0;
      const ns = parseFloat(q.negScore ?? 0) || 0;
      if (ps || ns) {
        scoreInfo = ` • نمره: +${toPersian(ps)} / -${toPersian(ns)}`;
      }
    }

    return `
      <div class="q-item" draggable="true"
           data-section="${section}" data-idx="${i}">
        <span class="q-drag-handle" title="جابجایی">☰</span>
        <div class="q-info">
          <div class="q-title">
            ${toPersian(i + 1)}. ${escapeHtml(q.text || 'سوال بدون متن')}
          </div>
          <div class="q-sub">
            ${ti.name}
            ${q.required ? ' • اجباری' : ''}
            ${scoreInfo}
            ${q.image ? ' • دارای تصویر' : ''}
          </div>
        </div>
        <div class="q-actions">
          <button class="q-act del"
                  onclick="deleteQuestion('${section}',${i})">
            <i class="fa-regular fa-trash-can"></i>
          </button>
          <button class="q-act edit"
                  onclick="editQuestion('${section}',${i})">
            <i class="fa-solid fa-pen"></i>
          </button>
          <button class="q-act copy"
                  onclick="copyQuestion('${section}',${i})">
            <i class="fa-solid fa-clone"></i>
          </button>
        </div>
      </div>
    `;
  }).join('');

  c.querySelectorAll('.q-item').forEach(item => {
    item.addEventListener('dragstart', e => {
      draggedItem = item;
      draggedSection = item.dataset.section;
      draggedIdx = parseInt(item.dataset.idx);
      item.classList.add('dragging');
    });

    item.addEventListener('dragend', () => {
      item.classList.remove('dragging');
      c.querySelectorAll('.q-item').forEach(x => x.classList.remove('drag-over'));
    });

    item.addEventListener('dragover', e => {
      e.preventDefault();
      if (
        !draggedItem ||
        item === draggedItem ||
        item.dataset.section !== draggedSection
      ) return;
      item.classList.add('drag-over');
    });

    item.addEventListener('dragleave', () => item.classList.remove('drag-over'));

    item.addEventListener('drop', e => {
      e.preventDefault();
      item.classList.remove('drag-over');

      if (
        !draggedItem ||
        item === draggedItem ||
        item.dataset.section !== draggedSection
      ) return;

      const targetIdx = parseInt(item.dataset.idx);
      const arr = draggedSection === 'pre' ? preQuestions : mainQuestions;
      const [moved] = arr.splice(draggedIdx, 1);
      arr.splice(targetIdx, 0, moved);

      currentExam[draggedSection === 'pre' ? 'preQuestions' : 'mainQuestions'] = arr;
      saveData();
      renderExamDetail();
      showToast('سوال جابجا شد', 'fa-arrows-up-down');
    });
  });
}

/* ===== کپی، حذف و ویرایش سوال ===== */
function copyQuestion(section, idx) {
  const arr = section === 'pre' ? preQuestions : mainQuestions;
  const cp = JSON.parse(JSON.stringify(arr[idx]));
  arr.splice(idx + 1, 0, cp);
  currentExam[section === 'pre' ? 'preQuestions' : 'mainQuestions'] = arr;
  saveData();
  renderExamDetail();
  showToast('سوال کپی شد', 'fa-clone');
}

function deleteQuestion(section, idx) {
  showGraphicModal(
    'warn',
    'حذف سوال',
    'آیا از حذف این سوال مطمئن هستید؟',
    () => {
      const arr = section === 'pre' ? preQuestions : mainQuestions;
      arr.splice(idx, 1);
      currentExam[section === 'pre' ? 'preQuestions' : 'mainQuestions'] = arr;
      saveData();
      renderExamDetail();
      closeGraphicModal();
      showToast('سوال حذف شد', 'fa-trash-can');
    }
  );
}

function editQuestion(section, idx) {
  const arr = section === 'pre' ? preQuestions : mainQuestions;
  const q = arr[idx];
  if (!q) return;
  openQuestionForm(section, q.type, idx);
}

/* ===== شیت انتخاب نوع سوال ===== */
function openTypeSheet(section) {
  editingQuestion = { section, index: null, type: null };

  const title = document.getElementById('typeSheetTitle');
  if (title) {
    title.textContent = section === 'pre'
      ? 'نوع سوال از قبل آزمون'
      : 'نوع سوال اصلی';
  }

  const grid = document.getElementById('typeGrid');
  if (grid) {
    grid.innerHTML = QUESTION_TYPES.map(t => `
      <button class="type-card" onclick="chooseType('${t.key}')">
        <i class="${t.icon}"></i>
        <div class="t-name">${t.name}</div>
        <div class="t-desc">${t.desc}</div>
      </button>
    `).join('');
  }

  const sheet = document.getElementById('typeSheet');
  if (sheet) sheet.classList.add('active');
}

function chooseType(k) {
  openQuestionForm(editingQuestion.section, k, null);
}

/* ===== تغییر تب فرم سوال ===== */
function switchQFormTab(t) {
  const mainBtn = document.getElementById('qTabMainBtn');
  const moreBtn = document.getElementById('qTabMoreBtn');
  const mainTab = document.getElementById('qFormMainTab');
  const moreTab = document.getElementById('qFormMoreTab');

  if (mainBtn) mainBtn.classList.toggle('active', t === 'main');
  if (moreBtn) moreBtn.classList.toggle('active', t === 'more');
  if (mainTab) mainTab.classList.toggle('hidden', t !== 'main');
  if (moreTab) moreTab.classList.toggle('hidden', t !== 'more');
}

/* ===== باز کردن فرم سوال ===== */
function openQuestionForm(section, typeKey, editIdx) {
  editingQuestion = { section, index: editIdx, type: typeKey };
  const ti = typeInfo(typeKey);

  const lbl = document.getElementById('qFormTypeLabel');
  if (lbl) lbl.textContent = 'نوع سوال: ' + ti.name;

  switchQFormTab('main');

  const arr = section === 'pre' ? preQuestions : mainQuestions;
  const ex = editIdx !== null ? arr[editIdx] : null;

  const qText = document.getElementById('qTextInput');
  if (qText) qText.value = ex?.text || '';

  const qCounter = document.getElementById('qTextCounter');
  if (qCounter) {
    qCounter.textContent = toPersian((ex?.text || '').length) + '/۲۰۰۰';
  }

  const qReq = document.getElementById('qRequiredInput');
  if (qReq) qReq.checked = !!ex?.required;

  const scoreWrap = document.getElementById('qScoreFieldsWrap');
  const scoreHint = document.getElementById('qScoreHint');

  if (section === 'pre') {
    if (scoreWrap) scoreWrap.classList.add('hidden');
    if (scoreHint) scoreHint.classList.add('hidden');
  } else {
    if (scoreWrap) scoreWrap.classList.remove('hidden');
    if (scoreHint) scoreHint.classList.remove('hidden');

    const ps = document.getElementById('qPosScoreInput');
    if (ps) ps.value = toPersian(ex?.posScore ?? ex?.score ?? 1);

    const ns = document.getElementById('qNegScoreInput');
    if (ns) ns.value = toPersian(ex?.negScore ?? 0);
  }

  const randWrap = document.getElementById('qRandomizeWrap');
  const randInput = document.getElementById('qRandomizeInput');

  if (ti.group === 'choice') {
    if (randWrap) randWrap.classList.remove('hidden');
  } else {
    if (randWrap) randWrap.classList.add('hidden');
  }
  if (randInput) randInput.checked = !!ex?.randomizeOptions;

  const spec = document.getElementById('qTypeSpecificFields');
  if (spec) {
    if (ti.group === 'range') {
      spec.innerHTML = `
        <div class="field-label">حداقل بازه</div>
        <div class="field-box">
          <input type="number" id="qMinInput" value="${toPersian(ex?.min ?? 1)}">
        </div>
        <div class="field-label">حداکثر بازه</div>
        <div class="field-box">
          <input type="number" id="qMaxInput" value="${toPersian(ex?.max ?? 5)}">
        </div>
      `;
    } else {
      spec.innerHTML = '';
    }
  }

  const optSec = document.getElementById('qOptionsSection');
  if (ti.group === 'choice') {
    if (optSec) optSec.classList.remove('hidden');

    let opts = [];
    if (ex?.options?.length) {
      opts = ex.options.map(o =>
        typeof o === 'string'
          ? { text: o, score: 0 }
          : { text: o.text, score: o.score || 0 }
      );
    } else if (typeKey === 'province') {
      opts = PROVINCES.map(p => ({ text: p, score: 0 }));
    } else {
      opts = [
        { text: 'گزینه اول', score: 0 },
        { text: 'گزینه دوم', score: 0 }
      ];
    }

    window.__editingOptions = opts;
    renderOptionEditors();
  } else {
    if (optSec) optSec.classList.add('hidden');
  }

  currentQuestionImageData = ex?.image || '';
  renderQuestionImageUI();

  const sheet = document.getElementById('questionFormSheet');
  if (sheet) sheet.classList.add('active');
}

/* ===== رندر بخش تصویر سوال ===== */
function renderQuestionImageUI() {
  const upArea = document.getElementById('qImgUploadArea');
  const prevArea = document.getElementById('qImgPreviewArea');
  const prevWrap = document.getElementById('qImgPreviewWrap');

  if (!upArea || !prevArea || !prevWrap) return;

  if (currentQuestionImageData) {
    upArea.classList.add('hidden');
    prevArea.classList.remove('hidden');
    prevWrap.style.backgroundImage = `url(${currentQuestionImageData})`;
  } else {
    upArea.classList.remove('hidden');
    prevArea.classList.add('hidden');
  }
}

function removeQuestionImage() {
  currentQuestionImageData = '';
  renderQuestionImageUI();
}

/* ===== رندر گزینه‌های فرم ===== */
function renderOptionEditors() {
  const list = document.getElementById('qOptionsList');
  if (!list) return;

  const isPre = editingQuestion?.section === 'pre';

  list.innerHTML = (window.__editingOptions || []).map((o, i) => `
    <div class="option-score-row">
      <button type="button" class="del-opt"
              onclick="removeOptionFromForm(${i})">
        <i class="fa-regular fa-trash-can"></i>
      </button>
      <input type="text" class="opt-input"
             value="${escapeHtml(o.text)}"
             placeholder="گزینه ${toPersian(i + 1)}"
             oninput="window.__editingOptions[${i}].text=this.value">
      ${!isPre ? `
        <div class="score-wrap">
          <span>نمره:</span>
          <input type="number" step="0.01" class="score-input"
                 value="${toPersian(o.score || 0)}"
                 oninput="window.__editingOptions[${i}].score=parseFloat(faNumToEn(this.value))||0">
        </div>
      ` : ''}
    </div>
  `).join('');
}

function addOptionToForm() {
  window.__editingOptions.push({ text: '', score: 0 });
  renderOptionEditors();
}

function removeOptionFromForm(i) {
  window.__editingOptions.splice(i, 1);
  renderOptionEditors();
}

/* ===== ذخیره فرم سوال ===== */
function saveQuestionForm() {
  const qText = document.getElementById('qTextInput');
  const text = qText?.value.trim() || '';

  if (!text) {
    showToast('متن سوال را وارد کنید', 'fa-triangle-exclamation');
    return;
  }

  const type = editingQuestion.type;
  const ti = typeInfo(type);

  const q = {
    type,
    text,
    required: document.getElementById('qRequiredInput')?.checked || false,
    image: currentQuestionImageData || ''
  };

  if (editingQuestion.section !== 'pre') {
    const ps = document.getElementById('qPosScoreInput');
    const ns = document.getElementById('qNegScoreInput');
    q.posScore = parseFloat(faNumToEn(ps?.value)) || 0;
    q.negScore = parseFloat(faNumToEn(ns?.value)) || 0;
  }

  if (ti.group === 'choice') {
    q.randomizeOptions = document.getElementById('qRandomizeInput')?.checked || false;

    const opts = (window.__editingOptions || [])
      .filter(o => o.text.trim())
      .map(o => ({
        text: o.text.trim(),
        score: editingQuestion.section === 'pre' ? 0 : (parseFloat(o.score) || 0)
      }));

    if (opts.length < 2) {
      showToast('حداقل دو گزینه وارد کنید', 'fa-triangle-exclamation');
      return;
    }

    q.options = opts;
  }

  if (ti.group === 'range') {
    const mn = document.getElementById('qMinInput');
    const mx = document.getElementById('qMaxInput');
    q.min = parseInt(faNumToEn(mn?.value)) || 1;
    q.max = parseInt(faNumToEn(mx?.value)) || 5;
  }

  const arr = editingQuestion.section === 'pre' ? preQuestions : mainQuestions;
  if (editingQuestion.index !== null) {
    arr[editingQuestion.index] = q;
  } else {
    arr.push(q);
  }

  currentExam[editingQuestion.section === 'pre' ? 'preQuestions' : 'mainQuestions'] = arr;
  currentExam.updatedAt = new Date().toLocaleDateString('fa-IR');

  saveData();
  closeSheet('questionFormSheet');
  closeSheet('typeSheet');
  renderExamDetail();
  showToast('سوال ایجاد شد', 'fa-circle-check');

  /* ذخیره در سرور بعد از افزودن سوال */
  if (typeof saveExamToServer === 'function' && currentExam) {
    saveExamToServer(currentExam).then(ok => {
      if (ok) console.log('✅ سوالات در سرور ذخیره شد');
    });
  }
}

/* ===== آپلود تصویر سوال (با آپلود در سرور) ===== */
document.addEventListener('DOMContentLoaded', () => {
  const qImgInput = document.getElementById('qImageInput');
  if (qImgInput) {
    qImgInput.addEventListener('change', function (e) {
      const f = e.target.files[0];
      if (!f) return;

      if (f.size > 3 * 1024 * 1024) {
        showToast('حجم تصویر نباید بیشتر از ۳ مگابایت باشد', 'fa-triangle-exclamation');
        return;
      }

      /* ابتدا آپلود به سرور */
      if (typeof uploadImageToServer === 'function') {
        uploadImageToServer(f, 'questions').then(url => {
          if (url) {
            currentQuestionImageData = url;
            renderQuestionImageUI();
          } else {
            /* اگر آپلود به سرور ناموفق بود، به base64 برمی‌گردیم */
            const r = new FileReader();
            r.onload = ev => {
              currentQuestionImageData = ev.target.result;
              renderQuestionImageUI();
            };
            r.readAsDataURL(f);
          }
        });
      } else {
        const r = new FileReader();
        r.onload = ev => {
          currentQuestionImageData = ev.target.result;
          renderQuestionImageUI();
        };
        r.readAsDataURL(f);
      }
    });
  }

  const qTextInput = document.getElementById('qTextInput');
  if (qTextInput) {
    qTextInput.addEventListener('input', function (e) {
      const c = document.getElementById('qTextCounter');
      if (c) c.textContent = toPersian(e.target.value.length) + '/۲۰۰۰';
    });
  }
});