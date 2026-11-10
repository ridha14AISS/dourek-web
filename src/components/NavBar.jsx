import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { gsap } from 'gsap';
import { LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { homePathFor } from '../utils/roles';
import BrandLogo from './BrandLogo';
import NotificationBell from './NotificationBell';
import ThemeToggle from './ThemeToggle';
import InstallAppButton from './InstallApp';

const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// لون النص يتبع مكان المؤشر الأخضر (data-lit) لا حالة «نشط»، فيبقى مقروءًا فوق المؤشر وخارجه
const desktopLink = () =>
    'nav-link relative z-10 inline-flex min-h-10 items-center rounded-full px-4 text-sm font-semibold text-slate-800 transition-colors duration-150 hover:text-emerald-900 dark:text-slate-100 dark:hover:text-emerald-200';

const mobileLink = ({ isActive }) =>
    `flex min-h-14 items-center justify-between border-b border-slate-200 py-3 text-2xl font-extrabold dark:border-white/10 ${
        isActive ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-900 dark:text-white'
    }`;

export default function NavBar() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    const [open, setOpen] = useState(false);

    const listRef = useRef(null);
    const pillRef = useRef(null);
    const overlayRef = useRef(null);
    const burgerRef = useRef(null);
    const placed = useRef(false);

    /* ---------- المؤشر المنزلق خلف الرابط النشط ---------- */
    const moveTo = useCallback((el, instant = false) => {
        const pill = pillRef.current;
        if (!pill) return;

        // الرابط الواقع تحت المؤشر يأخذ لون النص المعاكس لخلفيته الخضراء
        listRef.current?.querySelectorAll('[data-lit]').forEach((n) => n.removeAttribute('data-lit'));
        if (el) el.setAttribute('data-lit', 'true');
        if (!el) {
            gsap.to(pill, { opacity: 0, duration: instant ? 0 : 0.2 });
            return;
        }
        const vars = { x: el.offsetLeft, width: el.offsetWidth, opacity: 1 };
        if (instant || reduceMotion() || !placed.current) {
            gsap.set(pill, vars);
            placed.current = true;
        } else {
            gsap.to(pill, { ...vars, duration: 0.45, ease: 'power3.out', overwrite: 'auto' });
        }
    }, []);

    const activeEl = useCallback(
        () => listRef.current?.querySelector('[aria-current="page"]') ?? null,
        [],
    );

    useLayoutEffect(() => {
        moveTo(activeEl());
    }, [location.pathname, user, moveTo, activeEl]);

    useEffect(() => {
        const onResize = () => moveTo(activeEl(), true);
        window.addEventListener('resize', onResize);
        document.fonts?.ready.then(onResize);
        return () => window.removeEventListener('resize', onResize);
    }, [moveTo, activeEl]);

    /* ---------- دخول الشريط مرة واحدة عند التحميل ---------- */
    useLayoutEffect(() => {
        if (reduceMotion()) return undefined;
        const ctx = gsap.context(() => {
            gsap.from('[data-nav-enter]', {
                y: -18,
                opacity: 0,
                duration: 0.7,
                ease: 'power3.out',
                stagger: 0.07,
                clearProps: 'transform,opacity',
            });
        });
        return () => ctx.revert();
    }, []);

    /* ---------- القائمة الكاملة على الهاتف ---------- */
    const closeMenu = useCallback(() => {
        setOpen(false);
        burgerRef.current?.focus();
    }, []);

    useLayoutEffect(() => {
        if (!open) return undefined;
        const overlay = overlayRef.current;
        document.body.style.overflow = 'hidden';

        const ctx = gsap.context(() => {
            if (reduceMotion()) return;
            gsap.from(overlay, { clipPath: 'inset(0 0 100% 0)', duration: 0.5, ease: 'power3.inOut' });
            gsap.from('[data-menu-item]', {
                y: 28,
                opacity: 0,
                duration: 0.5,
                ease: 'power3.out',
                stagger: 0.07,
                delay: 0.18,
                clearProps: 'transform,opacity',
            });
        }, overlay);

        overlay.querySelector('a, button')?.focus();

        const onKey = (e) => {
            if (e.key === 'Escape') closeMenu();
        };
        document.addEventListener('keydown', onKey);

        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.style.overflow = '';
            ctx.revert();
        };
    }, [open, closeMenu]);

    async function handleLogout() {
        setOpen(false);
        await logout();
        navigate('/');
    }

    // العون والمدير لا يحتاجان صفحتي «الرئيسية» و«تتبع ملف» (موجّهتان للمواطن والزائر)
    const staff = user?.role === 'agent' || user?.role === 'admin';
    const links = [
        ...(staff
            ? []
            : [
                  { to: '/', label: 'الرئيسية', end: true },
                  { to: '/track', label: 'تتبع ملف' },
              ]),
        user
            ? { to: homePathFor(user.role), label: 'فضائي' }
            : { to: '/login', label: 'تسجيل الدخول' },
    ];

    return (
        <>
            <header className="sticky top-0 z-40 px-3 pt-3 print:hidden">
                <div
                    className="nav-pill mx-auto flex max-w-5xl items-center justify-between gap-3 md:grid md:grid-cols-[1fr_auto_1fr]"
                    data-nav-enter
                >
                    <Link to="/" className="flex min-h-10 shrink-0 items-center rounded-full" aria-label="دورك — الصفحة الرئيسية">
                        <BrandLogo variant="header" />
                    </Link>

                    {/* روابط سطح المكتب مع مؤشر منزلق */}
                    <nav aria-label="التنقل الرئيسي" className="hidden md:block md:justify-self-center">
                        <ul
                            ref={listRef}
                            className="nav-tray relative flex items-center gap-0.5 rounded-full p-0.5"
                            onMouseLeave={() => moveTo(activeEl())}
                        >
                            <span
                                ref={pillRef}
                                aria-hidden="true"
                                className="pointer-events-none absolute top-0.5 bottom-0.5 left-0 rounded-full bg-emerald-700 opacity-0 dark:bg-emerald-400"
                            />
                            {links.map((l) => (
                                <li key={l.to}>
                                    <NavLink
                                        to={l.to}
                                        end={l.end}
                                        className={desktopLink}
                                        onMouseEnter={(e) => moveTo(e.currentTarget)}
                                        onFocus={(e) => moveTo(e.currentTarget)}
                                        onBlur={() => moveTo(activeEl())}
                                    >
                                        {l.label}
                                    </NavLink>
                                </li>
                            ))}
                        </ul>
                    </nav>

                    <div className="flex items-center gap-1.5 md:justify-self-end">
                        <ThemeToggle />
                        {!staff && <InstallAppButton className="hidden md:inline-flex" />}
                        {/* المدير يرى جرس الإشعارات في فضاء العون فقط (إشعاراته من مسار /agent) */}
                        {(user?.role === 'citizen' ||
                            user?.role === 'agent' ||
                            (user?.role === 'admin' && location.pathname.startsWith('/agent'))) && <NotificationBell />}

                        {user ? (
                            <button
                                type="button"
                                onClick={handleLogout}
                                className="hidden min-h-10 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold text-red-700 transition-colors hover:bg-red-50 md:inline-flex dark:text-red-400 dark:hover:bg-red-500/15"
                            >
                                <LogOut className="h-4 w-4" aria-hidden="true" />
                                خروج
                            </button>
                        ) : (
                            <Link to="/register" className="btn-primary hidden !min-h-10 !rounded-full !px-5 !py-2 md:inline-flex">
                                إنشاء حساب
                            </Link>
                        )}

                        <button
                            ref={burgerRef}
                            type="button"
                            onClick={() => setOpen(true)}
                            aria-label="فتح القائمة"
                            aria-expanded={open}
                            aria-controls="mobile-menu"
                            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-800 transition-colors hover:bg-slate-200 md:hidden dark:bg-white/10 dark:text-white dark:hover:bg-white/20"
                        >
                            <Menu className="h-5 w-5" aria-hidden="true" />
                        </button>
                    </div>
                </div>
            </header>

            {open && (
                <div
                    id="mobile-menu"
                    ref={overlayRef}
                    role="dialog"
                    aria-modal="true"
                    aria-label="القائمة"
                    className="mobile-menu fixed inset-0 z-50 flex flex-col px-5 pt-4 pb-8 md:hidden"
                >
                    <div className="flex items-center justify-between">
                        <BrandLogo variant="header" />
                        <button
                            type="button"
                            onClick={closeMenu}
                            aria-label="إغلاق القائمة"
                            className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-900 dark:bg-white/10 dark:text-white"
                        >
                            <X className="h-5 w-5" aria-hidden="true" />
                        </button>
                    </div>

                    <nav aria-label="القائمة الرئيسية" className="mt-8 flex-1" onClick={(e) => e.target.closest?.('a') && setOpen(false)}>
                        <ul>
                            {links.map((l, i) => (
                                <li key={l.to} data-menu-item>
                                    <NavLink to={l.to} end={l.end} className={mobileLink}>
                                        <span>{l.label}</span>
                                        <span className="text-sm font-bold tabular-nums text-slate-400" aria-hidden="true">
                                            0{i + 1}
                                        </span>
                                    </NavLink>
                                </li>
                            ))}
                        </ul>
                    </nav>

                    {!staff && (
                        <div data-menu-item className="mb-4">
                            <InstallAppButton variant="menu" />
                        </div>
                    )}

                    <div data-menu-item>
                        {user ? (
                            <button type="button" onClick={handleLogout} className="btn-secondary w-full !text-red-700 dark:!text-red-400">
                                خروج
                            </button>
                        ) : (
                            <Link to="/register" onClick={() => setOpen(false)} className="btn-primary w-full !py-4 text-base">
                                إنشاء حساب
                            </Link>
                        )}
                    </div>
                </div>
            )}
        </>
    );
}
