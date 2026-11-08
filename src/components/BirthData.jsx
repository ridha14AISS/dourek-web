import { useState } from 'react';
import { AlertTriangle, Lock } from 'lucide-react';
import api, { getErrorMessage, getFieldErrors } from '../services/api';
import { formatDate } from '../utils/format';
import DatePartsField from './DatePartsField';
import FormField from './FormField';
import Modal from './Modal';

export const BIRTH_LOCK_NOTE = 'بعد أول حجز يُقفل تاريخ الميلاد ولا يغيّره إلا العون عند الشباك.';

/** حقل تاريخ الميلاد (مشترك بين التسجيل والحجز وفضاء المواطن) */
export function BirthFields({ values, errors = {}, onChange, idPrefix = 'birth' }) {
    return (
        <FormField id={`${idPrefix}_date`} label="تاريخ الميلاد" error={errors.birth_date}>
            <DatePartsField id={`${idPrefix}_date`} value={values.birth_date} onChange={(iso) => onChange('birth_date', iso)} />
        </FormField>
    );
}

/**
 * «هل أنت متأكد؟»: يُعرض قبل الحفظ لأن تاريخ الميلاد يُقفل بعد أول حجز.
 * عند التسجيل تُعرض معه بقية البيانات الأساسية (رقم التعريف والولاية والبلدية).
 */
export function BirthConfirmDialog({ birthDate, nin, wilaya, commune, onConfirm, onClose, busy = false, error = '' }) {
    const full = Boolean(nin || wilaya || commune);

    return (
        <Modal title={full ? 'تأكيد بياناتك' : 'تأكيد تاريخ الميلاد'} onClose={busy ? () => {} : onClose}>
            <div className="space-y-4">
                {error && <div className="alert-error">{error}</div>}

                <p className="text-sm text-slate-700 dark:text-slate-300">
                    {full ? 'هل أنت متأكد من صحة هذه البيانات؟' : 'هل أنت متأكد من تاريخ ميلادك؟'}
                </p>

                <dl className="space-y-2.5 rounded-xl bg-slate-50 p-4 text-sm dark:bg-white/5">
                    {nin && (
                        <div className="flex items-center justify-between gap-3">
                            <dt className="text-slate-500 dark:text-slate-400">رقم التعريف الوطني</dt>
                            <dd dir="ltr" className="font-mono text-base font-bold tracking-wide text-slate-900 dark:text-white">
                                {nin}
                            </dd>
                        </div>
                    )}
                    <div className="flex items-center justify-between gap-3">
                        <dt className="text-slate-500 dark:text-slate-400">تاريخ الميلاد</dt>
                        <dd className="text-base font-bold text-slate-900 dark:text-white">{formatDate(birthDate)}</dd>
                    </div>
                    {wilaya && (
                        <div className="flex items-center justify-between gap-3">
                            <dt className="text-slate-500 dark:text-slate-400">الولاية</dt>
                            <dd className="font-bold text-slate-900 dark:text-white">{wilaya}</dd>
                        </div>
                    )}
                    {commune && (
                        <div className="flex items-center justify-between gap-3">
                            <dt className="text-slate-500 dark:text-slate-400">البلدية</dt>
                            <dd className="font-bold text-slate-900 dark:text-white">{commune}</dd>
                        </div>
                    )}
                </dl>

                <p className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{BIRTH_LOCK_NOTE} تأكد من مطابقته لشهادة الميلاد.</span>
                </p>

                <div className="flex justify-end gap-2">
                    <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>
                        تعديل
                    </button>
                    <button type="button" className="btn-primary" onClick={onConfirm} disabled={busy}>
                        {busy ? 'جارٍ الحفظ...' : 'نعم، متأكد'}
                    </button>
                </div>
            </div>
        </Modal>
    );
}

/** تاريخ الميلاد المحفوظ على الحساب، مع حالة القفل */
export function BirthSummary({ user, onEdit }) {
    return (
        <div className="rounded-xl bg-slate-50 p-3 text-sm dark:bg-white/5">
            <div className="flex items-start justify-between gap-3">
                <div>
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">تاريخ الميلاد</div>
                    <div className="font-bold text-slate-900 dark:text-white">{formatDate(user.birth_date)}</div>
                </div>
                {user.birth_locked ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:bg-white/10 dark:text-slate-300">
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                        مقفلة
                    </span>
                ) : (
                    onEdit && (
                        <button type="button" className="btn-secondary !min-h-9 !px-3 !py-1.5 text-xs" onClick={onEdit}>
                            تعديل
                        </button>
                    )
                )}
            </div>
            {user.birth_locked && (
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                    لتصحيح تاريخ الميلاد راجع العون عند الشباك ومعك شهادة الميلاد.
                </p>
            )}
        </div>
    );
}

/**
 * إدخال بيانات الميلاد وحفظها على الحساب (PATCH /citizen/profile) بعد تأكيد المواطن.
 * يُستعمل حين تكون البيانات ناقصة (حسابات قديمة) أو لتعديلها قبل أول حجز.
 */
export function BirthDataEditor({ initial, onSaved, onCancel }) {
    const [values, setValues] = useState({ birth_date: initial?.birth_date || '' });
    const [errors, setErrors] = useState({});
    const [confirming, setConfirming] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    function change(name, value) {
        setValues((v) => ({ ...v, [name]: value }));
        setErrors((e) => ({ ...e, [name]: undefined }));
    }

    function review() {
        const problems = {};
        if (!values.birth_date) problems.birth_date = 'أدخل تاريخ ميلاد كاملًا وصحيحًا (يوم، شهر، سنة).';
        setErrors(problems);
        if (Object.keys(problems).length) return;
        setError('');
        setConfirming(true);
    }

    async function save() {
        setBusy(true);
        setError('');
        try {
            const { data } = await api.patch('/citizen/profile', { birth_date: values.birth_date });
            setConfirming(false);
            onSaved?.(data.data ?? data);
        } catch (err) {
            const fields = getFieldErrors(err);
            if (Object.keys(fields).length) {
                setErrors(fields);
                setConfirming(false);
            } else {
                setError(getErrorMessage(err));
            }
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="space-y-4">
            {error && <div className="alert-error">{error}</div>}
            <BirthFields values={values} errors={errors} onChange={change} idPrefix="profile_birth" />
            <div className="flex flex-wrap justify-end gap-2">
                {onCancel && (
                    <button type="button" className="btn-secondary" onClick={onCancel}>
                        إلغاء
                    </button>
                )}
                <button type="button" className="btn-primary" onClick={review}>
                    حفظ تاريخ الميلاد
                </button>
            </div>

            {confirming && (
                <BirthConfirmDialog
                    birthDate={values.birth_date}
                    busy={busy}
                    onConfirm={save}
                    onClose={() => setConfirming(false)}
                />
            )}
        </div>
    );
}
