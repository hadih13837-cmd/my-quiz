/* ============================================================
   results.js — نتایج، پاسخ‌دهندگان، خروجی CSV
   شامل: رندر نتایج آزمون، لیست پاسخ‌دهندگان، جزئیات پاسخ،
   خروجی CSV با BOM
   ============================================================ */

/* ===== رندر نتایج آزمون ===== */
function renderExamResults() {
  const exam = currentExam;
  if (!exam) return;

  const resps = exam.responses || [];

  const avg = resps.length
    ? Math.round(resps.reduce((s, r) => s + (r.pct || 0), 0) / resps.length)
    : 0;

  const max = resps.length
    ? Math.max(...resps.map(r => r.pct || 0))
    : 0;

  const cards = document.getElementById('examResultCards');
  if (cards) {
    cards.innerHTML = `
      <div class="result-big">
        <div class="r-num">${toPersian(resps.length)}</div>
        <div class="r-lbl">پاسخ‌ها</div>
      </div>
      <div class="result-big">
        <div class="r-num">${toPersian(avg)}٪</div>
        <div class="r-lbl">میانگین امتیاز</div>
      </div>
      <div class="result-big">
        <div class="r-num">${toPersian(max)}٪</div>
        <div class="r-lbl">بالاترین سطح نمره</div>
      </div>
      <div class="result-big">
        <div class="r-num">${toPersian((exam.mainQuestions || []).length)}</div>
        <div class="r-lbl">تعداد سوالات آزمون</div>
      </div>
    `;
  }

  const list = document.getElementById('examResponderList');
  if (!list) return;

  if (resps.length === 0) {
    list.innerHTML = '<div class="illus-card"><p>هنوز پاسخی ثبت نشده است.</p></div>';
    return;
  }

  list.innerHTML = resps.slice().reverse().map(r => `
    <div class="list-card" onclick="showResultDetail('${exam.id}','${r.id}')">
      <div class="lc-right">
        <div class="lc-title">${escapeHtml(r.studentName || 'ناشناس')}</div>
        <div class="lc-date">${escapeHtml(r.date || '')}</div>
      </div>
      <div class="lc-left">
        <div class="lc-status st-published">${toPersian(r.pct || 0)}٪</div>
        <div class="lc-answers">
          ${toPersian(r.autoCorrect || 0)}/${toPersian(r.autoTotal || 0)}
        </div>
      </div>
    </div>
  `).join('');
}

/* ===== نمایش جزئیات یک پاسخ‌دهنده ===== */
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
      if (a.isCorrect) {
        cls = 'correct';
        st = '<span class="lc-status st-published">صحیح</span>';
      } else {
        cls = 'wrong';
        st = '<span class="lc-status" style="background:#fee2e2;color:#991b1b">نادرست</span>';
      }
    } else {
      st = '<span class="lc-status st-done">نیاز به تصحیح</span>';
    }

    return `
      <div class="answer-row ${cls}">
        <div class="answer-q">${toPersian(idx + 1)}. ${escapeHtml(a.text || '')}</div>
        <div class="answer-line">
          <span class="lbl">پاسخ کاربر:</span>
          <span>${escapeHtml(a.userAnswer || '—')}</span>
        </div>
        <div class="answer-line">
          <span class="lbl">پاسخ صحیح:</span>
          <span>${escapeHtml(a.correctAnswer || '—')}</span>
        </div>
        ${st}
      </div>
    `;
  }).join('');

  body.innerHTML = `
    <div style="margin-bottom:12px">
      <div style="font-weight:800;font-size:1.05rem">
        ${escapeHtml(resp.studentName || 'ناشناس')}
      </div>
      <div style="font-size:.78rem;color:var(--muted)">
        ${escapeHtml(exam.title || '')} • ${escapeHtml(resp.date || '')}
      </div>
    </div>

    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:14px">
      <div class="result-big" style="padding:12px;margin:0">
        <div class="r-num">${toPersian(resp.autoCorrect || 0)}</div>
        <div class="r-lbl" style="font-size:.72rem">صحیح</div>
      </div>
      <div class="result-big" style="padding:12px;margin:0">
        <div class="r-num">${toPersian(resp.autoTotal || 0)}</div>
        <div class="r-lbl" style="font-size:.72rem">کل</div>
      </div>
      <div class="result-big" style="padding:12px;margin:0">
        <div class="r-num">${toPersian(resp.pct || 0)}٪</div>
        <div class="r-lbl" style="font-size:.72rem">درصد</div>
      </div>
    </div>

    ${answersHtml}
  `;

  const modal = document.getElementById('resultModal');
  if (modal) modal.classList.add('active');
}

/* ===== خروجی CSV ===== */
function exportReport(exam) {
  if (!exam) return;

  const rows = (exam.responses || []).map(r => {
    const name = (r.studentName || '').replace(/"/g, '""');
    const date = (r.date || '').replace(/"/g, '""');
    return `"${name}",${r.pct || 0}%,"${date}"`;
  }).join('\n');

  /* BOM برای نمایش صحیح فارسی در Excel */
  const blob = new Blob(
    ['\uFEFFنام,درصد,تاریخ\n' + rows],
    { type: 'text/csv;charset=utf-8' }
  );

  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = (exam.title || 'exam') + '-report.csv';
  a.click();

  showToast('گزارش دانلود شد', 'fa-file-arrow-down');
}

/* ===== بستن مودال نتیجه ===== */
function closeResultModal() {
  const modal = document.getElementById('resultModal');
  if (modal) modal.classList.remove('active');
}