/* ============================================================
   supabase.js — اتصال به Supabase
   ============================================================ */

const SUPABASE_URL = 'https://ufwazytgxepsiyyfiyja.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVmd2F6eXRneGVwc2l5eWZpeWphIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc2MTEyMTksImV4cCI6MjExMzE4NzIxOX0.pm6iWYkBSK0m0uaY-U4n1KvYnGeHab0ln2k4oRXHkxs';

let supabaseClient = null;

function initSupabase() {
  if (supabaseClient) return supabaseClient;
  if (typeof supabase === 'undefined') {
    console.warn('Supabase SDK بارگذاری نشده است');
    return null;
  }
  supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  return supabaseClient;
}

async function ensureAuth() {
  const client = initSupabase();
  if (!client) return null;

  const { data: userData } = await client.auth.getUser();
  if (userData?.user) return userData.user;

  const { data, error } = await client.auth.signInAnonymously();
  if (error) {
    console.error('خطا در ورود ناشناس:', error);
    return null;
  }
  return data.user;
}

async function saveExamToServer(exam) {
  const client = initSupabase();
  if (!client) return false;

  try {
    const user = await ensureAuth();
    if (!user) return false;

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

async function loadExamFromServer(publicId) {
  const client = initSupabase();
  if (!client) return null;

  try {
    const { data: exam, error: examError } = await client
      .from('exams')
      .select('*')
      .eq('public_id', publicId)
      .single();

    if (examError) throw examError;

    const { data: questions } = await client
      .from('questions')
      .select('*')
      .eq('exam_id', exam.id)
      .order('sort_order', { ascending: true });

    const preQuestions = (questions || [])
      .filter(q => q.section === 'pre')
      .map(q => ({
        type: q.type,
        text: q.text,
        image: q.image_url,
        required: q.required,
        options: q.options
      }));

    const mainQuestions = (questions || [])
      .filter(q => q.section === 'main')
      .map(q => ({
        type: q.type,
        text: q.text,
        image: q.image_url,
        required: q.required,
        posScore: q.pos_score,
        negScore: q.neg_score,
        randomizeOptions: q.randomize_options,
        min: q.min_value,
        max: q.max_value,
        options: q.options
      }));

    return {
      id: exam.public_id,
      title: exam.title,
      introText: exam.intro_text,
      bg: exam.background_url,
      duration: exam.duration,
      published: exam.published,
      settings: exam.settings || {},
      thresholds: exam.thresholds || [],
      preQuestions,
      mainQuestions,
      responses: []
    };
  } catch (e) {
    console.error('خطا در دریافت آزمون از سرور:', e);
    return null;
  }
}

async function submitResponseToServer(publicId, response) {
  const client = initSupabase();
  if (!client) return false;

  try {
    const { data: exam } = await client
      .from('exams')
      .select('id')
      .eq('public_id', publicId)
      .single();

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

/* ===== آپلود تصویر به Supabase Storage (با بهینه‌سازی) ===== */
async function uploadImageToServer(file, folder = 'backgrounds') {
  const client = initSupabase();
  if (!client) return null;

  try {
    const optimizedFile = await optimizeImage(file, 1920, 1080, 0.8);

    const fileName = `${folder}/${Date.now()}_${file.name}`;
    const { data, error } = await client.storage
      .from('exam-images')
      .upload(fileName, optimizedFile, {
        cacheControl: '3600',
        upsert: false,
        contentType: optimizedFile.type || 'image/jpeg'
      });

    if (error) throw error;

    const { data: urlData } = client.storage
      .from('exam-images')
      .getPublicUrl(fileName);

    return urlData.publicUrl;
  } catch (e) {
    console.error('خطا در آپلود تصویر:', e);
    return null;
  }
}

/* ===== بهینه‌سازی تصویر با Canvas ===== */
function optimizeImage(file, maxWidth = 1920, maxHeight = 1080, quality = 0.8) {
  return new Promise((resolve) => {
    if (file.size < 200 * 1024) {
      resolve(file);
      return;
    }

    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(url);

      let w = img.width;
      let h = img.height;

      if (w > maxWidth || h > maxHeight) {
        const ratio = Math.min(maxWidth / w, maxHeight / h);
        w = Math.round(w * ratio);
        h = Math.round(h * ratio);
      }

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);

      canvas.toBlob((blob) => {
        if (blob) {
          const newFile = new File([blob], file.name, {
            type: 'image/jpeg',
            lastModified: Date.now()
          });
          resolve(newFile);
        } else {
          resolve(file);
        }
      }, 'image/jpeg', quality);
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };

    img.src = url;
  });
}