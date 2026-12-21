import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { Moon, Sun } from 'lucide-react';
import { THEME_KEY, applyTheme, initialTheme } from '../utils/theme';
import { reducedMotion } from '../utils/motion';

const REVEAL_MS = 600;

/**
 * تبديل الوضع الليلي/النهاري بحركة: الوضع الجديد ينتشر دائرةً من الزر حتى يغطي الصفحة
 * (View Transitions API)، والأيقونة تدور وتكبر عند تبدّلها.
 * متصفح لا يدعم الانتقالات أو «تقليل الحركة» مفعّل: تبديل مباشر مع تلاشٍ هادئ للألوان.
 */
export default function ThemeToggle() {
    const [theme, setTheme] = useState(initialTheme);
    const [spin, setSpin] = useState(0); // يعيد تشغيل حركة الأيقونة عند كل تبديل
    const isDark = theme === 'dark';

    useEffect(() => {
        applyTheme(theme);
        localStorage.setItem(THEME_KEY, theme);
    }, [theme]);

    function toggleTheme(e) {
        const next = isDark ? 'light' : 'dark';
        const root = document.documentElement;

        if (!document.startViewTransition || reducedMotion()) {
            // تلاشٍ هادئ للألوان بدل التبديل الحاد
            root.classList.add('theme-fade');
            setTheme(next);
            setSpin((n) => n + 1);
            setTimeout(() => root.classList.remove('theme-fade'), 400);
            return;
        }

        // مركز الدائرة: الزر نفسه، ونصف قطرها يصل إلى أبعد زاوية في الشاشة
        const box = e.currentTarget.getBoundingClientRect();
        const x = box.left + box.width / 2;
        const y = box.top + box.height / 2;
        const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));

        // انتقالات الألوان العادية تُعطَّل أثناء اللقطة حتى تُلتقط الحالة النهائية مباشرة
        root.classList.add('theme-switching');
        const transition = document.startViewTransition(() => {
            flushSync(() => {
                setTheme(next);
                setSpin((n) => n + 1);
            });
            applyTheme(next);
        });

        transition.ready
            .then(() => {
                root.animate(
                    { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
                    { duration: REVEAL_MS, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' },
                );
            })
            .catch(() => {});
        transition.finished.finally(() => root.classList.remove('theme-switching'));
    }

    return (
        <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي'}
            title={isDark ? 'الوضع النهاري' : 'الوضع الليلي'}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10"
        >
            <span key={spin} className={spin ? 'theme-icon-in inline-flex' : 'inline-flex'}>
                {isDark ? <Sun className="h-5 w-5" aria-hidden="true" /> : <Moon className="h-5 w-5" aria-hidden="true" />}
            </span>
        </button>
    );
}
