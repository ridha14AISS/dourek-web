/** الوضع الليلي/النهاري: نفس المنطق في index.html (يُطبَّق قبل أي رسم) وفي زر التبديل */
export const THEME_KEY = 'dourek-theme';

/** ?theme= في الرابط، ثم الاختيار المحفوظ، ثم إعداد الجهاز */
export function initialTheme() {
    if (typeof window === 'undefined') return 'light';
    const param = new URLSearchParams(window.location.search).get('theme');
    if (param === 'dark' || param === 'light') return param;
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function applyTheme(theme) {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.style.colorScheme = theme === 'dark' ? 'dark' : 'light';
    // شريط الحالة أعلى الهاتف بلون خلفية الصفحة في الوضعين
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0b1210' : '#f5f7f6');
}
