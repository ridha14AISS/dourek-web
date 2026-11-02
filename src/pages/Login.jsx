import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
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
                <h1 className="mb-1 text-xl font-bold">تسجيل الدخول</h1>
                <p className="mb-5 text-sm text-slate-500">
                    المواطن يدخل برقم التعريف الوطني، والعون والمدير بالبريد الإلكتروني.
                </p>

                <form onSubmit={handleSubmit} className="space-y-4">
                    {error && <div className="alert-error">{error}</div>}

                    <FormField id="login" label="رقم التعريف الوطني أو البريد">
                        <input
                            id="login"
                            dir="ltr"
                            className="input"
                            value={form.login}
                            onChange={(e) => setForm({ ...form, login: e.target.value })}
                            required
                        />
                    </FormField>

                    <FormField id="password" label="كلمة المرور">
                        <input
                            id="password"
                            type="password"
                            dir="ltr"
                            className="input"
                            value={form.password}
                            onChange={(e) => setForm({ ...form, password: e.target.value })}
                            required
                        />
                    </FormField>

                    <button type="submit" className="btn-primary w-full" disabled={loading}>
                        {loading ? 'جارٍ الدخول...' : 'دخول'}
                    </button>
                </form>

                <p className="mt-4 text-center text-sm text-slate-600">
                    ليس لديك حساب؟{' '}
                    <Link to="/register" className="font-semibold text-emerald-700">
                        أنشئ حسابًا
                    </Link>
                </p>
            </div>
        </div>
    );
}
