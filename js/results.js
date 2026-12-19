/* ============================================================
   results.js — نتایج، جدول، صفحه‌بندی، تصحیح دستی، CSV
   ============================================================ */

let resultsPage = 1;
let resultsPageSize = 20;

/* ===== رندر نتایج ===== */
function renderExamResults() {
  const exam = currentExam;
  if (!exam) return;

  const resps = exam.responses || [];
  const avg = resps.length ? Math.round(resps.reduce((s, r) => s + (r.pct || 0), 0) / resps.length) : 0;
  const max = resps.length ? Math.max(...resps.map(r => r.pct || 0)) : 0;
  const needManual = resps.reduce((s, r) => s + (r.manualCount || 0), 0);

  const cards = document.getElementById('examResultCards');
  if (cards) {
    cards.innerHTML = `
      <div class="result-big"><div class="r-num">${toPersian(resps.length)}</div><div class="r-lbl">پاسخ‌ها</div></div>
      <div class="result-big"><div class="r-num">${toPersian(avg)}٪</div><div class="r-lbl">میانگین امتیاز</div></div>
      <div class="result-big"><div class="r-num">${toPersian(max)}٪</div><div class="r-lbl">بالاترین سطح نمره</div></div>
      <div class="result-big"><div class="r-num">${toPersian(needManual)}</div><div class="r-lbl">نیازمند تصحیح</div></div>
    `;
  }

  const list = document.getElementById('examResponderList');
  if (!list) return;

  if (resps.length === 0) {
    list.innerHTML = '<div class="illus-card"><p>هنوز پاسخی ثبت نشده است.</p></div>';
    return;
  }

  const totalPages = Math.max(1, Math.ceil(resps.length / resultsPageSize));
  if (resultsPage > totalPages) resultsPage = totalPages;

  const start = (resultsPage - 1) * resultsPageSize;
  const pageItems = resps.slice().reverse().slice(start, start + resultsPageSize);

  list.innerHTML = `
    <div class="results-table-wrap">
      <table class="results-table">
        <thead>
          <tr>
            <th>#</th>
            <th>پاسخ‌دهنده</th>
            <th>تلاش</th>
            <th>تاریخ ثبت پاسخ</th>
            <th>امتیاز</th>
            <th>وضعیت تصحیح</th>
            <th>عملیات</th>
          </tr>
        </thead>
        <tbody>
          ${pageItems.map((r, i) => {
            const idx = start + i + 1;
            const status = (r.manualCount || 0) > 0
              ? '<span class="grade-status manual">نیازمند تصحیح دستی</span>'
              : '<span class="grade-status done">تصحیح شده</span>';
            return `
              <tr>
                <td>${toPersian(idx)}</td>
                <td style="font-weight:700;">${escapeHtml(r.studentName || 'ناشناس')}</td>
                <td>${toPersian(r.attempt || 1)}</td>
                <td>${escapeHtml(r.date || '')}</td>
                <td style="font-weight:800;">${toPersian((r.totalScore ?? 0).toFixed(0))} / ${toPersian((r.totalMaxScore ?? 0).toFixed(0))}</td>
                <td>${status}</td>
                <td>
                  <button class="res-btn edit" title="تصحیح دستی" onclick="openManualGrade('${exam.id}','${r.id}')"><i class="fa-solid fa-pen"></i></button>
                  <button class="res-btn eye" title="مشاهده پاسخ‌ها" onclick="showResultDetail('${exam.id}','${r.id}')"><i class="fa-solid fa-eye"></i></button>
                  <button class="res-btn del" title="حذف" onclick="deleteResponse('${exam.id}','${r.id}')"><i class="fa-regular fa-trash-can"></i></button>
                </td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
      <div class="results-pagination">
        <div>سطر ${toPersian(resultsPageSize)}</div>
        <div style="display:flex;align-items:center;gap:8px;">
          <button onclick="changeResultsPage(${resultsPage - 1})" ${resultsPage <= 1 ? 'disabled' : ''}>‹ قبلی</button>
          <span>صفحه ${toPersian(resultsPage)} از ${toPersian(totalPages)}</span>
          <button onclick="changeResultsPage(${resultsPage + 1})" ${resultsPage >= totalPages ? 'disabled' : ''}>بعدی ›</button>
        </div>
      </div>
    </div>
  `;
}

function changeResultsPage(p) {
  if (p < 1) return;
  resultsPage = p;
  renderExamResults();
}

function setRowsPerPage(n) {
  resultsPageSize = n;
  resultsPage = 1;
  closeSheet('pageSizeSheet');
  renderExamResults();
}

/* ===== جزئیات پاسخ‌دهنده (تصویر ۳) ===== */
function showResultDetail(examId, respId) {
  const exam = appData.exams.find(e => e.id === examId);
  if (!exam) return;
  const resp = (exam.responses || []).find(r => r.id === respId);
  if (!resp) return;

  const body = document.getElementById('resultModalBody');
  if (!body) return;

  const answersHtml = (resp.answers || []).map((a, idx) => {
    const hasManual = !a.auto;
    const isCorrect = a.auto && a.isCorrect;

    return `
      <div class="detail-q-card ${isCorrect ? 'correct' : (hasManual ? 'manual' : 'wrong')}">
        <div class="detail-q-title">${toPersian(idx + 1)}. ${escapeHtml(a.text || '')}</div>
        <div class="detail-q-answer">${escapeHtml(a.userAnswer || '—')}</div>
        <div class="detail-q-score">
          <span>امتیاز</span>
          <span style="font-weight:800;">${toPersian(a.score ?? 0)} / ${toPersian(a.maxScore ?? 0)}</span>
        </div>
        ${hasManual ? `
          <div class="detail-manual-bar">
            <span><i class="fa-regular fa-lightbulb"></i> نیازمند تصحیح دستی</span>
            <button class="detail-manual-btn" onclick="openManualGrade('${exam.id}','${resp.id}',${idx})">تصحیح کن</button>
          </div>
        ` : ''}
      </div>
    `;
  }).join('');

  body.innerHTML = `
    <div style="margin-bottom:12px;display:flex;justify-content:space-between;align-items:center;">
      <div style="font-weight:800;font-size:1rem;">${escapeHtml(resp.studentName || 'ناشناس')}</div>
      <div style="font-size:.78rem;color:var(--muted);">${toPersian(resp.pct || 0)}٪ • ${escapeHtml(resp.date || '')}</div>
    </div>
    ${answersHtml}
  `;

  const modal = document.getElementById('resultModal');
  if (modal) modal.classList.add('active');
}

/* ===== مودال تصحیح دستی (تصویر ۲) ===== */
function openManualGrade(examId, respId, answerIdx = null) {
  const exam = appData.exams.find(e => e.id === examId);
  if (!exam) return;
  const resp = (exam.responses || []).find(r => r.id === respId);
  if (!resp) return;

  const body = document.getElementById('manualGradeBody');
  if (!body) return;

  /* اگر answerIdx داده شده، همان سوال؛ وگرنه همه سوالات نیازمند تصحیح */
  let targets = [];
  if (answerIdx !== null) {
    targets = [answerIdx];
  } else {
    resp.answers.forEach((a, i) => {
      if (!a.auto || a.needsManual) targets.push(i);
    });
  }

  if (targets.length === 0) {
    body.innerHTML = '<p style="text-align:center;color:#555;padding:20px;">این پاسخ نیازی به تصحیح دستی ندارد.</p>';
    return;
  }

  body.innerHTML = targets.map(idx => {
    const a = resp.answers[idx];
    return `
      <div class="manual-grade-block">
        <div class="manual-grade-q">${toPersian(idx + 1)}. ${escapeHtml(a.text || '')}</div>
        <div class="manual-grade-answer">پاسخ: ${escapeHtml(a.userAnswer || '—')}</div>
        <div class="manual-grade-range">بازه مجاز: ۰ تا ${toPersian(a.maxScore ?? 0)}</div>

        <label class="manual-grade-label">امتیاز</label>
        <input type="number" step="0.01" min="0" max="${a.maxScore ?? 0}"
               id="manualInput_${idx}"
               class="manual-grade-input"
               value="${a.manualScore ?? ''}"
               placeholder="امتیاز">

        <label class="manual-grade-label">توضیح تصحیح (اختیاری)</label>
        <textarea id="manualNote_${idx}" class="manual-grade-note"
                  placeholder="توضیح تصحیح (اختیاری)">${escapeHtml(a.manualNote || '')}</textarea>

        <button class="manual-grade-submit" onclick="saveManualScore('${exam.id}','${resp.id}',${idx})">
          ثبت تصحیح
        </button>
      </div>
    `;
  }).join('');

  const modal = document.getElementById('manualGradeModal');
  if (modal) modal.classList.add('active');
}

function closeManualGradeModal() {
  const modal = document.getElementById('manualGradeModal');
  if (modal) modal.classList.remove('active');
}

function saveManualScore(examId, respId, answerIdx) {
  const exam = appData.exams.find(e => e.id === examId);
  if (!exam) return;
  const resp = (exam.responses || []).find(r => r.id === respId);
  if (!resp) return;
  const a = resp.answers[answerIdx];
  if (!a) return;

  const input = document.getElementById('manualInput_' + answerIdx);
  const note = document.getElementById('manualNote_' + answerIdx);

  let val = parseFloat(faNumToEn(input?.value)) || 0;
  const maxSc = parseFloat(a.maxScore) || 0;
  if (val < 0) val = 0;
  if (val > maxSc) val = maxSc;

  a.manualScore = val;
  a.score = val;
  a.manualNote = note?.value || '';
  a.auto = true;
  a.needsManual = false;
  a.isCorrect = val >= maxSc && maxSc > 0;

  /* بازمحاسبه */
  let totalMax = 0, totalUser = 0;
  resp.answers.forEach(x => {
    totalMax += parseFloat(x.maxScore) || 0;
    totalUser += parseFloat(x.score) || 0;
  });
  resp.totalMaxScore = totalMax;
  resp.totalScore = totalUser;
  resp.pct = totalMax > 0 ? Math.max(0, Math.min(100, Math.round(totalUser / totalMax * 100))) : 0;
  resp.manualCount = resp.answers.filter(x => x.needsManual).length;

  saveData();
  closeManualGradeModal();

  /* به‌روزرسانی مودال جزئیات اگر باز است */
  if (document.getElementById('resultModal')?.classList.contains('active')) {
    showResultDetail(examId, respId);
  }

  renderExamResults();
  showToast('تصحیح ثبت شد', 'fa-check-circle');
}

function deleteResponse(examId, respId) {
  showGraphicModal('warn', 'حذف پاسخ', 'آیا از حذف این پاسخ مطمئن هستید؟', () => {
    const exam = appData.exams.find(e => e.id === examId);
    if (!exam) return;
    exam.responses = (exam.responses || []).filter(r => r.id !== respId);
    saveData();
    closeGraphicModal();
    renderExamResults();
    showToast('پاسخ حذف شد', 'fa-trash-can');
  });
}

function exportReport(exam) {
  if (!exam) return;
  const rows = (exam.responses || []).map(r => {
    const name = (r.studentName || '').replace(/"/g, '""');
    const date = (r.date || '').replace(/"/g, '""');
    return `"${name}",${r.pct || 0}%,"${date}"`;
  }).join('\n');
  const blob = new Blob(['\uFEFFنام,درصد,تاریخ\n' + rows], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = (exam.title || 'exam') + '-report.csv';
  a.click();
  showToast('گزارش دانلود شد', 'fa-file-arrow-down');
}