import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { getErrorMessage, getFieldErrors } from '../services/api';
import BrandLogo from '../components/BrandLogo';
import FormField from '../components/FormField';
import { toLatinDigits } from '../utils/format';
import { homePathFor } from '../utils/roles';

export default function Login() {
    const { user, login } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    const [form, setForm] = useState({ login: '', password: '' });
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    if (user) {
        return <Navigate to={homePathFor(user.role)} replace />;
    }

    async function handleSubmit(e) {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const loggedIn = await login(toLatinDigits(form.login.trim()), form.password);
            const target = location.state?.from?.pathname || homePathFor(loggedIn.role);
            navigate(target, { replace: true });
        } catch (err) {
            const fields = getFieldErrors(err);
            setError(fields.login || fields.password || getErrorMessage(err));
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="mx-auto max-w-md">
            <div className="card">
                <BrandLogo variant="card" />
                <h1 className="mb-1 text-xl font-bold dark:text-white">مرحبًا بعودتك</h1>
                <p className="mb-5 text-sm text-slate-500 dark:text-slate-400">
                    المواطن يدخل برقم هاتفه أو برقم التعريف الوطني، والعون والمدير بالبريد الإلكتروني.
                </p>

                <form onSubmit={handleSubmit} className="space-y-4">
                    {error && <div className="alert-error">{error}</div>}

                    <FormField id="login" label="رقم الهاتف أو رقم التعريف الوطني أو البريد">
                        <input
                            id="login"
                            dir="ltr"
                            className="input"
                            autoComplete="username"
                            placeholder="0550 12 34 56"
                            value={form.login}
                            onChange={(e) => setForm({ ...form, login: e.target.value })}
                            required
                        />
                    </FormField>

                    <FormField id="password" label="كلمة المرور">
                        <div className="relative">
                            <input
                                id="password"
                                type={showPassword ? 'text' : 'password'}
                                dir="ltr"
                                className="input pr-10"
                                value={form.password}
                                onChange={(e) => setForm({ ...form, password: e.target.value })}
                                required
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword((prev) => !prev)}
                                aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                                title={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                                className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 transition hover:text-slate-600"
                            >
                                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                        </div>
                    </FormField>

                    <button type="submit" className="btn-primary w-full" disabled={loading}>
                        {loading ? 'جارٍ تسجيل الدخول...' : 'تسجيل الدخول'}
                    </button>
                </form>

                <p className="mt-4 text-center text-sm text-slate-600 dark:text-slate-400">
                    مواطن جديد؟{' '}
                    <Link to="/register" className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline">
                        انضم واحجز موعدك بسهولة
                    </Link>
                </p>
            </div>
        </div>
    );
}
