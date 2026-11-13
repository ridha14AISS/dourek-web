import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { gsap } from 'gsap';
import { ArrowUp, FlaskConical } from 'lucide-react';
import api from '../services/api';
import { reducedMotion } from '../utils/motion';
import { titleFor } from '../utils/titles';
import BrandLogo from './BrandLogo';
import AmbientBackground from './AmbientBackground';
import NavBar from './NavBar';

export default function Layout() {
    const { pathname } = useLocation();
    const mainRef = useRef(null);
    const firstRender = useRef(true);
    const [demo, setDemo] = useState(false);

    // وضع العرض التجريبي: الخادم نفسه يخبرنا، فلا تظهر الشارة إلا إن كانت البيانات وهمية فعلًا
    useEffect(() => {
        let active = true;
        api.get('/up')
            .then(({ data }) => active && setDemo(Boolean(data?.demo)))
            .catch(() => {});
        return () => {
            active = false;
        };
    }, []);

    // عنوان لكل صفحة، ونقل التركيز إلى المحتوى عند التنقل (WCAG 2.4.2)
    useLayoutEffect(() => {
        document.title = titleFor(pathname);
        if (firstRender.current) {
            firstRender.current = false;
            return;
        }
        mainRef.current?.focus({ preventScroll: true });
    }, [pathname]);

    // انتقال هادئ عند كل تنقّل: عناصر الصفحة تدخل بالتتابع (الرئيسية لها دخولها الخاص عبر data-enter)
    useLayoutEffect(() => {
        const main = mainRef.current;
        if (!main || reducedMotion()) return undefined;
        if (main.querySelector('[data-enter]')) return undefined;

        const page = main.firstElementChild;
        if (!page || !page.children.length) return undefined;

        const ctx = gsap.context(() => {
            gsap.from(page.children, {
                y: 18,
                opacity: 0,
                duration: 0.6,
                ease: 'power3.out',
                stagger: 0.08,
                clearProps: 'transform,opacity',
            });
        }, main);

        return () => ctx.revert();
    }, [pathname]);

    return (
        <div className="relative flex min-h-dvh flex-col overflow-x-clip">
            <a
                href="#main"
                className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:right-3 focus:z-[60] focus:rounded-lg focus:bg-emerald-700 focus:px-4 focus:py-2 focus:text-white"
            >
                تخطَّ إلى المحتوى
            </a>

            {demo && (
                <div role="status" className="relative z-[45] flex items-center justify-center gap-2 bg-amber-100 px-4 py-1.5 text-center text-xs font-bold text-amber-900 print:hidden dark:bg-amber-400/20 dark:text-amber-200">
                    <FlaskConical className="h-4 w-4 shrink-0" aria-hidden="true" />
                    وضع العرض التجريبي: كل البيانات في هذا الموقع وهمية
                </div>
            )}

            <AmbientBackground />
            <NavBar />

            <main id="main" ref={mainRef} tabIndex={-1} className="outline-none relative z-10 mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:py-10">
                <Outlet />
            </main>

            <footer className="site-footer relative z-0 mt-auto print:hidden">
                <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2 text-xs text-slate-600 dark:text-slate-400">
                    <BrandLogo variant="footer" />

                    <div className="flex items-center gap-3">
                        <span dir="ltr" lang="fr" className="hidden sm:inline">
                            Rendez-vous biométrique
                        </span>
                        <button
                            type="button"
                            onClick={() => window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' })}
                            className="inline-flex min-h-10 items-center gap-1 rounded-lg px-2.5 font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10"
                        >
                            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                            الأعلى
                        </button>
                    </div>
                </div>
            </footer>
        </div>
    );
}
