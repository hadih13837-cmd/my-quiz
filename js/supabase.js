/* ============================================================
   supabase.js — اتصال به Supabase با احراز هویت واقعی
   ============================================================ */

const SUPABASE_URL = 'https://ufwazytgxepsiyyfiyja.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_DPm6IjNZ7qF7j3xLZsM-UA_nCWONC9O';

let supabaseClient = null;

function initSupabase() {
  if (supabaseClient) return supabaseClient;
  if (typeof supabase === 'undefined') return null;
  supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  return supabaseClient;
}

/* ===== دریافت کاربر فعلی ===== */
async function getCurrentUser() {
  const client = initSupabase();
  if (!client) return null;
  const { data: { user } } = await client.auth.getUser();
  return user || null;
}

/* ===== ذخیره آزمون در سرور ===== */
async function saveExamToServer(exam) {
  const client = initSupabase();
  if (!client) return false;

  try {
    const user = await getCurrentUser();
    if (!user) { console.warn('کاربر وارد نشده'); return false; }

    const examRow = {
      public_id: exam.id,
      user_id: user.id,
      title: exam.title || 'آزمون',
      intro_text: exam.introText || '',
      background_url: exam.bg || '',
      duration: exam.duration || 0,
      published: exam.published || false,
      settings: exam.settings || {},
      thresholds: exam.thresholds || []
    };

    const { data: savedExam, error: examError } = await client
      .from('exams')
      .upsert(examRow, { onConflict: 'public_id' })
      .select()
      .single();

    if (examError) throw examError;

    await client.from('questions').delete().eq('exam_id', savedExam.id);

    const allQuestions = [
      ...(exam.preQuestions || []).map((q, i) => ({ ...q, section: 'pre', sort_order: i })),
      ...(exam.mainQuestions || []).map((q, i) => ({ ...q, section: 'main', sort_order: i }))
    ];

    if (allQuestions.length > 0) {
      const questionRows = allQuestions.map(q => ({
        exam_id: savedExam.id,
        section: q.section,
        sort_order: q.sort_order,
        type: q.type,
        text: q.text,
        image_url: q.image || '',
        required: q.required || false,
        pos_score: q.posScore ?? 1,
        neg_score: q.negScore ?? 0,
        randomize_options: q.randomizeOptions || false,
        min_value: q.min ?? null,
        max_value: q.max ?? null,
        options: q.options || []
      }));
      const { error: qError } = await client.from('questions').insert(questionRows);
      if (qError) throw qError;
    }

    return true;
  } catch (e) {
    console.error('خطا در ذخیره آزمون در سرور:', e);
    return false;
  }
}

/* ===== دریافت آزمون‌های کاربر از سرور ===== */
async function loadUserExamsFromServer() {
  const client = initSupabase();
  if (!client) return;

  try {
    const user = await getCurrentUser();
    if (!user) return;

    const { data: exams, error } = await client
      .from('exams')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) throw error;

    if (!exams || exams.length === 0) return;

    /* بازیابی هر آزمون با سوالاتش */
    const serverExams = [];
    for (const ex of exams) {
      const { data: questions } = await client
        .from('questions')
        .select('*')
        .eq('exam_id', ex.id)
        .order('sort_order', { ascending: true });

      const { data: responses } = await client
        .from('exam_responses')
        .select('*')
        .eq('exam_id', ex.id)
        .order('created_at', { ascending: false });

      const preQuestions = (questions || [])
        .filter(q => q.section === 'pre')
        .map(q => ({
          type: q.type, text: q.text, image: q.image_url || '',
          required: q.required, options: q.options || []
        }));

      const mainQuestions = (questions || [])
        .filter(q => q.section === 'main')
        .map(q => ({
          type: q.type, text: q.text, image: q.image_url || '',
          required: q.required,
          posScore: parseFloat(q.pos_score) || 1,
          negScore: parseFloat(q.neg_score) || 0,
          randomizeOptions: q.randomize_options || false,
          min: q.min_value, max: q.max_value,
          options: q.options || []
        }));

      const mappedResponses = (responses || []).map(r => ({
        id: r.id,
        studentName: r.student_name,
        date: new Date(r.created_at).toLocaleString('fa-IR'),
        autoCorrect: r.auto_correct,
        autoTotal: r.auto_total,
        pct: parseFloat(r.percentage) || 0,
        answers: r.answers || [],
        attempt: 1
      }));

      serverExams.push({
        id: ex.public_id,
        title: ex.title,
        introText: ex.intro_text || '',
        bg: ex.background_url || '',
        duration: ex.duration || 0,
        published: ex.published || false,
        settings: ex.settings || {},
        thresholds: ex.thresholds || [],
        preQuestions,
        mainQuestions,
        responses: mappedResponses,
        status: ex.published ? 'published' : 'editing',
        createdAt: new Date(ex.created_at).toLocaleDateString('fa-IR'),
        updatedAt: new Date(ex.updated_at).toLocaleDateString('fa-IR')
      });
    }

    /* ادغام با داده‌های محلی (اگر آزمون محلی جدیدتر است، محلی را نگه دار) */
    const localById = new Map((appData.exams || []).map(e => [e.id, e]));
    serverExams.forEach(se => {
      if (!localById.has(se.id)) {
        appData.exams.push(se);
      } else {
        /* اگر پاسخ‌های سرور بیشتر بود، از سرور استفاده کن */
        const le = localById.get(se.id);
        if ((se.responses?.length || 0) > (le.responses?.length || 0)) {
          le.responses = se.responses;
        }
      }
    });

    saveData();
  } catch (e) {
    console.error('خطا در دریافت آزمون‌های کاربر:', e);
  }
}

/* ===== دریافت آزمون از سرور (برای صفحه آزمون) ===== */
async function loadExamFromServer(publicId) {
  const client = initSupabase();
  if (!client) return null;
  try {
    const { data: exam, error } = await client
      .from('exams').select('*').eq('public_id', publicId).single();
    if (error) throw error;

    const { data: questions } = await client
      .from('questions').select('*').eq('exam_id', exam.id).order('sort_order', { ascending: true });

    const preQuestions = (questions || []).filter(q => q.section === 'pre').map(q => ({
      type: q.type, text: q.text, image: q.image_url || '',
      required: q.required, options: q.options || []
    }));

    const mainQuestions = (questions || []).filter(q => q.section === 'main').map(q => ({
      type: q.type, text: q.text, image: q.image_url || '',
      required: q.required,
      posScore: parseFloat(q.pos_score) || 1,
      negScore: parseFloat(q.neg_score) || 0,
      randomizeOptions: q.randomize_options || false,
      min: q.min_value, max: q.max_value,
      options: q.options || []
    }));

    return {
      id: exam.public_id, title: exam.title,
      introText: exam.intro_text || '', bg: exam.background_url || '',
      duration: exam.duration || 0, published: exam.published || false,
      settings: exam.settings || {}, thresholds: exam.thresholds || [],
      preQuestions, mainQuestions, responses: []
    };
  } catch (e) {
    console.error('خطا در دریافت آزمون از سرور:', e);
    return null;
  }
}

/* ===== ثبت پاسخ در سرور ===== */
async function submitResponseToServer(publicId, response) {
  const client = initSupabase();
  if (!client) return false;
  try {
    const { data: exam } = await client
      .from('exams').select('id').eq('public_id', publicId).single();
    if (!exam) return false;

    const { error } = await client.from('exam_responses').insert({
      exam_id: exam.id,
      student_name: response.studentName || 'ناشناس',
      answers: response.answers || [],
      auto_correct: response.autoCorrect || 0,
      auto_total: response.autoTotal || 0,
      percentage: response.pct || 0
    });
    if (error) throw error;
    return true;
  } catch (e) {
    console.error('خطا در ثبت پاسخ:', e);
    return false;
  }
}

/* ===== دریافت پاسخ‌های یک آزمون ===== */
async function loadResponsesFromServer(publicId) {
  const client = initSupabase();
  if (!client) return [];
  try {
    const { data: exam } = await client
      .from('exams').select('id').eq('public_id', publicId).single();
    if (!exam) return [];

    const { data, error } = await client
      .from('exam_responses').select('*').eq('exam_id', exam.id)
      .order('created_at', { ascending: false });
    if (error) throw error;

    return (data || []).map(r => ({
      id: r.id,
      studentName: r.student_name,
      date: new Date(r.created_at).toLocaleString('fa-IR'),
      autoCorrect: r.auto_correct,
      autoTotal: r.auto_total,
      pct: parseFloat(r.percentage) || 0,
      answers: r.answers || [],
      attempt: 1
    }));
  } catch (e) {
    console.error('خطا در دریافت پاسخ‌ها:', e);
    return [];
  }
}

/* ===== حذف آزمون از سرور ===== */
async function deleteExamFromServer(publicId) {
  const client = initSupabase();
  if (!client) return false;
  try {
    const { error } = await client.from('exams').delete().eq('public_id', publicId);
    if (error) throw error;
    return true;
  } catch (e) {
    console.error('خطا در حذف آزمون از سرور:', e);
    return false;
  }
}

/* ===== آپلود تصویر ===== */
async function uploadImageToServer(file, folder = 'backgrounds') {
  const client = initSupabase();
  if (!client) return null;
  try {
    const user = await getCurrentUser();
    if (!user) return null;

    const ext = file.name.split('.').pop() || 'png';
    const fileName = `${folder}/${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;

    const { error } = await client.storage.from('exam-images').upload(fileName, file, { upsert: true });
    if (error) throw error;

    const { data: urlData } = client.storage.from('exam-images').getPublicUrl(fileName);
    return urlData.publicUrl;
  } catch (e) {
    console.error('خطا در آپلود تصویر:', e);
    return null;
  }
}