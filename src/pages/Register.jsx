import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { getErrorMessage, getFieldErrors } from '../services/api';
import BrandLogo from '../components/BrandLogo';
import FormField from '../components/FormField';
import { BirthConfirmDialog, BirthFields } from '../components/BirthData';
import ResidenceFields from '../components/ResidenceFields';
import { communeName, wilayaName } from '../utils/residence';
import { onlyDigits } from '../utils/format';
import { homePathFor } from '../utils/roles';

const PHONE_RE = /^0[5-7][0-9]{8}$/;

function PasswordInput({ id, value, onChange, shown, onToggle, label }) {
    return (
        <div className="relative">
            <input
                id={id}
                type={shown ? 'text' : 'password'}
                dir="ltr"
                autoComplete="new-password"
                className="input pr-10"
                value={value}
                onChange={onChange}
                required
            />
            <button
                type="button"
                onClick={onToggle}
                aria-label={shown ? `إخفاء ${label}` : `إظهار ${label}`}
                title={shown ? `إخفاء ${label}` : `إظهار ${label}`}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 transition hover:text-slate-600"
            >
                {shown ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
        </div>
    );
}

/**
 * إنشاء حساب برقم الهاتف: الاسم واللقب وتاريخ الميلاد والولاية والبلدية والهاتف وكلمة المرور.
 * تاريخ الميلاد يُقفل بعد أول حجز، لذلك نطلب تأكيده قبل الإنشاء.
 */
export default function Register() {
    const { user, register } = useAuth();
    const navigate = useNavigate();

    const [form, setForm] = useState({
        first_name: '',
        last_name: '',
        birth_date: '',
        wilaya_code: '',
        commune_id: '',
        phone: '',
        email: '',
        password: '',
        password_confirmation: '',
    });
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [error, setError] = useState('');
    const [fieldErrors, setFieldErrors] = useState({});
    const [confirmNames, setConfirmNames] = useState({ wilaya: '', commune: '' });
    const [confirming, setConfirming] = useState(false);

    if (user) {
        return <Navigate to={homePathFor(user.role)} replace />;
    }

    function setField(name, value) {
        setForm((current) => ({ ...current, [name]: value }));
    }

    async function handleSubmit(e) {
        e.preventDefault();
        setError('');
        setFieldErrors({});

        if (!PHONE_RE.test(form.phone)) {
            setFieldErrors({ phone: 'أدخل رقم هاتف جوال صحيحًا من 10 أرقام (مثال: 0550123456).' });
            return;
        }

        if (form.password !== form.password_confirmation) {
            setFieldErrors({ password_confirmation: 'كلمتا المرور غير متطابقتين.' });
            return;
        }

        if (!form.birth_date) {
            setFieldErrors({ birth_date: 'أدخل تاريخ ميلاد كاملًا وصحيحًا (يوم، شهر، سنة).' });
            return;
        }
        if (!form.wilaya_code) {
            setFieldErrors({ wilaya_code: 'اختر الولاية.' });
            return;
        }
        if (!form.commune_id) {
            setFieldErrors({ commune_id: 'اختر البلدية.' });
            return;
        }

        // تاريخ الميلاد يُقفل بعد أول حجز: نطلب تأكيدًا صريحًا قبل إنشاء الحساب
        setConfirmNames({ wilaya: wilayaName(form.wilaya_code), commune: await communeName(form.commune_id) });
        setConfirming(true);
    }

    async function confirmAndRegister() {
        setLoading(true);
        try {
            await register(form);
            navigate('/citizen', { replace: true });
        } catch (err) {
            const fields = getFieldErrors(err);
            setFieldErrors(fields);
            if (Object.keys(fields).length === 0) {
                setError(getErrorMessage(err));
            }
            setConfirming(false);
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="mx-auto max-w-md">
            <div className="card">
                <BrandLogo variant="card" className="justify-center" />
                <h1 className="mb-5 text-center text-xl font-bold dark:text-white">إنشاء حساب</h1>

                <form onSubmit={handleSubmit} className="space-y-4">
                    {error && <div className="alert-error">{error}</div>}

                    <div className="grid gap-4 min-[400px]:grid-cols-2">
                        <FormField id="first_name" label="الاسم" error={fieldErrors.first_name}>
                            <input
                                id="first_name"
                                className="input"
                                autoComplete="given-name"
                                value={form.first_name}
                                onChange={(e) => setField('first_name', e.target.value)}
                                required
                            />
                        </FormField>

                        <FormField id="last_name" label="اللقب" error={fieldErrors.last_name}>
                            <input
                                id="last_name"
                                className="input"
                                autoComplete="family-name"
                                value={form.last_name}
                                onChange={(e) => setField('last_name', e.target.value)}
                                required
                            />
                        </FormField>
                    </div>

                    <BirthFields values={form} errors={fieldErrors} onChange={setField} idPrefix="birth" />

                    <ResidenceFields values={form} errors={fieldErrors} onChange={setField} idPrefix="reg_res" />

                    <FormField
                        id="phone"
                        label="رقم الهاتف"
                        hint="ستدخل به إلى حسابك. مثال: 0555123456"
                        error={fieldErrors.phone}
                    >
                        <input
                            id="phone"
                            type="tel"
                            dir="ltr"
                            inputMode="numeric"
                            autoComplete="tel"
                            className="input"
                            value={form.phone}
                            maxLength={10}
                            onChange={(e) => setField('phone', onlyDigits(e.target.value).slice(0, 10))}
                            required
                        />
                    </FormField>

                    <FormField
                        id="email"
                        label="البريد الإلكتروني (اختياري)"
                        hint="لتصلك الإشعارات على بريدك أيضًا: تذكير الموعد وجهوزية الوثيقة."
                        error={fieldErrors.email}
                    >
                        <input
                            id="email"
                            type="email"
                            dir="ltr"
                            inputMode="email"
                            autoComplete="email"
                            className="input"
                            placeholder="name@gmail.com"
                            value={form.email}
                            onChange={(e) => setField('email', e.target.value.trim())}
                        />
                    </FormField>

                    <FormField id="password" label="كلمة المرور" hint="8 أحرف على الأقل" error={fieldErrors.password}>
                        <PasswordInput
                            id="password"
                            label="كلمة المرور"
                            value={form.password}
                            onChange={(e) => setField('password', e.target.value)}
                            shown={showPassword}
                            onToggle={() => setShowPassword((prev) => !prev)}
                        />
                    </FormField>

                    <FormField
                        id="password_confirmation"
                        label="تأكيد كلمة المرور"
                        error={fieldErrors.password_confirmation}
                    >
                        <PasswordInput
                            id="password_confirmation"
                            label="تأكيد كلمة المرور"
                            value={form.password_confirmation}
                            onChange={(e) => setField('password_confirmation', e.target.value)}
                            shown={showConfirmPassword}
                            onToggle={() => setShowConfirmPassword((prev) => !prev)}
                        />
                    </FormField>

                    <button type="submit" className="btn-primary w-full" disabled={loading}>
                        {loading ? 'جارٍ الإنشاء...' : 'إنشاء الحساب'}
                    </button>
                </form>

                {confirming && (
                    <BirthConfirmDialog
                        birthDate={form.birth_date}
                        wilaya={confirmNames.wilaya}
                        commune={confirmNames.commune}
                        busy={loading}
                        error={error}
                        onConfirm={confirmAndRegister}
                        onClose={() => setConfirming(false)}
                    />
                )}

                <p className="mt-4 text-center text-sm text-slate-600 dark:text-slate-400">
                    لديك حساب؟{' '}
                    <Link to="/login" className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline">
                        سجّل الدخول
                    </Link>
                </p>
            </div>
        </div>
    );
}
