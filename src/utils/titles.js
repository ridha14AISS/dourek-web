const SITE = 'دورك';

const TITLES = {
    '/': 'حجز مواعيد الوثائق البيومترية',
    '/track': 'تتبع ملف',
    '/login': 'تسجيل الدخول',
    '/register': 'إنشاء حساب',
    '/citizen': 'فضاء المواطن',
    '/citizen/book': 'حجز موعد جديد',
    '/agent': 'فضاء العون',
    '/admin': 'لوحة المدير',
    '/admin/activity': 'سجل نشاط الأعوان',
};

/** عنوان الصفحة لكل مسار (WCAG 2.4.2) */
export function titleFor(pathname) {
    const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
    const page = TITLES[clean] ?? 'الصفحة غير موجودة';
    return clean === '/' ? `${SITE} | ${page}` : `${page} | ${SITE}`;
}
