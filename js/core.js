/* ============================================================
   core.js — هسته مشترک بین پنل مدیریت و صفحه آزمون
   شامل: متغیرهای سراسری، localStorage، ابزارهای کمکی،
   توست، مودال گرافیکی، اعداد فارسی، sanitize
   ============================================================ */

/* ===== کلید ذخیره‌سازی ===== */
const STORAGE_KEY = 'nazrato_exam_v21';

/* ===== متغیرهای سراسری ===== */
let appData = { exams: [], settings: {} };

let currentExam = null;
let preQuestions = [];
let mainQuestions = [];
let detailBgData = '';

let editingQuestion = null;
let currentMain = 'exams';
let currentExamTab = 'questions';
let isStudentView = false;
let isPreviewMode = false;

let timerInterval = null;
let timeLeft = 0;
let selectedAnswers = {};
let currentQIndex = 0;
let stage = 'intro';

let calYear = 1405;
let calMonth = 9;
let calSelectedDay = 26;
let calTarget = 'start';

let draggedItem = null;
let draggedSection = null;
let draggedIdx = null;

let wizardStep = 1;
let wizardData = {};

let currentQuestionImageData = '';

/* ===== انواع سوال ===== */
const QUESTION_TYPES = [
  { key: 'single',   name: 'تک پاسخی',      desc: 'انتخاب یک گزینه',        icon: 'fa-regular fa-square-check',       group: 'choice' },
  { key: 'multiple', name: 'چند پاسخی',     desc: 'انتخاب بیش از یک گزینه',  icon: 'fa-solid fa-list-check',           group: 'choice' },
  { key: 'short',    name: 'متنی کوتاه',    desc: 'متن تک خطی',             icon: 'fa-regular fa-rectangle-list',     group: 'text'   },
  { key: 'long',     name: 'متنی بلند',     desc: 'متن چند خطی',            icon: 'fa-regular fa-file-lines',         group: 'text'   },
  { key: 'date',     name: 'انتخاب تاریخ',  desc: 'انتخاب تاریخ شمسی',      icon: 'fa-regular fa-calendar',           group: 'input'  },
  { key: 'score',    name: 'امتیازدهی',     desc: 'ثبت امتیاز در محدوده مشخص', icon: 'fa-regular fa-star',          group: 'range'  },
  { key: 'province', name: 'انتخاب استان',  desc: 'انتخاب یک استان',        icon: 'fa-regular fa-compass',            group: 'choice' },
  { key: 'number',   name: 'عددی',          desc: 'ثبت عدد در محدوده مشخص', icon: 'fa-solid fa-hashtag',              group: 'range'  },
  { key: 'rank',     name: 'رتبه‌بندی',     desc: 'رتبه‌بندی گزینه‌های موجود', icon: 'fa-solid fa-arrow-down-wide-short', group: 'choice' },
  { key: 'dropdown', name: 'لیست کشویی',    desc: 'انتخاب یک گزینه از لیست', icon: 'fa-regular fa-square-caret-down',  group: 'choice' },
  { key: 'national', name: 'کد ملی',        desc: 'ثبت کد ملی ده‌رقمی',     icon: 'fa-regular fa-id-card',            group: 'text'   },
  { key: 'phone',    name: 'شماره تلفن',    desc: 'ثبت شماره تلفن',         icon: 'fa-solid fa-phone',                group: 'text'   }
];

/* ===== داده‌های کمکی ===== */
const PROVINCES = [
  'تهران','اصفهان','فارس','خراسان رضوی','آذربایجان شرقی',
  'گیلان','مازندران','خوزستان','کرمان','البرز'
];
const PERSIAN_MONTHS = [
  'فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور',
  'مهر','آبان','آذر','دی','بهمن','اسفند'
];
const PERSIAN_DOW = ['ش','ی','د','س','چ','پ','ج'];

/* ===== ابزارهای عددی و متنی ===== */

/** تبدیل اعداد لاتین به فارسی */
function toPersian(n) {
  return String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
}

/** تبدیل اعداد فارسی و عربی به لاتین */
function faNumToEn(s) {
  return String(s || '')
    .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
    .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
}

/** امن‌سازی HTML */
function escapeHtml(s) {
  return String(s || '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

/** پاک‌سازی HTML از تگ‌ها و رویدادهای خطرناک */
function sanitizeHtml(html) {
  const div = document.createElement('div');
  div.innerHTML = html;
  div.querySelectorAll('script,iframe,object,embed,link,style').forEach(el => el.remove());
  div.querySelectorAll('*').forEach(el => {
    [...el.attributes].forEach(attr => {
      if (
        attr.name.startsWith('on') ||
        attr.value.trim().toLowerCase().startsWith('javascript:')
      ) {
        el.removeAttribute(attr.name);
      }
    });
  });
  return div.innerHTML;
}

/** بُر زدن آرایه */
function shuffleArray(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** دریافت اطلاعات نوع سوال */
function typeInfo(k) {
  return QUESTION_TYPES.find(t => t.key === k) || QUESTION_TYPES[0];
}

/* ===== ذخیره‌سازی ===== */

function loadData() {
  try {
    const r = localStorage.getItem(STORAGE_KEY);
    if (r) {
      const p = JSON.parse(r);
      if (p && typeof p === 'object') appData = p;
    }
  } catch (e) {
    console.warn('خطا در خواندن داده‌ها:', e);
  }
}

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
  } catch (e) {
    console.warn('خطا در ذخیره داده‌ها:', e);
  }
  // ذخیره محلی همچنان حفظ می‌شود؛ در صورت ورود مدیر، تغییرات به Supabase نیز می‌روند.
  if (window.NazratoCloud && !window.NazratoCloud.localMode) {
    window.NazratoCloud.syncAll(appData.exams || []).catch(e => console.error('خطای همگام‌سازی:', e));
  }
}

/* ===== توست ===== */

function showToast(m, icon = 'fa-circle-check') {
  const t = document.getElementById('toast');
  if (!t) return;
  t.innerHTML = `<i class="fa-solid ${icon}"></i><span>${escapeHtml(m)}</span>`;
  t.classList.add('show');
  clearTimeout(window.__tt);
  window.__tt = setTimeout(() => t.classList.remove('show'), 2400);
}

/* ===== مودال گرافیکی ===== */

function showGraphicModal(type, title, text, onConfirm = null) {
  const icons = {
    warn: 'fa-triangle-exclamation',
    success: 'fa-circle-check',
    info: 'fa-circle-info',
    error: 'fa-circle-xmark'
  };
  const body = document.getElementById('graphicModalBody');
  if (!body) return;

  body.innerHTML = `
    <div class="modal-msg">
      <div class="m-icon">
        <i class="fa-solid ${icons[type] || 'fa-circle-info'}"></i>
      </div>
      <h4>${escapeHtml(title)}</h4>
      <p>${escapeHtml(text)}</p>
      <div class="modal-actions">
        ${onConfirm ? '<button class="btn btn-cancel" onclick="closeGraphicModal()">انصراف</button>' : ''}
        <button class="btn btn-primary" onclick="${onConfirm ? 'window.__confirmAction()' : 'closeGraphicModal()'}">
          ${onConfirm ? 'تأیید' : 'باشه'}
        </button>
      </div>
    </div>
  `;

  window.__confirmAction = onConfirm || closeGraphicModal;
  document.getElementById('graphicModal').classList.add('active');
}

function closeGraphicModal() {
  const m = document.getElementById('graphicModal');
  if (m) m.classList.remove('active');
  window.__confirmAction = null;
}

/* ===== کپی متن ===== */

function copyText(t) {
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(t).catch(() => fallbackCopy(t));
  } else {
    fallbackCopy(t);
  }
}

function fallbackCopy(t) {
  const ta = document.createElement('textarea');
  ta.value = t;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); } catch (e) {}
  document.body.removeChild(ta);
}

/* ===== وضعیت ذخیره‌نشده ===== */

function markDirty() {
  const el = document.getElementById('saveFloat');
  if (el) el.classList.add('show');
}

function clearDirty() {
  const el = document.getElementById('saveFloat');
  if (el) el.classList.remove('show');
}

/* ===== بستن شیت‌ها و مودال‌ها با کلیک بیرون ===== */
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.sheet-overlay').forEach(ov => {
    ov.addEventListener('click', function (e) {
      if (e.target === this) this.classList.remove('active');
    });
  });

  document.querySelectorAll('.modal-overlay').forEach(ov => {
    ov.addEventListener('click', function (e) {
      if (e.target === this) this.classList.remove('active');
    });
  });

  const wiz = document.getElementById('wizardOverlay');
  if (wiz) {
    wiz.addEventListener('click', function (e) {
      if (e.target === this && typeof requestCloseWizard === 'function') {
        requestCloseWizard();
      }
    });
  }
});