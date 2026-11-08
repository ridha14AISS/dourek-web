import { useState } from 'react';
import { AlertTriangle, Lock } from 'lucide-react';
import api, { getErrorMessage, getFieldErrors } from '../services/api';
import { formatDate } from '../utils/format';
import DatePartsField from './DatePartsField';
import FormField from './FormField';
import Modal from './Modal';

export const BIRTH_LOCK_NOTE = 'بعد أول حجز تُقفل بيانات الميلاد ولا يغيّرها إلا العون عند الشباك.';

/** حقلا تاريخ الميلاد ومكانه (مشتركان بين التسجيل والحجز وفضاء المواطن) */
export function BirthFields({ values, errors = {}, onChange, idPrefix = 'birth' }) {
    return (
        <>
            <FormField id={`${idPrefix}_date`} label="تاريخ الميلاد" error={errors.birth_date}>
                <DatePartsField id={`${idPrefix}_date`} value={values.birth_date} onChange={(iso) => onChange('birth_date', iso)} />
            </FormField>

            <FormField id={`${idPrefix}_place`} label="مكان الميلاد" error={errors.birth_place} hint="البلدية كما في شهادة الميلاد">
                <input
                    id={`${idPrefix}_place`}
                    className="input"
                    value={values.birth_place}
                    maxLength={100}
                    autoComplete="off"
                    onChange={(e) => onChange('birth_place', e.target.value)}
                />
            </FormField>
        </>
    );
}

/** «هل أنت متأكد من تاريخ الميلاد؟»: يُعرض قبل الحفظ لأن البيانات تُقفل بعد أول حجز */
export function BirthConfirmDialog({ birthDate, birthPlace, onConfirm, onClose, busy = false, error = '' }) {
    return (
        <Modal title="تأكيد بيانات الميلاد" onClose={busy ? () => {} : onClose}>
            <div className="space-y-4">
                {error && <div className="alert-error">{error}</div>}

                <p className="text-sm text-slate-700 dark:text-slate-300">هل أنت متأكد من تاريخ ومكان ميلادك؟</p>

                <dl className="rounded-xl bg-slate-50 p-4 text-sm dark:bg-white/5">
                    <div className="flex items-center justify-between gap-3">
                        <dt className="text-slate-500 dark:text-slate-400">تاريخ الميلاد</dt>
                        <dd className="text-base font-bold text-slate-900 dark:text-white">{formatDate(birthDate)}</dd>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-3">
                        <dt className="text-slate-500 dark:text-slate-400">مكان الميلاد</dt>
                        <dd className="font-semibold text-slate-900 dark:text-white">{birthPlace}</dd>
                    </div>
                </dl>

                <p className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{BIRTH_LOCK_NOTE} تأكد من مطابقتها لشهادة الميلاد.</span>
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

/** ملخص بيانات الميلاد المحفوظة على الحساب، مع حالة القفل */
export function BirthSummary({ user, onEdit }) {
    return (
        <div className="rounded-xl bg-slate-50 p-3 text-sm dark:bg-white/5">
            <div className="flex items-start justify-between gap-3">
                <div>
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">تاريخ الميلاد</div>
                    <div className="font-bold text-slate-900 dark:text-white">{formatDate(user.birth_date)}</div>
                    <div className="mt-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">مكان الميلاد</div>
                    <div className="font-semibold text-slate-900 dark:text-white">{user.birth_place}</div>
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
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                {user.birth_locked ? 'لتصحيح هذه البيانات راجع العون عند الشباك ومعك شهادة الميلاد.' : BIRTH_LOCK_NOTE}
            </p>
        </div>
    );
}

/**
 * إدخال بيانات الميلاد وحفظها على الحساب (PATCH /citizen/profile) بعد تأكيد المواطن.
 * يُستعمل حين تكون البيانات ناقصة (حسابات قديمة) أو لتعديلها قبل أول حجز.
 */
export function BirthDataEditor({ initial, onSaved, onCancel }) {
    const [values, setValues] = useState({ birth_date: initial?.birth_date || '', birth_place: initial?.birth_place || '' });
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
        if (!values.birth_place.trim()) problems.birth_place = 'مكان الميلاد مطلوب.';
        setErrors(problems);
        if (Object.keys(problems).length) return;
        setError('');
        setConfirming(true);
    }

    async function save() {
        setBusy(true);
        setError('');
        try {
            const { data } = await api.patch('/citizen/profile', {
                birth_date: values.birth_date,
                birth_place: values.birth_place.trim(),
            });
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
                    حفظ بيانات الميلاد
                </button>
            </div>

            {confirming && (
                <BirthConfirmDialog
                    birthDate={values.birth_date}
                    birthPlace={values.birth_place.trim()}
                    busy={busy}
                    onConfirm={save}
                    onClose={() => setConfirming(false)}
                />
            )}
        </div>
    );
}
