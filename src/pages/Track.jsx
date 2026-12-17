import { useRef, useState } from 'react';
import api, { getErrorMessage, getFieldErrors } from '../services/api';
import BrandLogo from '../components/BrandLogo';
import FormField from '../components/FormField';
import StatusBadge from '../components/StatusBadge';
import { STATUS_HINTS } from '../utils/statusHints';
import { onlyDigits } from '../utils/format';

const PHONE_RE = /^0[5-7][0-9]{8}$/;
import { useStagger } from '../utils/motion';

export default function Track() {
    const [receipt, setReceipt] = useState('');
    const [phone, setPhone] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [fieldErrors, setFieldErrors] = useState({});
    const [result, setResult] = useState(null);
    const rootRef = useRef(null);
    useStagger(rootRef, '[data-result]', [result], { y: 22, duration: 0.6 });

    async function handleSubmit(e) {
        e.preventDefault();
        setError('');
        setFieldErrors({});
        setResult(null);

        if (!PHONE_RE.test(phone)) {
            setFieldErrors({ phone: 'أدخل رقم الهاتف المسجَّل في حسابك (10 أرقام، مثال: 0550123456).' });
            return;
        }

        setLoading(true);
        try {
            const { data } = await api.post('/track', {
                receipt_number: receipt.trim().toUpperCase(),
                phone,
            });
            setResult(data);
        } catch (err) {
            const fields = getFieldErrors(err);
            setFieldErrors(fields);
            if (Object.keys(fields).length === 0) {
                setError(getErrorMessage(err));
            }
        } finally {
            setLoading(false);
        }
    }

    return (
        <div ref={rootRef} className="mx-auto max-w-md space-y-6">
            <div className="card">
                <BrandLogo variant="card" />
                <h1 className="mb-1 text-xl font-bold dark:text-white">تتبع ملفك</h1>
                <p className="mb-5 text-sm text-slate-500 dark:text-slate-400">
                    أدخل رقم الوصل ورقم الهاتف المسجَّل في حسابك معًا.
                </p>

                <form onSubmit={handleSubmit} className="space-y-4">
                    {error && <div className="alert-error">{error}</div>}

                    <FormField id="receipt" label="رقم الوصل" error={fieldErrors.receipt_number}>
                        <input
                            id="receipt"
                            dir="ltr"
                            className="input"
                            placeholder="DRK-2026-000001"
                            value={receipt}
                            onChange={(e) => setReceipt(e.target.value)}
                            required
                        />
                    </FormField>

                    <FormField id="phone" label="رقم الهاتف" error={fieldErrors.phone}>
                        <input
                            id="phone"
                            type="tel"
                            dir="ltr"
                            inputMode="numeric"
                            className="input"
                            placeholder="0550123456"
                            value={phone}
                            maxLength={10}
                            onChange={(e) => setPhone(onlyDigits(e.target.value).slice(0, 10))}
                            required
                        />
                    </FormField>

                    <button type="submit" className="btn-primary w-full" disabled={loading}>
                        {loading ? 'جارٍ البحث...' : 'تتبع'}
                    </button>
                </form>
            </div>

            {result && (
                <div data-result className="card space-y-3">
                    <div className="flex items-center justify-between">
                        <span className="text-sm text-slate-500">رقم الوصل</span>
                        <span dir="ltr" className="font-semibold">
                            {result.receipt_number}
                        </span>
                    </div>
                    <div className="flex items-center justify-between">
                        <span className="text-sm text-slate-500">الحالة</span>
                        <StatusBadge status={result.status} />
                    </div>
                    <p className="text-sm text-slate-600">{STATUS_HINTS[result.status.value]}</p>
                    {result.rejection_reason && (
                        <div className="alert-error">سبب الرفض: {result.rejection_reason}</div>
                    )}
                </div>
            )}
        </div>
    );
}
