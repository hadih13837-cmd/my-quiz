/* ============================================================
   results.js — نتایج، پاسخ‌دهندگان، خروجی CSV
   با اتصال به سرور Supabase (خواندن پاسخ‌ها از سرور)
   ============================================================ */

/* ===== رندر نتایج آزمون ===== */
async function renderExamResults() {
  const exam = currentExam;
  if (!exam) return;

  /* ابتدا از localStorage نمایش بده (سریع) */
  renderResultsUI(exam, exam.responses || []);

  /* سپس از سرور بخوان و به‌روزرسانی کن */
  if (typeof initSupabase === 'function') {
    try {
      const client = initSupabase();
      if (!client) return;

      /* پیدا کردن شناسه دیتابیس آزمون */
      const { data: examRow } = await client
        .from('exams')
        .select('id')
        .eq('public_id', exam.id)
        .single();

      if (!examRow) return;

      /* خواندن پاسخ‌ها از سرور */
      const { data: responses, error } = await client
        .from('exam_responses')
        .select('*')
        .eq('exam_id', examRow.id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      /* تبدیل به فرمت مورد انتظار برنامه */
      const serverResponses = (responses || []).map(r => ({
        id: 'srv_' + r.id,
        studentName: r.student_name || 'ناشناس',
        date: r.created_at ? new Date(r.created_at).toLocaleString('fa-IR') : '',
        autoCorrect: r.auto_correct || 0,
        autoTotal: r.auto_total || 0,
        pct: r.percentage || 0,
        answers: r.answers || [],
        fromServer: true
      }));

      /* ادغام با پاسخ‌های محلی (بدون تکرار) */
      const localResponses = (exam.responses || []).filter(r => !r.fromServer);
      const merged = [...serverResponses, ...localResponses];

      renderResultsUI(exam, merged);
    } catch (e) {
      console.warn('خطا در خواندن نتایج از سرور:', e);
    }
  }
}

/* ===== رندر UI نتایج ===== */
function renderResultsUI(exam, resps) {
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

  list.innerHTML = resps.map(r => `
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
async function showResultDetail(examId, respId) {
  const exam = appData.exams.find(e => e.id === examId);
  if (!exam) return;

  let resp = null;

  /* ۱. جستجو در localStorage */
  resp = (exam.responses || []).find(r => r.id === respId);

  /* ۲. اگر پیدا نشد و از سرور است، از Supabase بخوان */
  if (!resp && respId.startsWith('srv_') && typeof initSupabase === 'function') {
    try {
      const client = initSupabase();
      if (client) {
        const serverId = respId.replace('srv_', '');
        const { data } = await client
          .from('exam_responses')
          .select('*')
          .eq('id', serverId)
          .single();

        if (data) {
          resp = {
            id: 'srv_' + data.id,
            studentName: data.student_name || 'ناشناس',
            date: data.created_at ? new Date(data.created_at).toLocaleString('fa-IR') : '',
            autoCorrect: data.auto_correct || 0,
            autoTotal: data.auto_total || 0,
            pct: data.percentage || 0,
            answers: data.answers || []
          };
        }
      }
    } catch (e) {
      console.warn('خطا در خواندن جزئیات از سرور:', e);
    }
  }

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

/* ===== خروجی CSV (با خواندن از سرور) ===== */
async function exportReport(exam) {
  if (!exam) return;

  let resps = exam.responses || [];

  /* تلاش برای خواندن از سرور */
  if (typeof initSupabase === 'function') {
    try {
      const client = initSupabase();
      if (client) {
        const { data: examRow } = await client
          .from('exams')
          .select('id')
          .eq('public_id', exam.id)
          .single();

        if (examRow) {
          const { data: serverResps } = await client
            .from('exam_responses')
            .select('*')
            .eq('exam_id', examRow.id)
            .order('created_at', { ascending: false });

          if (serverResps && serverResps.length > 0) {
            const serverList = serverResps.map(r => ({
              studentName: r.student_name || 'ناشناس',
              pct: r.percentage || 0,
              date: r.created_at ? new Date(r.created_at).toLocaleString('fa-IR') : ''
            }));

            const localList = resps.filter(r => !r.fromServer);
            resps = [...serverList, ...localList];
          }
        }
      }
    } catch (e) {
      console.warn('خطا در خواندن از سرور برای گزارش:', e);
    }
  }

  const rows = resps.map(r => {
    const name = (r.studentName || '').replace(/"/g, '""');
    const date = (r.date || '').replace(/"/g, '""');
    return `"${name}",${r.pct || 0}%,"${date}"`;
  }).join('\n');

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