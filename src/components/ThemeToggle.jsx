import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

const STORAGE_KEY = 'dourek-theme';

function getInitialTheme() {
    if (typeof window === 'undefined') return 'light';
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export default function ThemeToggle() {
    const [theme, setTheme] = useState(getInitialTheme);
    const isDark = theme === 'dark';

    useEffect(() => {
        document.documentElement.dataset.theme = theme;
        if (isDark) {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
        localStorage.setItem(STORAGE_KEY, theme);
    }, [theme, isDark]);

    const toggle = () => {
        setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
    };

    return (
        <button
            type="button"
            role="switch"
            aria-checked={isDark}
            aria-label={isDark ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن'}
            onClick={toggle}
            dir="ltr"
            className="relative inline-flex h-9 w-16 shrink-0 cursor-pointer items-center rounded-full border border-white/25 bg-black/35 p-1 backdrop-blur-md transition-colors hover:bg-black/50 focus:outline-none"
        >
            {/* Sliding white thumb circle */}
            <span
                aria-hidden="true"
                className={`pointer-events-none absolute top-1 h-7 w-7 rounded-full bg-white shadow-md transition-all duration-300 ease-out ${
                    isDark ? 'left-8' : 'left-1'
                }`}
            />

            {/* Sun Icon on the left */}
            <span className="relative z-10 flex h-7 w-7 items-center justify-center">
                <Sun
                    className={`h-4 w-4 transition-colors duration-200 ${
                        isDark ? 'text-white/60' : 'text-slate-900'
                    }`}
                    aria-hidden="true"
                />
            </span>

            {/* Moon Icon on the right */}
            <span className="relative z-10 flex h-7 w-7 items-center justify-center">
                <Moon
                    className={`h-4 w-4 transition-colors duration-200 ${
                        isDark ? 'text-slate-900' : 'text-white/60'
                    }`}
                    aria-hidden="true"
                />
            </span>
        </button>
    );
}
