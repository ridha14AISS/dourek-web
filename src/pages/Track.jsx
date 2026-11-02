import { useState } from 'react';
import api, { getErrorMessage, getFieldErrors } from '../services/api';
import BrandLogo from '../components/BrandLogo';
import FormField from '../components/FormField';
import StatusBadge, { STATUS_HINTS } from '../components/StatusBadge';
import { onlyDigits } from '../utils/format';

export default function Track() {
    const [receipt, setReceipt] = useState('');
    const [nin, setNin] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [fieldErrors, setFieldErrors] = useState({});
    const [result, setResult] = useState(null);

    async function handleSubmit(e) {
        e.preventDefault();
        setError('');
        setFieldErrors({});
        setResult(null);

        if (nin.length !== 18) {
            setFieldErrors({ nin: 'رقم التعريف الوطني يتكون من 18 رقمًا.' });
            return;
        }

        setLoading(true);
        try {
            const { data } = await api.post('/track', {
                receipt_number: receipt.trim().toUpperCase(),
                nin,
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
        <div className="mx-auto max-w-md space-y-6">
            <div className="card">
                <BrandLogo variant="card" />
                <h1 className="mb-1 text-xl font-bold">تتبع ملفك</h1>
                <p className="mb-5 text-sm text-slate-500">
                    أدخل رقم الوصل ورقم التعريف الوطني معًا.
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

                    <FormField id="nin" label="رقم التعريف الوطني (18 رقمًا)" error={fieldErrors.nin}>
                        <input
                            id="nin"
                            dir="ltr"
                            inputMode="numeric"
                            className="input"
                            placeholder="123456789012345678"
                            value={nin}
                            maxLength={18}
                            onChange={(e) => setNin(onlyDigits(e.target.value).slice(0, 18))}
                            required
                        />
                    </FormField>

                    <button type="submit" className="btn-primary w-full" disabled={loading}>
                        {loading ? 'جارٍ البحث...' : 'تتبع'}
                    </button>
                </form>
            </div>

            {result && (
                <div className="card space-y-3">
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
