/* ============================================================
   results.js — نتایج، پاسخ‌دهندگان، خروجی CSV، تصحیح دستی
   ============================================================ */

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

  /* جدول مطابق تصویر دوم */
  list.innerHTML = `
    <div style="background:#fff;border-radius:20px;overflow:hidden;box-shadow:var(--shadow);">
      <table style="width:100%;border-collapse:collapse;font-size:.84rem;">
        <thead>
          <tr style="background:#ff9e64;color:#111;">
            <th style="padding:12px 10px;text-align:right;">#</th>
            <th style="padding:12px 10px;text-align:right;">پاسخ‌دهنده</th>
            <th style="padding:12px 10px;text-align:center;">تلاش</th>
            <th style="padding:12px 10px;text-align:center;">تاریخ ثبت پاسخ</th>
            <th style="padding:12px 10px;text-align:center;">امتیاز</th>
            <th style="padding:12px 10px;text-align:center;">وضعیت تصحیح</th>
            <th style="padding:12px 10px;text-align:center;">عملیات</th>
          </tr>
        </thead>
        <tbody>
          ${resps.slice().reverse().map((r, i) => {
            const status = r.manualCount > 0
              ? '<span style="background:#e5e7eb;color:#374151;padding:4px 10px;border-radius:14px;font-size:.72rem;font-weight:700;">نیازمند تصحیح دستی</span>'
              : '<span style="background:#dcfce7;color:#166534;padding:4px 10px;border-radius:14px;font-size:.72rem;font-weight:700;">تصحیح شده</span>';

            return `
              <tr style="border-bottom:1px solid #f0eae4;">
                <td style="padding:12px 10px;">${toPersian(i + 1)}</td>
                <td style="padding:12px 10px;font-weight:700;">${escapeHtml(r.studentName || 'ناشناس')}</td>
                <td style="padding:12px 10px;text-align:center;">${toPersian(r.attempt || 1)}</td>
                <td style="padding:12px 10px;text-align:center;color:#555;">${escapeHtml(r.date || '')}</td>
                <td style="padding:12px 10px;text-align:center;font-weight:800;">${toPersian(r.totalScore ?? 0)} / ${toPersian(r.totalMaxScore ?? 0)}</td>
                <td style="padding:12px 10px;text-align:center;">${status}</td>
                <td style="padding:12px 10px;text-align:center;">
                  <button onclick="showResultDetail('${exam.id}','${r.id}')" style="border:none;background:#cfe8ff;color:#0b5cab;width:34px;height:34px;border-radius:10px;cursor:pointer;margin-left:4px;"><i class="fa-solid fa-eye"></i></button>
                  <button onclick="deleteResponse('${exam.id}','${r.id}')" style="border:none;background:#ffd6d6;color:#c62828;width:34px;height:34px;border-radius:10px;cursor:pointer;"><i class="fa-regular fa-trash-can"></i></button>
                </td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

/* ===== نمایش جزئیات پاسخ + تصحیح دستی ===== */
function showResultDetail(examId, respId) {
  const exam = appData.exams.find(e => e.id === examId);
  if (!exam) return;
  const resp = (exam.responses || []).find(r => r.id === respId);
  if (!resp) return;

  const body = document.getElementById('resultModalBody');
  if (!body) return;

  const answersHtml = (resp.answers || []).map((a, idx) => {
    let cls = 'neutral';
    let st = '';
    if (a.auto) {
      if (a.isCorrect) { cls = 'correct'; st = '<span class="lc-status st-published">صحیح</span>'; }
      else { cls = 'wrong'; st = '<span class="lc-status" style="background:#fee2e2;color:#991b1b">نادرست</span>'; }
    } else {
      st = '<span class="lc-status st-done">نیاز به تصحیح</span>';
    }

    /* فیلد تصحیح دستی برای سوالات غیر خودکار */
    const manualHtml = !a.auto ? `
      <div style="margin-top:8px;display:flex;align-items:center;gap:8px;">
        <label style="font-size:.78rem;font-weight:700;">نمره دستی:</label>
        <input type="number" step="0.01" min="0" max="${a.maxScore || 0}" value="${a.manualScore ?? ''}"
               id="manualScore_${idx}"
               style="width:80px;padding:6px 8px;border:1px solid #ddd;border-radius:10px;font-family:'Vazirmatn',sans-serif;">
        <button onclick="saveManualScore('${exam.id}','${resp.id}',${idx})"
                style="background:#ff9e64;color:#111;border:none;padding:6px 12px;border-radius:10px;font-weight:700;cursor:pointer;font-size:.78rem;">
          ثبت نمره
        </button>
      </div>
    ` : '';

    return `
      <div class="answer-row ${cls}">
        <div class="answer-q">${toPersian(idx + 1)}. ${escapeHtml(a.text || '')}</div>
        <div class="answer-line"><span class="lbl">پاسخ کاربر:</span><span>${escapeHtml(a.userAnswer || '—')}</span></div>
        <div class="answer-line"><span class="lbl">پاسخ صحیح:</span><span>${escapeHtml(a.correctAnswer || '—')}</span></div>
        ${st}
        ${manualHtml}
      </div>
    `;
  }).join('');

  body.innerHTML = `
    <div style="margin-bottom:12px">
      <div style="font-weight:800;font-size:1.05rem">${escapeHtml(resp.studentName || 'ناشناس')}</div>
      <div style="font-size:.78rem;color:var(--muted)">${escapeHtml(exam.title || '')} • ${escapeHtml(resp.date || '')}</div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:14px">
      <div class="result-big" style="padding:12px;margin:0"><div class="r-num">${toPersian(resp.autoCorrect || 0)}</div><div class="r-lbl" style="font-size:.72rem">صحیح</div></div>
      <div class="result-big" style="padding:12px;margin:0"><div class="r-num">${toPersian(resp.autoTotal || 0)}</div><div class="r-lbl" style="font-size:.72rem">کل</div></div>
      <div class="result-big" style="padding:12px;margin:0"><div class="r-num">${toPersian(resp.pct || 0)}٪</div><div class="r-lbl" style="font-size:.72rem">درصد</div></div>
    </div>
    ${answersHtml}
  `;

  const modal = document.getElementById('resultModal');
  if (modal) modal.classList.add('active');
}

/* ===== ذخیره نمره دستی ===== */
function saveManualScore(examId, respId, answerIdx) {
  const exam = appData.exams.find(e => e.id === examId);
  if (!exam) return;
  const resp = (exam.responses || []).find(r => r.id === respId);
  if (!resp) return;
  const a = resp.answers[answerIdx];
  if (!a) return;

  const input = document.getElementById('manualScore_' + answerIdx);
  const val = parseFloat(faNumToEn(input?.value)) || 0;

  a.manualScore = val;
  a.score = val;
  a.auto = true;
  a.isCorrect = val >= (a.maxScore || 0);
  a.needsManual = false;

  /* بازمحاسبه درصد */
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
  closeResultModal();
  renderExamResults();
  showToast('نمره دستی ثبت شد', 'fa-check-circle');
}

/* ===== حذف پاسخ ===== */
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

/* ===== خروجی CSV ===== */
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