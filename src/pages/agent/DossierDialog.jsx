import { useCallback, useState } from 'react';
import api, { getErrorMessage, getFieldErrors } from '../../services/api';
import Modal from '../../components/Modal';
import StatusBadge from '../../components/StatusBadge';
import RequiredDocuments from '../../components/RequiredDocuments';
import DatePartsField from '../../components/DatePartsField';
import { SkeletonDetails } from '../../components/Skeleton';
import FormField from '../../components/FormField';
import { formatDate } from '../../utils/format';
import { useDeferredEffect } from '../../utils/hooks';

// الانتقالات المسموحة بعد تسجيل حضور المواطن (مطابقة لما يقبله الخادم)
const ACTIONS = {
    received: [
        { status: 'processing', label: 'بدء المعالجة' },
        { status: 'rejected', label: 'رفض الملف' },
    ],
    processing: [
        { status: 'ready', label: 'الوثيقة جاهزة للاستلام' },
        { status: 'rejected', label: 'رفض الملف' },
    ],
};

const FINAL_HINTS = {
    ready: 'الوثيقة جاهزة. يحجز المواطن موعدًا لاستلامها، وتُسلَّم له بمسح رمز موعد الاستلام.',
    delivered: 'اكتمل الملف: سُلِّمت الوثيقة للمواطن.',
    rejected: 'الملف مرفوض ولا يمكن إعادته إلى حالة أخرى. يستطيع المواطن تقديم طلب جديد.',
    absent: 'لم يحضر المواطن في موعده. يُحذف الملف تلقائيًا في نهاية اليوم؛ إن حضر أو كان له عذر فألغِ الغياب قبل ذلك.',
    cancelled: 'أُلغي هذا الموعد.',
};

function InfoRow({ label, children }) {
    return (
        <div className="flex items-start justify-between gap-3 text-sm">
            <span className="shrink-0 text-slate-500">{label}</span>
            <span className="text-left font-medium">{children}</span>
        </div>
    );
}

function Block({ title, children }) {
    return (
        <section className="space-y-2 rounded-lg border border-slate-200 p-4">
            <h3 className="text-sm font-semibold text-slate-700">{title}</h3>
            {children}
        </section>
    );
}

const CHECKED_NOTICE = {
    deposit: 'تم تسجيل حضور المواطن واستقبال ملفه ✓',
    pickup: 'تم تسليم الوثيقة للمواطن ✓',
};

/** justCheckedIn: null أو نوع الموعد الذي سُجّل للتو ('deposit' | 'pickup') */
export default function DossierDialog({ dossierId, today, justCheckedIn, onClose, onChanged }) {
    const [dossier, setDossier] = useState(null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [busy, setBusy] = useState(false);
    const [actionError, setActionError] = useState('');
    const [notice, setNotice] = useState(CHECKED_NOTICE[justCheckedIn] || '');
    const [rejecting, setRejecting] = useState(false);
    const [reason, setReason] = useState('');
    const [revertMode, setRevertMode] = useState(''); // '' | 'excuse' | 'attended'
    const [revertReason, setRevertReason] = useState('');
    const [birthEdit, setBirthEdit] = useState(null); // { birth_date } أثناء تصحيح تاريخ الميلاد
    const [birthErrors, setBirthErrors] = useState({});

    const load = useCallback(async () => {
        try {
            const { data } = await api.get(`/agent/dossiers/${dossierId}`);
            setDossier(data.data);
            setLoadError('');
        } catch (err) {
            setLoadError(getErrorMessage(err));
        } finally {
            setLoading(false);
        }
    }, [dossierId]);

    useDeferredEffect(load, [load]);

    async function saveBirth() {
        const problems = {};
        if (!birthEdit.birth_date) problems.birth_date = 'أدخل تاريخ ميلاد كاملًا وصحيحًا.';
        setBirthErrors(problems);
        if (Object.keys(problems).length) return;

        setBusy(true);
        setActionError('');
        try {
            const { data } = await api.patch(`/agent/dossiers/${dossierId}/citizen-birth`, {
                birth_date: birthEdit.birth_date,
            });
            setDossier(data.data);
            setBirthEdit(null);
            setNotice('تم تصحيح تاريخ ميلاد المواطن على حسابه وعلى هذا الملف ✓');
        } catch (err) {
            const fields = getFieldErrors(err);
            if (Object.keys(fields).length) setBirthErrors(fields);
            else setActionError(getErrorMessage(err));
        } finally {
            setBusy(false);
        }
    }

    async function changeStatus(status, rejectionReason) {
        setBusy(true);
        setActionError('');

        try {
            const body = { status };
            if (status === 'rejected') {
                body.rejection_reason = rejectionReason;
            }

            const { data } = await api.patch(`/agent/dossiers/${dossierId}/status`, body);

            setDossier(data.data);
            setRejecting(false);
            setReason('');
            setNotice(`تم تغيير الحالة إلى «${data.data.status.label}».`);
            onChanged();
        } catch (err) {
            setActionError(getErrorMessage(err));
            load(); // قد يكون عون آخر غيّر الحالة قبلك
        } finally {
            setBusy(false);
        }
    }

    function confirmReject() {
        if (!reason.trim()) {
            setActionError('اكتب سبب الرفض.');
            return;
        }
        changeStatus('rejected', reason.trim());
    }

    async function manualCheckIn(target) {
        setBusy(true);
        setActionError('');

        try {
            await api.post('/agent/check-in', { qr_token: target.qr_token, method: 'manual' });
            setNotice(CHECKED_NOTICE[target.kind?.value] || CHECKED_NOTICE.deposit);
            await load();
            onChanged();
        } catch (err) {
            setActionError(getErrorMessage(err));
        } finally {
            setBusy(false);
        }
    }

    async function submitRevertAbsence() {
        if (!revertReason.trim()) {
            setActionError('اكتب سبب إلغاء الغياب أو العذر المقبول.');
            return;
        }

        setBusy(true);
        setActionError('');

        try {
            const { data } = await api.post(`/agent/appointments/${dossier.appointment.id}/revert-absence`, {
                mode: revertMode,
                reason: revertReason.trim(),
            });

            setDossier(data.data);
            setRevertMode('');
            setRevertReason('');
            setNotice(
                revertMode === 'excuse'
                    ? 'تم تسجيل العذر المقبول بنجاح (لن يُحتسب هذا الغياب ضمن العقوبة).'
                    : 'تم تصحيح حالة الموعد وتسجيل حضور المواطن بنجاح ✓'
            );
            onChanged();
        } catch (err) {
            setActionError(getErrorMessage(err));
            load();
        } finally {
            setBusy(false);
        }
    }

    const appointment = dossier?.appointment;
    const pickup = dossier?.pickup_appointment;
    const canManualCheckIn =
        dossier?.status.value === 'waiting' &&
        appointment?.status.value === 'booked' &&
        appointment?.date === today;
    const canManualHandOver =
        dossier?.status.value === 'ready' &&
        pickup?.status.value === 'booked' &&
        pickup?.date === today;
    const actions = dossier ? ACTIONS[dossier.status.value] : null;

    return (
        <>
            <Modal title="ملف المواطن" size="lg" onClose={busy ? () => { } : onClose}>
                <div className="space-y-4">
                    {loading && <SkeletonDetails />}
                    {loadError && <div className="alert-error">{loadError}</div>}

                    {dossier && (
                        <>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <span dir="ltr" className="text-lg font-bold">
                                    {dossier.receipt_number}
                                </span>
                                <span className="flex flex-wrap items-center gap-2">
                                    {dossier.is_student_priority && (
                                        <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                                            أولوية تلميذ (شهادة التعليم المتوسط)
                                        </span>
                                    )}
                                    <StatusBadge status={dossier.status} />
                                </span>
                            </div>

                            {notice && (
                                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                                    {notice}
                                </div>
                            )}

                            {dossier.rejection_reason && (
                                <div className="alert-error">سبب الرفض: {dossier.rejection_reason}</div>
                            )}

                            <div className="grid gap-4 md:grid-cols-2">
                                <Block title="المواطن">
                                    <InfoRow label="الاسم">
                                        {dossier.citizen.first_name} {dossier.citizen.last_name}
                                    </InfoRow>
                                    <InfoRow label="رقم الهاتف">
                                        <span dir="ltr">{dossier.citizen.phone}</span>
                                    </InfoRow>
                                    <InfoRow label="تاريخ الميلاد">{formatDate(dossier.birth_date)}</InfoRow>
                                    {dossier.birth_place && <InfoRow label="مكان الميلاد">{dossier.birth_place}</InfoRow>}
                                    <InfoRow label="العنوان">{dossier.address}</InfoRow>

                                    {birthEdit ? (
                                        <div className="mt-3 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/5">
                                            <p className="text-xs text-slate-600 dark:text-slate-400">
                                                طابق شهادة الميلاد الأصلية. التصحيح يُحدَّث على حساب المواطن وعلى هذا الملف ويُسجَّل باسمك.
                                            </p>
                                            <FormField id="agent-birth-date" label="تاريخ الميلاد" error={birthErrors.birth_date}>
                                                <DatePartsField
                                                    id="agent-birth-date"
                                                    value={birthEdit.birth_date}
                                                    onChange={(iso) => setBirthEdit((b) => ({ ...b, birth_date: iso }))}
                                                />
                                            </FormField>
                                            <div className="flex justify-end gap-2">
                                                <button type="button" className="btn-secondary" disabled={busy} onClick={() => setBirthEdit(null)}>
                                                    إلغاء
                                                </button>
                                                <button type="button" className="btn-primary" disabled={busy} onClick={saveBirth}>
                                                    {busy ? 'جارٍ الحفظ...' : 'حفظ التصحيح'}
                                                </button>
                                            </div>
                                        </div>
                                    ) : (
                                        <button
                                            type="button"
                                            className="mt-2 text-sm font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                                            onClick={() => {
                                                setBirthErrors({});
                                                setBirthEdit({ birth_date: dossier.birth_date });
                                            }}
                                        >
                                            تصحيح تاريخ الميلاد
                                        </button>
                                    )}
                                </Block>

                                <Block title="الطلب والموعد">
                                    <InfoRow label="الوثيقة">{dossier.document_type.label}</InfoRow>
                                    <InfoRow label="السبب">{dossier.reason.label}</InfoRow>
                                    {appointment && (
                                        <>
                                            <InfoRow label="موعد الإيداع">{formatDate(appointment.date)}</InfoRow>
                                            <InfoRow label="الفترة">
                                                <span dir="ltr">
                                                    {appointment.start_time} - {appointment.end_time}
                                                </span>
                                            </InfoRow>
                                            <InfoRow label="حالة الموعد">
                                                <span className="inline-flex flex-wrap items-center gap-1.5">
                                                    <span>{appointment.status.label}</span>
                                                    {appointment.excused_at && (
                                                        <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                                                            بعذر مقبول
                                                        </span>
                                                    )}
                                                </span>
                                            </InfoRow>
                                        </>
                                    )}
                                    {pickup && (
                                        <div className="mt-2 space-y-2 border-t border-slate-100 pt-2 dark:border-white/10">
                                            <InfoRow label="موعد الاستلام">{formatDate(pickup.date)}</InfoRow>
                                            <InfoRow label="فترة الاستلام">
                                                <span dir="ltr">
                                                    {pickup.start_time} - {pickup.end_time}
                                                </span>
                                            </InfoRow>
                                            <InfoRow label="حالته">{pickup.status.label}</InfoRow>
                                        </div>
                                    )}
                                </Block>
                            </div>

                            <Block title="الوثائق المطلوبة (تُفحص أصولها عند الشباك)">
                                <RequiredDocuments items={dossier.required_documents} compact />
                                {dossier.is_student_priority && (
                                    <div className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
                                        هذا الملف مقدَّم بصفة <strong>تلميذ مقبل على شهادة التعليم المتوسط</strong> وهي صفة
                                        يصرّح بها المواطن بنفسه. تحقق من «الشهادة المدرسية» ومن عمره عند الشباك.
                                    </div>
                                )}
                            </Block>

                            {dossier.status.value === 'waiting' ? (
                                <Block title="الاستقبال عند الشباك">
                                    <p className="text-xs text-slate-500">
                                        عند حضور المواطن افحص الوثائق الأصلية المذكورة أعلاه، ثم امسح رمز موعده (أو سجّل
                                        حضوره يدويًا). إن نقصت وثيقة فارفض الملف بعد الاستقبال مع ذكر السبب.
                                    </p>

                                    {actionError && <div className="alert-error">{actionError}</div>}

                                    {canManualCheckIn ? (
                                        <button
                                            type="button"
                                            className="btn-primary"
                                            onClick={() => manualCheckIn(appointment)}
                                            disabled={busy}
                                        >
                                            {busy ? 'جارٍ التسجيل...' : 'تسجيل الحضور (دون مسح)'}
                                        </button>
                                    ) : (
                                        <p className="text-sm text-slate-600 dark:text-slate-400">
                                            بانتظار حضور المواطن في موعده.
                                        </p>
                                    )}
                                </Block>
                            ) : (
                                <Block title="الإجراء">
                                    {actionError && <div className="alert-error">{actionError}</div>}

                                    {actions && !rejecting && (
                                        <div className="flex flex-wrap gap-2">
                                            {actions.map((action) =>
                                                action.status === 'rejected' ? (
                                                    <button
                                                        key={action.status}
                                                        type="button"
                                                        disabled={busy}
                                                        onClick={() => {
                                                            setActionError('');
                                                            setRejecting(true);
                                                        }}
                                                        className="inline-flex items-center justify-center rounded-lg border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-60"
                                                    >
                                                        {action.label}
                                                    </button>
                                                ) : (
                                                    <button
                                                        key={action.status}
                                                        type="button"
                                                        className="btn-primary"
                                                        disabled={busy}
                                                        onClick={() => changeStatus(action.status)}
                                                    >
                                                        {busy ? 'جارٍ الحفظ...' : action.label}
                                                    </button>
                                                )
                                            )}
                                        </div>
                                    )}

                                    {actions && rejecting && (
                                        <div className="space-y-2 rounded-lg border border-red-200 bg-red-50 p-3">
                                            <label htmlFor="reject-reason" className="label">
                                                سبب الرفض (يراه المواطن)
                                            </label>
                                            <textarea
                                                id="reject-reason"
                                                rows={3}
                                                maxLength={500}
                                                className="input"
                                                placeholder="مثال: شهادة الإقامة منتهية الصلاحية، يرجى تقديم شهادة حديثة."
                                                value={reason}
                                                onChange={(e) => setReason(e.target.value)}
                                            />
                                            <div className="flex gap-2">
                                                <button
                                                    type="button"
                                                    disabled={busy}
                                                    onClick={confirmReject}
                                                    className="inline-flex items-center justify-center rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
                                                >
                                                    {busy ? 'جارٍ الحفظ...' : 'تأكيد الرفض'}
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn-secondary"
                                                    disabled={busy}
                                                    onClick={() => {
                                                        setRejecting(false);
                                                        setActionError('');
                                                    }}
                                                >
                                                    تراجع
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                    {!actions && FINAL_HINTS[dossier.status.value] && (
                                        <p className="text-sm text-slate-600">{FINAL_HINTS[dossier.status.value]}</p>
                                    )}

                                    {canManualHandOver && (
                                        <button
                                            type="button"
                                            className="btn-primary mt-2"
                                            onClick={() => manualCheckIn(pickup)}
                                            disabled={busy}
                                        >
                                            {busy ? 'جارٍ التسجيل...' : 'تسليم الوثيقة (دون مسح)'}
                                        </button>
                                    )}

                                    {dossier.status.value === 'absent' && appointment?.status.value === 'missed' && (
                                        <div className="mt-3 space-y-3 border-t border-slate-100 pt-3">
                                            {appointment.excused_at && (
                                                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                                                    تم تسجيل عذر مقبول لهذا الغياب، ولن يُحتسب ضمن عقوبة الغياب المتكرر.
                                                </div>
                                            )}

                                            {!revertMode ? (
                                                <div className="flex flex-wrap gap-2">
                                                    {!appointment.excused_at && (
                                                        <button
                                                            type="button"
                                                            disabled={busy}
                                                            onClick={() => {
                                                                setActionError('');
                                                                setRevertReason('');
                                                                setRevertMode('excuse');
                                                            }}
                                                            className="btn-secondary"
                                                        >
                                                            تسجيل عذر مقبول (إعفاء من العقوبة)
                                                        </button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        disabled={busy}
                                                        onClick={() => {
                                                            setActionError('');
                                                            setRevertReason('');
                                                            setRevertMode('attended');
                                                        }}
                                                        className="btn-primary"
                                                    >
                                                        تصحيح خطأ الوسم (المواطن حضر فعلًا)
                                                    </button>
                                                </div>
                                            ) : (
                                                <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                                                    <label htmlFor="revert-reason" className="label">
                                                        {revertMode === 'excuse'
                                                            ? 'سبب العذر المقبول (يبقى الموعد فائتًا ولا يُحتسب في العقوبة)'
                                                            : 'سبب تصحيح الوسم إلى «حضر» (يُفتح الملف للاستقبال)'}
                                                    </label>
                                                    <input
                                                        id="revert-reason"
                                                        type="text"
                                                        maxLength={255}
                                                        className="input"
                                                        placeholder={
                                                            revertMode === 'excuse'
                                                                ? 'مثال: شهادة طبية / ظرف قاهر مثبت'
                                                                : 'مثال: حضر المواطن في الموعد وتعذّر مسح رمز QR حينها'
                                                        }
                                                        value={revertReason}
                                                        onChange={(e) => setRevertReason(e.target.value)}
                                                    />
                                                    <div className="flex gap-2">
                                                        <button
                                                            type="button"
                                                            className="btn-primary"
                                                            disabled={busy}
                                                            onClick={submitRevertAbsence}
                                                        >
                                                            {busy ? 'جارٍ الحفظ...' : 'تأكيد'}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="btn-secondary"
                                                            disabled={busy}
                                                            onClick={() => {
                                                                setRevertMode('');
                                                                setActionError('');
                                                            }}
                                                        >
                                                            تراجع
                                                        </button>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </Block>
                            )}
                        </>
                    )}

                    <div className="flex justify-end border-t border-slate-100 pt-4">
                        <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>
                            إغلاق
                        </button>
                    </div>
                </div>
            </Modal>

        </>
    );
}
