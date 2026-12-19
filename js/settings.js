/* ============================================================
   settings.js — تنظیمات آزمون و تقویم شمسی
   شامل: تب‌های تنظیمات، حالت نمایش، احراز هویت، زمان‌بندی،
   حد نصاب‌ها، آپلود پس‌زمینه، تقویم شمسی دقیق
   ============================================================ */

/* ===== تغییر تب تنظیمات (اصلی / بیشتر) ===== */
function switchSettingsTab(t) {
  const mainBtn = document.getElementById('tabMainBtn');
  const moreBtn = document.getElementById('tabMoreBtn');
  const mainTab = document.getElementById('settingsMain');
  const moreTab = document.getElementById('settingsMore');

  if (mainBtn) mainBtn.classList.toggle('active', t === 'main');
  if (moreBtn) moreBtn.classList.toggle('active', t === 'more');
  if (mainTab) mainTab.classList.toggle('hidden', t !== 'main');
  if (moreTab) moreTab.classList.toggle('hidden', t !== 'more');
}

/* ===== حالت نمایش فرم ===== */
function setDisplayMode(mode, silent) {
  if (!silent) {
    if (!currentExam.settings) currentExam.settings = {};
    currentExam.settings.formDisplay = mode;
    markDirty();
  }

  const stepBtn = document.getElementById('displayStepBtn');
  const allBtn = document.getElementById('displayAllBtn');

  if (stepBtn) stepBtn.classList.toggle('active', mode === 'step');
  if (allBtn) allBtn.classList.toggle('active', mode === 'all');
}

/* ===== حالت احراز هویت ===== */
function setAuthMode(mode, silent) {
  if (!silent) {
    if (!currentExam.settings) currentExam.settings = {};
    currentExam.settings.auth = mode;
    markDirty();
  }

  const noneBtn = document.getElementById('authNoneBtn');
  const messengerBtn = document.getElementById('authMessengerBtn');
  const smsBtn = document.getElementById('authSmsBtn');

  if (noneBtn) noneBtn.classList.toggle('active', mode === 'none');
  if (messengerBtn) messengerBtn.classList.toggle('active', mode === 'messenger');
  if (smsBtn) smsBtn.classList.toggle('active', mode === 'sms');
}

/* ===== حالت زمان‌بندی ===== */
function setTimingMode(mode, silent) {
  if (!silent) {
    if (!currentExam.settings) currentExam.settings = {};
    currentExam.settings.timing = mode;
    markDirty();
  }

  const noneBtn = document.getElementById('timingNoneBtn');
  const totalBtn = document.getElementById('timingTotalBtn');
  const perBtn = document.getElementById('timingPerBtn');
  if (noneBtn) noneBtn.classList.toggle('active', mode === 'none');
  if (totalBtn) totalBtn.classList.toggle('active', mode === 'total');
  if (perBtn) perBtn.classList.toggle('active', mode === 'per');

  const extra = document.getElementById('timingExtraFields');
  if (!extra) return;

  if (mode === 'total') {
    const cur = toPersian(currentExam?.settings?.totalTime || currentExam?.duration || 20);
    extra.innerHTML = `
      <div class="field-label">زمان کل (دقیقه)</div>
      <div class="field-box">
        <input type="number" id="totalTimeInput" value="${cur}" min="1"
               oninput="if(currentExam){currentExam.settings.totalTime=parseInt(faNumToEn(this.value))||20;currentExam.duration=currentExam.settings.totalTime;markDirty();}"
               onchange="if(currentExam){currentExam.settings.totalTime=parseInt(faNumToEn(this.value))||20;currentExam.duration=currentExam.settings.totalTime;saveData();}">
      </div>
    `;
  } else if (mode === 'per') {
    const cur = toPersian(currentExam?.settings?.perQuestion || 60);
    extra.innerHTML = `
      <div class="field-label">زمان هر سوال (ثانیه)</div>
      <div class="field-box">
        <input type="number" id="perTimeInput" value="${cur}" min="1"
               oninput="if(currentExam){currentExam.settings.perQuestion=parseInt(faNumToEn(this.value))||60;markDirty();}"
               onchange="if(currentExam){currentExam.settings.perQuestion=parseInt(faNumToEn(this.value))||60;saveData();}">
      </div>
    `;
  } else {
    extra.innerHTML = '';
  }
}


/* ===== حد نصاب‌ها ===== */
function renderThresholds() {
  const list = document.getElementById('thresholdList');
  if (!list) return;

  const arr = currentExam?.thresholds || [];

  list.innerHTML = arr.map((t, i) => `
    <div class="threshold-row">
      <span style="font-size:.78rem;font-weight:700;color:#444">
        نمره کمتر از ${toPersian(t.max)}
      </span>
      <input type="text" value="${escapeHtml(t.text)}"
             oninput="updateThreshold(${i},this.value)"
             placeholder="متن پایانی...">
      <button class="threshold-btn" onclick="deleteThreshold(${i})">
        <i class="fa-solid fa-trash-can"></i>
      </button>
    </div>
  `).join('');
}

function addThreshold() {
  if (!currentExam) return;
  currentExam.thresholds = currentExam.thresholds || [];
  currentExam.thresholds.push({
    max: currentExam.thresholds.length + 1,
    text: 'متن پایانی...'
  });
  markDirty();
  renderThresholds();
}

function updateThreshold(i, val) {
  if (currentExam?.thresholds?.[i]) {
    currentExam.thresholds[i].text = val;
    markDirty();
  }
}

function deleteThreshold(i) {
  if (currentExam?.thresholds) {
    currentExam.thresholds.splice(i, 1);
    markDirty();
    renderThresholds();
  }
}

/* ===== پیش‌نمایش پس‌زمینه آزمون ===== */
function updateBgPreviewBox(bg) {
  const box = document.getElementById('bgBox');
  if (!box) return;

  let prev = box.querySelector('.media-preview');
  if (bg) {
    if (!prev) {
      prev = document.createElement('div');
      prev.className = 'media-preview';
      box.appendChild(prev);
    }
    prev.style.backgroundImage = `url(${bg})`;
  } else if (prev) {
    prev.remove();
  }
}

/* ============================================================
   تقویم شمسی
   ============================================================ */

function openDateTimePicker(target) {
  calTarget = target;

  const title = document.getElementById('dateTimeTitle');
  if (title) {
    title.textContent = target === 'start'
      ? 'زمان آغاز پاسخ‌دهی به آزمون'
      : 'زمان پایان پاسخ‌دهی به آزمون';
  }

  renderCalendar();

  const sheet = document.getElementById('dateTimeSheet');
  if (sheet) sheet.classList.add('active');
}

/* --- تشخیص سال کبیسه شمسی --- */
function isJalaliLeap(jy) {
  return ((((jy - 474) % 2820) + 474 + 38) * 682) % 2816 < 682;
}

/* --- تعداد روزهای ماه شمسی --- */
function jalaliMonthDays(jy, jm) {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isJalaliLeap(jy) ? 30 : 29;
}

/* --- تبدیل جلالی به میلادی --- */
function jalaliToGregorian(jy, jm, jd) {
  let jy2 = jy - 979;
  let jm2 = jm - 1;
  let jd2 = jd;

  let j_day_no = 365 * jy2 + Math.floor(jy2 / 33) * 8 + Math.floor(((jy2 % 33) + 3) / 4);
  for (let i = 0; i < jm2; i++) {
    j_day_no += [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, 30, 29][i];
  }
  j_day_no += jd2 - 1;

  let g_day_no = j_day_no + 79;
  let gy = 1600 + 400 * Math.floor(g_day_no / 146097);
  g_day_no %= 146097;

  if (g_day_no >= 36525) {
    g_day_no--;
    let n = Math.floor(g_day_no / 36524);
    gy += 100 * n;
    g_day_no %= 36524;
    if (g_day_no >= 36525) g_day_no = 36524;
  }

  gy += 4 * Math.floor(g_day_no / 1461);
  g_day_no %= 1461;

  if (g_day_no >= 366) {
    g_day_no--;
    gy += Math.floor(g_day_no / 365);
    g_day_no %= 365;
  }

  let gm = 1;
  const g_days = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  for (let i = 0; i < 12; i++) {
    if (g_day_no < g_days[i]) {
      gm = i + 1;
      break;
    }
    g_day_no -= g_days[i];
  }

  return [gy, gm, g_day_no + 1];
}

/* --- رندر تقویم --- */
function renderCalendar() {
  const monthLabel = document.getElementById('calMonthLabel');
  if (monthLabel) {
    monthLabel.textContent = PERSIAN_MONTHS[calMonth] + ' ' + toPersian(calYear);
  }

  const grid = document.getElementById('calGrid');
  if (!grid) return;

  let html = PERSIAN_DOW.map(d => `<div class="cal-dow">${d}</div>`).join('');

  /* روز اول ماه (۰=شنبه) */
  const g = jalaliToGregorian(calYear, calMonth + 1, 1);
  const firstDow = (new Date(g[0], g[1] - 1, g[2]).getDay() + 1) % 7;

  for (let i = 0; i < firstDow; i++) {
    html += '<div class="cal-day empty"></div>';
  }

  const days = jalaliMonthDays(calYear, calMonth + 1);
  for (let d = 1; d <= days; d++) {
    html += `
      <button type="button"
              class="cal-day ${d === calSelectedDay ? 'selected' : ''}"
              onclick="selectCalDay(${d})">
        ${toPersian(d)}
      </button>
    `;
  }

  grid.innerHTML = html;
}

function selectCalDay(d) {
  calSelectedDay = d;
  renderCalendar();
}

function calPrevMonth() {
  calMonth--;
  if (calMonth < 0) {
    calMonth = 11;
    calYear--;
  }
  calSelectedDay = 1;
  renderCalendar();
}

function calNextMonth() {
  calMonth++;
  if (calMonth > 11) {
    calMonth = 0;
    calYear++;
  }
  calSelectedDay = 1;
  renderCalendar();
}

/* --- ذخیره تاریخ و ساعت --- */
function saveDateTime() {
  const hEl = document.getElementById('calHour');
  const mEl = document.getElementById('calMinute');
  if (!hEl || !mEl) return;

  const h = faNumToEn(hEl.value).padStart(2, '0');
  const m = faNumToEn(mEl.value).padStart(2, '0');

  const val = `${toPersian(calYear)}/${toPersian(String(calMonth + 1).padStart(2, '0'))}/${toPersian(String(calSelectedDay).padStart(2, '0'))} - ${toPersian(h)}:${toPersian(m)}`;

  const iso = new Date(
    ...jalaliToGregorian(calYear, calMonth + 1, calSelectedDay),
    parseInt(h),
    parseInt(m)
  ).toISOString();

  /* اگر در ویزارد هستیم */
  if (wizardStep === 3 && document.getElementById('wizardOverlay')?.classList.contains('active')) {
    if (calTarget === 'start') {
      wizardData.startTime = val;
      wizardData.startISO = iso;
      const el = document.getElementById('wizStartTimeDisplay');
      if (el) { el.textContent = val; el.style.color = '#111'; }
    } else {
      wizardData.endTime = val;
      wizardData.endISO = iso;
      const el = document.getElementById('wizEndTimeDisplay');
      if (el) { el.textContent = val; el.style.color = '#111'; }
    }
  }
  /* وگرنه در صفحه جزئیات آزمون */
  else if (currentExam) {
    currentExam.settings = currentExam.settings || {};
    if (calTarget === 'start') {
      currentExam.settings.startTime = val;
      currentExam.settings.startISO = iso;
      const el = document.getElementById('detailStartTimeDisplay');
      if (el) { el.textContent = val; el.style.color = '#111'; }
    } else {
      currentExam.settings.endTime = val;
      currentExam.settings.endISO = iso;
      const el = document.getElementById('detailEndTimeDisplay');
      if (el) { el.textContent = val; el.style.color = '#111'; }
    }
    saveData();
    markDirty();
  }

  closeSheet('dateTimeSheet');
  showToast('تاریخ و ساعت ذخیره شد', 'fa-calendar-check');
}

/* --- پاک کردن تاریخ --- */
function clearDateTime() {
  if (currentExam) {
    currentExam.settings = currentExam.settings || {};

    if (calTarget === 'start') {
      currentExam.settings.startTime = '';
      currentExam.settings.startISO = '';
      const el = document.getElementById('detailStartTimeDisplay');
      if (el) { el.textContent = 'برای انتخاب کلیک کنید'; el.style.color = '#888'; }
    } else {
      currentExam.settings.endTime = '';
      currentExam.settings.endISO = '';
      const el = document.getElementById('detailEndTimeDisplay');
      if (el) { el.textContent = 'برای انتخاب کلیک کنید'; el.style.color = '#888'; }
    }

    saveData();
    markDirty();
  }
  closeSheet('dateTimeSheet');
}