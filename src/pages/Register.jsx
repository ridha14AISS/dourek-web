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

export default function Register() {
    const { user, register } = useAuth();
    const navigate = useNavigate();

    const [form, setForm] = useState({
        nin: '',
        first_name: '',
        last_name: '',
        birth_date: '',
        wilaya_code: '',
        commune_id: '',
        phone: '',
        password: '',
        password_confirmation: '',
    });
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [error, setError] = useState('');
    const [fieldErrors, setFieldErrors] = useState({});
    const [confirmNames, setConfirmNames] = useState({ wilaya: '', commune: '' });
    const [confirming, setConfirming] = useState(false); // «هل أنت متأكد من تاريخ الميلاد؟»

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

        if (form.nin.length !== 18) {
            setFieldErrors({ nin: 'رقم التعريف الوطني يتكون من 18 رقمًا.' });
            return;
        }

        if (!/^0[5-7][0-9]{8}$/.test(form.phone)) {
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
                <BrandLogo variant="card" />
                <h1 className="mb-1 text-xl font-bold dark:text-white">إنشاء حساب</h1>
                <p className="mb-5 text-sm text-slate-500 dark:text-slate-400">
                    رقم التعريف الوطني موجود في شهادة الميلاد S12.
                </p>

                <form onSubmit={handleSubmit} className="space-y-4">
                    {error && <div className="alert-error">{error}</div>}

                    <FormField id="nin" label="رقم التعريف الوطني (18 رقمًا)" error={fieldErrors.nin}>
                        <input
                            id="nin"
                            dir="ltr"
                            inputMode="numeric"
                            className="input"
                            value={form.nin}
                            maxLength={18}
                            onChange={(e) => setField('nin', onlyDigits(e.target.value).slice(0, 18))}
                            required
                        />
                    </FormField>

                    <div className="grid gap-4 min-[400px]:grid-cols-2">
                        <FormField id="first_name" label="الاسم" error={fieldErrors.first_name}>
                            <input
                                id="first_name"
                                className="input"
                                value={form.first_name}
                                onChange={(e) => setField('first_name', e.target.value)}
                                required
                            />
                        </FormField>

                        <FormField id="last_name" label="اللقب" error={fieldErrors.last_name}>
                            <input
                                id="last_name"
                                className="input"
                                value={form.last_name}
                                onChange={(e) => setField('last_name', e.target.value)}
                                required
                            />
                        </FormField>
                    </div>

                    <BirthFields
                        values={form}
                        errors={fieldErrors}
                        onChange={setField}
                        idPrefix="birth"
                    />

                    <ResidenceFields values={form} errors={fieldErrors} onChange={setField} idPrefix="reg_res" />

                    <FormField
                        id="phone"
                        label="رقم الهاتف"
                        hint="ستدخل به إلى حسابك، مع رقم التعريف الوطني. مثال: 0555123456"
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
                        id="password"
                        label="كلمة المرور"
                        hint="8 أحرف على الأقل"
                        error={fieldErrors.password}
                    >
                        <div className="relative">
                            <input
                                id="password"
                                type={showPassword ? 'text' : 'password'}
                                dir="ltr"
                                className="input pr-10"
                                value={form.password}
                                onChange={(e) => setField('password', e.target.value)}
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

                    <FormField
                        id="password_confirmation"
                        label="تأكيد كلمة المرور"
                        error={fieldErrors.password_confirmation}
                    >
                        <div className="relative">
                            <input
                                id="password_confirmation"
                                type={showConfirmPassword ? 'text' : 'password'}
                                dir="ltr"
                                className="input pr-10"
                                value={form.password_confirmation}
                                onChange={(e) => setField('password_confirmation', e.target.value)}
                                required
                            />
                            <button
                                type="button"
                                onClick={() => setShowConfirmPassword((prev) => !prev)}
                                aria-label={showConfirmPassword ? 'إخفاء تأكيد كلمة المرور' : 'إظهار تأكيد كلمة المرور'}
                                title={showConfirmPassword ? 'إخفاء تأكيد كلمة المرور' : 'إظهار تأكيد كلمة المرور'}
                                className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 transition hover:text-slate-600"
                            >
                                {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                        </div>
                    </FormField>

                    <button type="submit" className="btn-primary w-full" disabled={loading}>
                        {loading ? 'جارٍ الإنشاء...' : 'إنشاء الحساب'}
                    </button>
                </form>

                {confirming && (
                    <BirthConfirmDialog
                        nin={form.nin}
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
