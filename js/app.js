/**
 * تابع مدیریت تغییر صفحات
 * @param {string} pageId - شناسه صفحه‌ای که باید نمایش داده شود
 */
function changePage(pageId) {
    // ۱. مخفی کردن همه صفحات
    document.querySelectorAll('.page-section').forEach(page => {
        page.classList.remove('active');
    });
    
    // ۲. نمایش صفحه انتخاب شده
    const targetPage = document.getElementById(pageId);
    if (targetPage) {
        targetPage.classList.add('active');
    }

    // ۳. تغییر عنوان هدر بر اساس صفحه
    const titleMap = {
        'page-list': 'آزمون‌ها',
        'page-empty': 'نظرسنجی‌ها',
        'page-edit': 'آزمون ترجمه عربی هفتم درس پنجم و ششم',
        'page-settings': 'آزمون ترجمه عربی هفتم درس پنجم و ششم'
    };
    document.getElementById('mainTitle').innerText = titleMap[pageId] || 'پنل مدیریت';

    // ۴. تغییر حالت فعال (Active) در منوی شناور
    document.querySelectorAll('.sidebar-icon').forEach(icon => icon.classList.remove('active'));
    
    // پیدا کردن ایندکس آیکون مربوطه بر اساس صفحه
    const sidebarIcons = document.querySelectorAll('.sidebar-icon');
    if(pageId === 'page-settings' && sidebarIcons[3]) {
        sidebarIcons[3].classList.add('active');
    } else if (pageId === 'page-edit' && sidebarIcons[2]) {
        sidebarIcons[2].classList.add('active');
    } else if (pageId === 'page-empty' && sidebarIcons[1]) {
        sidebarIcons[1].classList.add('active');
    } else if (sidebarIcons[0]) {
        sidebarIcons[0].classList.add('active');
    }
}

/**
 * مدیریت کلیک روی تب‌ها (در صفحه تنظیمات)
 */
document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            // پیدا کردن والد مستقیم که کلاس settings-tabs را دارد
            const parentTabs = this.closest('.settings-tabs');
            if (parentTabs) {
                // حذف کلاس active از همه تب‌های هم‌گروه
                parentTabs.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
                // اضافه کردن کلاس active به تب کلیک شده
                this.classList.add('active');
            }
        });
    });
});