import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { homePathFor } from '../utils/roles';
import BrandLogo from './BrandLogo';
import NotificationBell from './NotificationBell';
import PageLoader from './PageLoader';
import ThemeToggle from './ThemeToggle';

const linkClass = ({ isActive }) =>
    `inline-flex min-h-[40px] items-center rounded-full px-4 text-sm font-semibold transition-all duration-200 ${isActive
        ? 'bg-white/20 text-white shadow-xs'
        : 'text-white/80 hover:bg-white/10 hover:text-white'
    }`;

export default function Layout() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [routeLoading, setRouteLoading] = useState(true);

    // إظهار شاشة الشعار القافز عند تحميل الموقع وعند الانتقال بين الصفحات
    useEffect(() => {
        setRouteLoading(true);
        const timer = setTimeout(() => {
            setRouteLoading(false);
        }, 450);

        return () => clearTimeout(timer);
    }, [location.pathname]);

    async function handleLogout() {
        await logout();
        navigate('/');
    }

    return (
        <div className="relative flex min-h-screen flex-col overflow-x-clip">
            <a href="#main" className="skip-link print:hidden">
                تخطَّ إلى المحتوى
            </a>

            {/* كرات الشفق الزجاجية في الخلفية */}
            <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-0 overflow-hidden print:hidden">
                <div className="aurora-a absolute -top-32 -end-24 h-[26rem] w-[26rem] rounded-full bg-emerald-500/25 blur-3xl" />
                <div className="aurora-b absolute top-1/3 -start-32 h-[30rem] w-[30rem] rounded-full bg-blue-700/15 blur-3xl" />
                <div className="aurora-a absolute -bottom-40 end-1/4 h-[24rem] w-[24rem] rounded-full bg-teal-400/20 blur-3xl" />
            </div>

            {routeLoading && <PageLoader />}

            {/* Dark Glassmorphism Capsule Navbar */}
            <header className="sticky top-4 z-40 mx-auto w-[calc(100%-2rem)] max-w-4xl print:hidden">
                <div className="nav-pill flex flex-wrap items-center justify-between gap-3 rounded-full px-5 py-2.5 shadow-2xl">
                    {/* Brand Logo & Divider */}
                    <div className="flex items-center gap-3.5">
                        <Link to="/" className="group flex items-center" aria-label="دورك — الرئيسية">
                            <BrandLogo variant="nav" />
                        </Link>
                        <span aria-hidden="true" className="hidden h-7 w-px bg-white/20 sm:block" />
                    </div>

                    {/* Nav Links + Controls */}
                    <nav className="flex flex-1 flex-wrap items-center justify-end gap-2 sm:gap-3" aria-label="التنقل الرئيسي">
                        <div className="flex flex-wrap items-center gap-1">
                            <NavLink to="/" end className={linkClass}>
                                الرئيسية
                            </NavLink>
                            <NavLink to="/track" className={linkClass}>
                                تتبع ملف
                            </NavLink>
                            {user && (
                                <NavLink to={homePathFor(user.role)} className={linkClass}>
                                    فضائي
                                </NavLink>
                            )}
                        </div>

                        <div className="flex items-center gap-2.5">
                            {user ? (
                                <>
                                    {user.role === 'citizen' && <NotificationBell />}
                                    <button
                                        type="button"
                                        onClick={handleLogout}
                                        className="min-h-[40px] rounded-full px-4 text-sm font-semibold text-red-300 transition-colors hover:bg-white/10"
                                    >
                                        خروج
                                    </button>
                                </>
                            ) : (
                                <NavLink to="/login" className={linkClass}>
                                    دخول
                                </NavLink>
                            )}

                            {/* Theme Toggle Button */}
                            <ThemeToggle />

                            {/* Register Button (White Pill) */}
                            {!user && (
                                <Link
                                    to="/register"
                                    className="inline-flex min-h-[40px] items-center rounded-full bg-white px-5 text-sm font-bold text-slate-900 shadow-md transition-all duration-200 hover:bg-slate-100 hover:shadow-lg active:scale-98"
                                >
                                    إنشاء حساب
                                </Link>
                            )}
                        </div>
                    </nav>
                </div>
            </header>

            <main id="main" className="relative z-10 mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:py-10">
                <Outlet />
            </main>

            <footer className="relative z-10 border-t border-white/70 bg-white/50 py-5 text-center text-xs text-slate-600 backdrop-blur-md print:hidden">
                <BrandLogo variant="footer" />
            </footer>
        </div>
    );
}
