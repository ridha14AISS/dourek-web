import { useCallback, useEffect, useState } from 'react';
import api, { getErrorMessage } from '../../services/api';
import ConfirmDialog from '../../components/ConfirmDialog';
import { CalendarClock } from 'lucide-react';
import ComboBox from '../../components/ComboBox';
import FormField from '../../components/FormField';
import { SkeletonStats } from '../../components/Skeleton';

const PERIODS = [
    { days: 30, label: 'أقدم من 30 يومًا' },
    { days: 90, label: 'أقدم من 3 أشهر' },
    { days: 180, label: 'أقدم من 6 أشهر' },
    { days: 365, label: 'أقدم من سنة' },
];

const PERIOD_OPTIONS = PERIODS.map((p) => ({ value: p.days, label: p.label, icon: CalendarClock }));

function formatBytes(bytes) {
    if (!bytes) {
        return '0 ك.ب';
    }
    if (bytes < 1024 * 1024) {
        return `${Math.max(1, Math.round(bytes / 1024))} ك.ب`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(1)} م.ب`;
}

export default function CleanupTab() {
    const [days, setDays] = useState(90);
    const [preview, setPreview] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [confirming, setConfirming] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        setError('');

        try {
            const { data } = await api.get('/admin/cleanup', { params: { days } });
            setPreview(data.data);
        } catch (err) {
            setPreview(null);
            setError(getErrorMessage(err));
        } finally {
            setLoading(false);
        }
    }, [days]);

    // تأجيل الاستدعاء إلى microtask: لا setState متزامن داخل الـeffect، والتنظيف يمنع الجلب المزدوج في StrictMode
    useEffect(() => {
        let active = true;
        Promise.resolve().then(() => {
            if (active) load();
        });
        return () => {
            active = false;
        };
    }, [load]);

    async function purge() {
        let result;

        try {
            const { data } = await api.post('/admin/cleanup', { days });
            result = data.data;
        } catch (err) {
            throw new Error(getErrorMessage(err), { cause: err });
        }

        setConfirming(false);
        setNotice(
            `اكتمل التنظيف: حُذفت ${result.documents} وثيقة مرفوعة من ${result.dossiers} ملفًا، ` +
            `وحُرّرت مساحة ${formatBytes(result.bytes)}، وحُذف ${result.notifications} إشعارًا مقروءًا. ` +
            'بقيت الملفات والمواعيد والسجلات كما هي.'
        );
        load();
    }

    const nothing = preview && preview.dossiers === 0 && preview.notifications === 0;

    return (
        <div className="space-y-6">
            <div className="card space-y-4">
                <div>
                    <h2 className="font-semibold">تنظيف البيانات القديمة</h2>
                    <p className="text-xs text-slate-500">
                        يحذف نهائيًا <strong>الوثائق المرفوعة فقط</strong> (صور شهادات الميلاد والإقامة وغيرها) من الملفات
                        المنتهية (جاهزة، مرفوضة، غياب، ملغاة)، إضافةً إلى الإشعارات المقروءة القديمة. تبقى الملفات
                        والمواعيد وسجل الحالات لأنها أساس الإحصائيات وأثر التدقيق. لا يمسّ أي ملف ما زال قيد المعالجة.
                    </p>
                </div>

                {error && <div className="alert-error">{error}</div>}
                {notice && (
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                        {notice}
                    </div>
                )}

                <FormField id="cleanup-days" label="الملفات التي آخر تحديث لها">
                    <ComboBox
                        id="cleanup-days"
                        strict
                        value={days}
                        onChange={(v) => {
                            setDays(Number(v));
                            setNotice('');
                        }}
                        options={PERIOD_OPTIONS}
                        panelTitle="اختر المدة"
                    />
                </FormField>

                {loading && <SkeletonStats count={4} />}

                {!loading && preview && (
                    <dl className="grid gap-3 text-sm sm:grid-cols-4">
                        <div className="rounded-lg bg-slate-50 p-3">
                            <dt className="text-slate-500">ملفات تُحذف وثائقها</dt>
                            <dd className="text-lg font-bold">{preview.dossiers}</dd>
                        </div>
                        <div className="rounded-lg bg-slate-50 p-3">
                            <dt className="text-slate-500">وثائق مرفوعة</dt>
                            <dd className="text-lg font-bold">{preview.documents}</dd>
                        </div>
                        <div className="rounded-lg bg-slate-50 p-3">
                            <dt className="text-slate-500">المساحة المحرَّرة</dt>
                            <dd className="text-lg font-bold">{formatBytes(preview.bytes)}</dd>
                        </div>
                        <div className="rounded-lg bg-slate-50 p-3">
                            <dt className="text-slate-500">إشعارات مقروءة</dt>
                            <dd className="text-lg font-bold">{preview.notifications}</dd>
                        </div>
                    </dl>
                )}

                {nothing && <p className="text-sm text-slate-500">لا توجد بيانات قديمة تستحق الحذف في هذه المدة.</p>}

                <div>
                    <button
                        type="button"
                        disabled={loading || !preview || nothing}
                        onClick={() => setConfirming(true)}
                        className="inline-flex items-center justify-center rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
                    >
                        حذف البيانات القديمة
                    </button>
                </div>
            </div>

            {confirming && preview && (
                <ConfirmDialog
                    title="تأكيد الحذف النهائي"
                    confirmLabel="حذف نهائي"
                    danger
                    onConfirm={purge}
                    onClose={() => setConfirming(false)}
                >
                    ستُحذف نهائيًا {preview.documents} وثيقة مرفوعة من {preview.dossiers} ملفًا (
                    {formatBytes(preview.bytes)}) و{preview.notifications} إشعارًا مقروءًا. تبقى الملفات والمواعيد
                    والسجلات. لا يمكن التراجع عن هذه العملية.
                </ConfirmDialog>
            )}
        </div>
    );
}

