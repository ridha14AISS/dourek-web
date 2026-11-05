import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { homePathFor } from '../utils/roles';
import BrandLogo from './BrandLogo';
import NotificationBell from './NotificationBell';
import PageLoader from './PageLoader';

const linkClass = ({ isActive }) =>
    `rounded-lg px-3 py-2 text-sm font-medium transition ${isActive
        ? 'bg-emerald-50 text-emerald-800'
        : 'text-slate-600 hover:text-slate-900'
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
        <div className="flex min-h-screen flex-col">
            {routeLoading && <PageLoader />}

            <header className="border-b border-slate-200 bg-white print:hidden">
                <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-3">
                    <Link to="/" className="group flex items-center">
                        <BrandLogo variant="header" />
                    </Link>

                    <nav className="flex flex-wrap items-center gap-1">
                        <NavLink to="/" end className={linkClass}>
                            الرئيسية
                        </NavLink>
                        <NavLink to="/track" className={linkClass}>
                            تتبع ملف
                        </NavLink>

                        {user ? (
                            <>
                                <NavLink to={homePathFor(user.role)} className={linkClass}>
                                    فضائي
                                </NavLink>
                                <button
                                    type="button"
                                    onClick={handleLogout}
                                    className="rounded-lg px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
                                >
                                    خروج
                                </button>
                                {user.role === 'citizen' && (
                                    <>
                                        <span aria-hidden="true" className="mx-1 hidden h-6 w-px bg-slate-200 sm:block" />
                                        <NotificationBell />
                                    </>
                                )}
                            </>
                        ) : (
                            <>
                                <NavLink to="/login" className={linkClass}>
                                    دخول
                                </NavLink>
                                <Link to="/register" className="btn-primary">
                                    إنشاء حساب
                                </Link>
                            </>
                        )}
                    </nav>
                </div>
            </header>

            <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
                <Outlet />
            </main>

            <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500 print:hidden">
                <BrandLogo variant="footer" />
            </footer>
        </div>
    );
}
