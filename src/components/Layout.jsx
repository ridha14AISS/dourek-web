import { useLayoutEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { gsap } from 'gsap';
import { reducedMotion } from '../utils/motion';
import { titleFor } from '../utils/titles';
import BrandLogo from './BrandLogo';
import AmbientBackground from './AmbientBackground';
import NavBar from './NavBar';

export default function Layout() {
    const { pathname } = useLocation();
    const mainRef = useRef(null);
    const firstRender = useRef(true);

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

            <AmbientBackground />
            <NavBar />

            <main id="main" ref={mainRef} tabIndex={-1} className="outline-none relative z-10 mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:py-10">
                <Outlet />
            </main>

            <footer className="site-footer relative z-10 mt-auto border-t border-slate-200 bg-white py-6 text-center text-sm text-slate-600 print:hidden">
                <div className="mx-auto max-w-5xl px-4">
                    <BrandLogo variant="footer" />
                </div>
            </footer>
        </div>
    );
}
