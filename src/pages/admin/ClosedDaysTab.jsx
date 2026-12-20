import { useCallback, useEffect, useState } from 'react';
import { useOnSync } from '../../utils/sync';
import api, { getErrorMessage, getFieldErrors } from '../../services/api';
import ConfirmDialog from '../../components/ConfirmDialog';
import { CalendarOff, Flag, PartyPopper, Wrench } from 'lucide-react';
import ComboBox from '../../components/ComboBox';
import DatePicker from '../../components/DatePicker';
import { SkeletonRows } from '../../components/Skeleton';
import FormField from '../../components/FormField';
import { formatDate, todayIso } from '../../utils/format';

const REASON_OPTIONS = [
    { value: 'عطلة رسمية', icon: CalendarOff, hint: 'يوم عطلة معلن من الدولة' },
    { value: 'عطل تقني', icon: Wrench, hint: 'عطب في النظام أو التجهيزات' },
    { value: 'حداد وطني', icon: Flag, hint: 'إغلاق بسبب حداد' },
    { value: 'عيد', icon: PartyPopper, hint: 'عيد ديني أو وطني' },
];

export default function ClosedDaysTab() {
    const [days, setDays] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');

    const [date, setDate] = useState('');
    const [reason, setReason] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [fieldErrors, setFieldErrors] = useState({});
    const [notice, setNotice] = useState('');
    const [needConfirm, setNeedConfirm] = useState(null); // { count }

    const [reopening, setReopening] = useState(null);

    const load = useCallback(async () => {
        try {
            const { data } = await api.get('/admin/closed-days');
            setDays(data.data);
            setLoadError('');
        } catch (err) {
            setLoadError(getErrorMessage(err));
        } finally {
            setLoading(false);
        }
    }, []);

    useOnSync(load); // تغيير من جهاز أو حساب آخر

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

    async function close(cancelAppointments) {
        setBusy(true);
        setError('');
        setFieldErrors({});
        setNotice('');

        try {
            const { data } = await api.post('/admin/closed-days', {
                date,
                reason: reason.trim() || undefined,
                cancel_appointments: cancelAppointments,
            });

            setNotice(
                `تم إغلاق ${formatDate(data.data.date)}` +
                (data.cancelled_appointments > 0
                    ? `، وأُلغي ${data.cancelled_appointments} موعدًا.`
                    : '.')
            );
            setDate('');
            setReason('');
            setNeedConfirm(null);
            load();
        } catch (err) {
            const errors = err.response?.data?.errors;

            if (err.response?.status === 422 && errors?.cancel_appointments) {
                // يوجد مواعيد محجوزة: نطلب موافقة صريحة قبل إلغائها
                const count = Number((errors.cancel_appointments[0].match(/\d+/) || [])[0]) || null;
                setNeedConfirm({ count });
            } else {
                const fields = getFieldErrors(err);
                setFieldErrors(fields);
                if (Object.keys(fields).length === 0) {
                    setError(getErrorMessage(err));
                }
                setNeedConfirm(null);
            }
        } finally {
            setBusy(false);
        }
    }

    function handleSubmit(e) {
        e.preventDefault();

        if (!date) {
            setFieldErrors({ date: 'حدّد اليوم المراد إغلاقه.' });
            return;
        }

        close(false);
    }

    async function reopen() {
        try {
            await api.delete(`/admin/closed-days/${reopening.id}`);
        } catch (err) {
            throw new Error(getErrorMessage(err), { cause: err });
        }
        setReopening(null);
        setNotice('تمت إعادة فتح اليوم. لا تُستعاد المواعيد التي أُلغيت عند إغلاقه.');
        load();
    }

    return (
        <div className="space-y-6">
            <form onSubmit={handleSubmit} className="card space-y-4">
                <div>
                    <h2 className="font-semibold">إغلاق يوم</h2>
                    <p className="text-xs text-slate-500">
                        لا تظهر فترات اليوم المغلق للحجز. استعمله للعطل الرسمية والأعطال التقنية.
                    </p>
                </div>

                {error && <div className="alert-error">{error}</div>}
                {notice && (
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                        {notice}
                    </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                    <FormField id="close-date" label="اليوم" error={fieldErrors.date}>
                        <DatePicker
                            id="close-date"
                            min={todayIso()}
                            value={date}
                            onChange={(iso) => {
                                setDate(iso);
                                setNeedConfirm(null);
                                setFieldErrors({});
                                setNotice('');
                            }}
                        />
                    </FormField>

                    <FormField id="close-reason" label="السبب (اختياري)" error={fieldErrors.reason}>
                        <ComboBox
                            id="close-reason"
                            value={reason}
                            onChange={setReason}
                            options={REASON_OPTIONS}
                            maxLength={255}
                            panelTitle="اختر سببًا أو اكتب سببك"
                        />
                    </FormField>
                </div>

                {needConfirm && (
                    <div className="space-y-3 rounded-lg border border-amber-300 bg-amber-50 p-4">
                        <p className="text-sm font-semibold text-amber-900">
                            يوجد {needConfirm.count ? `${needConfirm.count} ` : ''}موعد محجوز في هذا اليوم.
                        </p>
                        <p className="text-sm text-amber-800">
                            إغلاق اليوم سيُلغي هذه المواعيد ويُشعر أصحابها. ملفات مواعيد الإيداع تُحذف نهائيًا، ويستطيع
                            أصحابها حجز موعد جديد في يوم آخر مباشرة؛ أما مواعيد الاستلام فتبقى وثائقها جاهزة. لا يمكن
                            التراجع بعد التنفيذ.
                        </p>
                        <div className="flex flex-wrap gap-2">
                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => close(true)}
                                className="inline-flex items-center justify-center rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
                            >
                                {busy ? 'جارٍ التنفيذ...' : 'إغلاق اليوم وإلغاء المواعيد'}
                            </button>
                            <button
                                type="button"
                                className="btn-secondary"
                                disabled={busy}
                                onClick={() => setNeedConfirm(null)}
                            >
                                تراجع
                            </button>
                        </div>
                    </div>
                )}

                {!needConfirm && (
                    <button type="submit" className="btn-primary" disabled={busy}>
                        {busy ? 'جارٍ الإغلاق...' : 'إغلاق اليوم'}
                    </button>
                )}
            </form>

            <section className="space-y-3">
                <h2 className="font-semibold">الأيام المغلقة القادمة</h2>

                {loadError && <div className="alert-error">{loadError}</div>}
                {loading && <SkeletonRows rows={3} />}

                {!loading && !loadError && days.length === 0 && (
                    <div className="card text-center text-slate-500">لا توجد أيام مغلقة قادمة.</div>
                )}

                {days.length > 0 && (
                    <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                        {days.map((day) => (
                            <li key={day.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                                <div>
                                    <div className="font-semibold">{formatDate(day.date)}</div>
                                    <div className="text-xs text-slate-500">{day.reason || 'بلا سبب مسجّل'}</div>
                                </div>
                                <button type="button" className="btn-secondary" onClick={() => setReopening(day)}>
                                    إعادة الفتح
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            {reopening && (
                <ConfirmDialog
                    title="إعادة فتح اليوم"
                    confirmLabel="إعادة الفتح"
                    onConfirm={reopen}
                    onClose={() => setReopening(null)}
                >
                    سيعود {formatDate(reopening.date)} متاحًا للحجز بفتراته. المواعيد التي أُلغيت عند إغلاقه لا
                    تُستعاد، ويحجز أصحابها من جديد.
                </ConfirmDialog>
            )}
        </div>
    );
}