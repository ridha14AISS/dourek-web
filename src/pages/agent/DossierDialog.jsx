import { useCallback, useEffect, useRef, useState } from 'react';
import api, { getErrorMessage, getFieldErrors } from '../../services/api';
import Modal from '../../components/Modal';
import StatusBadge from '../../components/StatusBadge';
import ReviewBadge from '../../components/ReviewBadge';
import CorrectionBadge from '../../components/CorrectionBadge';
import DatePartsField from '../../components/DatePartsField';
import FormField from '../../components/FormField';
import { timeAgo } from '../../utils/format';
import { fetchBlob } from '../../utils/download';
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
    ready: 'اكتمل الملف: الوثيقة جاهزة للاستلام.',
    rejected: 'الملف مرفوض ولا يمكن إعادته إلى حالة أخرى. يستطيع المواطن تقديم طلب جديد.',
    absent: 'لم يحضر المواطن في موعده، ويستطيع حجز موعد جديد.',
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

export default function DossierDialog({ dossierId, today, justCheckedIn, onClose, onChanged }) {
    const [dossier, setDossier] = useState(null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [busy, setBusy] = useState(false);
    const [actionError, setActionError] = useState('');
    const [notice, setNotice] = useState(justCheckedIn ? 'تم تسجيل حضور المواطن بنجاح ✓' : '');
    const [rejecting, setRejecting] = useState(false);
    const [reason, setReason] = useState('');
    const [preview, setPreview] = useState(null);
    const [reviewMode, setReviewMode] = useState(false);
    const [reviewNote, setReviewNote] = useState('');
    const [reviewError, setReviewError] = useState('');
    const [revertMode, setRevertMode] = useState(''); // '' | 'excuse' | 'attended'
    const [revertReason, setRevertReason] = useState('');
    const [birthEdit, setBirthEdit] = useState(null); // { birth_date, birth_place } أثناء تصحيح بيانات الميلاد
    const [birthErrors, setBirthErrors] = useState({});

    const previewUrl = useRef('');
    const previewSeq = useRef(0);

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

    // تحرير رابط المعاينة عند إغلاق النافذة
    useEffect(
        () => () => {
            if (previewUrl.current) {
                URL.revokeObjectURL(previewUrl.current);
            }
        },
        []
    );

    async function saveBirth() {
        const problems = {};
        if (!birthEdit.birth_date) problems.birth_date = 'أدخل تاريخ ميلاد كاملًا وصحيحًا.';
        if (!birthEdit.birth_place.trim()) problems.birth_place = 'مكان الميلاد مطلوب.';
        setBirthErrors(problems);
        if (Object.keys(problems).length) return;

        setBusy(true);
        setActionError('');
        try {
            const { data } = await api.patch(`/agent/dossiers/${dossierId}/citizen-birth`, {
                birth_date: birthEdit.birth_date,
                birth_place: birthEdit.birth_place.trim(),
            });
            setDossier(data.data);
            setBirthEdit(null);
            setNotice('تم تصحيح بيانات ميلاد المواطن على حسابه وعلى هذا الملف ✓');
        } catch (err) {
            const fields = getFieldErrors(err);
            if (Object.keys(fields).length) setBirthErrors(fields);
            else setActionError(getErrorMessage(err));
        } finally {
            setBusy(false);
        }
    }

    function closePreview() {
        previewSeq.current += 1;
        if (previewUrl.current) {
            URL.revokeObjectURL(previewUrl.current);
            previewUrl.current = '';
        }
        setPreview(null);
    }

    async function openDocument(doc) {
        closePreview();
        const seq = previewSeq.current;
        const base = { name: doc.label, fileName: doc.original_name };

        setPreview({ ...base, loading: true });

        try {
            const blob = await fetchBlob(`/agent/documents/${doc.id}`);

            if (seq !== previewSeq.current) {
                return; // أُغلقت المعاينة قبل اكتمال التحميل
            }

            const url = URL.createObjectURL(blob);
            previewUrl.current = url;
            setPreview({ ...base, url, type: blob.type });
        } catch (err) {
            if (seq === previewSeq.current) {
                setPreview({ ...base, error: err.message });
            }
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

    async function manualCheckIn() {
        setBusy(true);
        setActionError('');

        try {
            await api.post('/agent/check-in', { qr_token: dossier.appointment.qr_token });
            setNotice('تم تسجيل حضور المواطن بنجاح ✓');
            await load();
            onChanged();
        } catch (err) {
            setActionError(getErrorMessage(err));
        } finally {
            setBusy(false);
        }
    }

    async function submitReview(decision) {
        if (decision === 'needs_correction' && !reviewNote.trim()) {
            setReviewError('اكتب ما ينقص الملف ليعرف المواطن ما يصحّحه.');
            return;
        }

        setBusy(true);
        setReviewError('');

        try {
            const body = { decision };
            if (decision === 'needs_correction') {
                body.note = reviewNote.trim();
            }

            const { data } = await api.post(`/agent/dossiers/${dossierId}/review`, body);

            setDossier(data.data);
            setReviewMode(false);
            setReviewNote('');
            setNotice(
                decision === 'approved'
                    ? 'تم اعتماد الملف، وأُخبر المواطن بأنه يستطيع الحضور في موعده.'
                    : 'تم إخبار المواطن بما ينقص ملفه.'
            );
            onChanged();
        } catch (err) {
            setReviewError(getErrorMessage(err));
            load();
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
    const canManualCheckIn =
        dossier?.status.value === 'waiting' &&
        appointment?.status.value === 'booked' &&
        appointment?.date === today;
    const actions = dossier ? ACTIONS[dossier.status.value] : null;

    return (
        <>
            <Modal title="ملف المواطن" size="lg" onClose={busy ? () => { } : onClose}>
                <div className="space-y-4">
                    {loading && <p className="text-sm text-slate-500">جارٍ تحميل الملف...</p>}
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
                                    {dossier.review.value !== 'pending' && <ReviewBadge review={dossier.review} />}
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
                                    <InfoRow label="رقم التعريف">
                                        <span dir="ltr">{dossier.citizen.nin}</span>
                                    </InfoRow>
                                    <InfoRow label="تاريخ الميلاد">{formatDate(dossier.birth_date)}</InfoRow>
                                    <InfoRow label="مكان الميلاد">{dossier.birth_place}</InfoRow>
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
                                            <FormField id="agent-birth-place" label="مكان الميلاد" error={birthErrors.birth_place}>
                                                <input
                                                    id="agent-birth-place"
                                                    className="input"
                                                    maxLength={100}
                                                    value={birthEdit.birth_place}
                                                    onChange={(e) => setBirthEdit((b) => ({ ...b, birth_place: e.target.value }))}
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
                                                setBirthEdit({ birth_date: dossier.birth_date, birth_place: dossier.birth_place || '' });
                                            }}
                                        >
                                            تصحيح بيانات الميلاد
                                        </button>
                                    )}
                                </Block>

                                <Block title="الطلب والموعد">
                                    <InfoRow label="الوثيقة">{dossier.document_type.label}</InfoRow>
                                    <InfoRow label="السبب">{dossier.reason.label}</InfoRow>
                                    {appointment && (
                                        <>
                                            <InfoRow label="يوم الموعد">{formatDate(appointment.date)}</InfoRow>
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
                                </Block>
                            </div>

                            <Block title="الوثائق المرفوعة">
                                {dossier.correction && (
                                    <div
                                        role="status"
                                        className="space-y-1.5 rounded-lg border border-sky-300 bg-sky-50 px-3 py-2.5 text-sm text-sky-900"
                                    >
                                        <div className="font-semibold">
                                            صحّح المواطن {dossier.correction.documents.length === 1 ? 'وثيقة واحدة' : `${dossier.correction.documents.length} وثائق`}{' '}
                                            بعد إخطاره ({timeAgo(dossier.correction.corrected_at)})
                                        </div>
                                        <div className="text-xs">
                                            الوثائق المُصحَّحة: {dossier.correction.documents.map((d) => d.label).join('، ')}
                                        </div>
                                        {dossier.correction.note && (
                                            <div className="text-xs">ما طلبته منه: {dossier.correction.note}</div>
                                        )}
                                    </div>
                                )}
                                <p className="text-xs text-slate-500">
                                    تحقّق من صحة ووضوح الوثائق المرفوعة قبل حضور المواطن، وطابقها مع الأصول عند الشباك.
                                </p>
                                {dossier.documents.length === 0 && (
                                    <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-500">
                                        حُذفت الوثائق المرفوعة لهذا الملف في تنظيف دوري لتحرير المساحة.
                                    </p>
                                )}
                                <ul className="divide-y divide-slate-100">
                                    {dossier.documents.map((doc) => (
                                        <li
                                            key={doc.id}
                                            className={`flex items-center justify-between gap-3 py-2 ${
                                                doc.corrected_at ? 'rounded-lg border-r-4 border-sky-500 bg-sky-50/70 px-3 dark:bg-sky-500/10' : ''
                                            }`}
                                        >
                                            <div className="min-w-0">
                                                <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
                                                    {doc.label}
                                                    {doc.corrected_at && (
                                                        <span className="inline-flex items-center rounded-full bg-sky-600 px-2 py-0.5 text-xs font-semibold text-white">
                                                            صُحّحت · {timeAgo(doc.corrected_at)}
                                                        </span>
                                                    )}
                                                </div>
                                                <div dir="ltr" className="truncate text-xs text-slate-500">
                                                    {doc.original_name}
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                className="btn-secondary shrink-0"
                                                onClick={() => openDocument(doc)}
                                            >
                                                عرض
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            </Block>

                            {dossier.status.value === 'waiting' ? (
                                <Block title="المراجعة المسبقة">
                                    <p className="text-xs text-slate-500">
                                        تحقق من الوثائق المرفوعة قبل حضور المواطن: هل كلها موجودة ومقروءة وتخص صاحب
                                        الملف؟ اعتمد الملف إن كان مكتملًا فيحضر المواطن مطمئنًا، وإن نقصه شيء فأخبره الآن
                                        ليصحّحه قبل أن يتنقل. أما مقارنة النسخ بالأصول فتتم عند الشباك.
                                    </p>

                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="text-sm text-slate-500">الحالة:</span>
                                        <ReviewBadge review={dossier.review} />
                                        <CorrectionBadge correction={dossier.correction} />
                                    </div>

                                    {dossier.review.note && (
                                        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                                            ما أُبلغ به المواطن: {dossier.review.note}
                                        </div>
                                    )}

                                    {dossier.is_student_priority && (
                                        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
                                            هذا الملف مقدَّم بصفة <strong>تلميذ مقبل على شهادة التعليم المتوسط</strong> وهي صفة
                                            يصرّح بها المواطن بنفسه. تحقق من «الشهادة المدرسية» ومن عمره، وإن لم تثبت الصفة
                                            فأخبره بالنقص ليصحّح ملفه.
                                        </div>
                                    )}

                                    {reviewError && <div className="alert-error">{reviewError}</div>}
                                    {actionError && <div className="alert-error">{actionError}</div>}

                                    {!reviewMode ? (
                                        <div className="space-y-2">
                                            {dossier.review.value === 'approved' ? (
                                                <p className="text-sm text-emerald-700">
                                                    تم اعتماد الوثائق المرفوعة، وبانتظار حضور المواطن في موعده.
                                                </p>
                                            ) : (
                                                <div className="flex flex-wrap gap-2">
                                                    <button
                                                        type="button"
                                                        className="btn-primary"
                                                        disabled={busy}
                                                        onClick={() => submitReview('approved')}
                                                    >
                                                        {busy ? 'جارٍ الحفظ...' : 'الملف مكتمل، اعتماد'}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={busy}
                                                        onClick={() => {
                                                            setReviewError('');
                                                            setReviewNote(dossier.review.note || '');
                                                            setReviewMode(true);
                                                        }}
                                                        className="inline-flex items-center justify-center rounded-lg border border-amber-300 bg-white px-4 py-2.5 text-sm font-semibold text-amber-800 transition hover:bg-amber-50 disabled:opacity-60"
                                                    >
                                                        {dossier.review.value === 'needs_correction'
                                                            ? 'تعديل الملاحظة'
                                                            : 'الملف ناقص، إخطار المواطن'}
                                                    </button>
                                                </div>
                                            )}

                                            {canManualCheckIn && (
                                                <div>
                                                    <button
                                                        type="button"
                                                        className="btn-secondary"
                                                        onClick={manualCheckIn}
                                                        disabled={busy}
                                                    >
                                                        {busy ? 'جارٍ التسجيل...' : 'تسجيل الحضور (دون مسح)'}
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3">
                                            <label htmlFor="review-note" className="label">
                                                ما الذي ينقص؟ (يراه المواطن)
                                            </label>
                                            <textarea
                                                id="review-note"
                                                rows={3}
                                                maxLength={500}
                                                className="input"
                                                placeholder="مثال: صورة شهادة الإقامة غير مقروءة، وشهادة الميلاد ناقصة الصفحة الثانية."
                                                value={reviewNote}
                                                onChange={(e) => setReviewNote(e.target.value)}
                                            />
                                            <div className="flex gap-2">
                                                <button
                                                    type="button"
                                                    className="btn-primary"
                                                    disabled={busy}
                                                    onClick={() => submitReview('needs_correction')}
                                                >
                                                    {busy ? 'جارٍ الإرسال...' : 'إرسال الملاحظة للمواطن'}
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn-secondary"
                                                    disabled={busy}
                                                    onClick={() => {
                                                        setReviewMode(false);
                                                        setReviewError('');
                                                    }}
                                                >
                                                    تراجع
                                                </button>
                                            </div>
                                        </div>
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

            {preview && (
                <Modal title={preview.name} size="lg" onClose={closePreview}>
                    <div className="space-y-4">
                        {preview.loading && <p className="text-sm text-slate-500">جارٍ تحميل الوثيقة...</p>}
                        {preview.error && <div className="alert-error">{preview.error}</div>}

                        {preview.url && preview.type?.startsWith('image/') && (
                            <img
                                src={preview.url}
                                alt={preview.name}
                                className="mx-auto max-h-[65vh] rounded-lg border border-slate-200"
                            />
                        )}

                        {preview.url && preview.type === 'application/pdf' && (
                            <iframe
                                src={preview.url}
                                title={preview.name}
                                className="h-[65vh] w-full rounded-lg border border-slate-200"
                            />
                        )}

                        {preview.url &&
                            !preview.type?.startsWith('image/') &&
                            preview.type !== 'application/pdf' && (
                                <div className="alert-error">تعذّر عرض هذا النوع من الملفات. حمّله لفتحه.</div>
                            )}

                        <div className="flex flex-wrap justify-between gap-2 border-t border-slate-100 pt-4">
                            {preview.url ? (
                                <div className="flex flex-wrap gap-2">
                                    <a href={preview.url} target="_blank" rel="noreferrer" className="btn-secondary">
                                        فتح في تبويب جديد
                                    </a>
                                    <a href={preview.url} download={preview.fileName} className="btn-secondary">
                                        تحميل
                                    </a>
                                </div>
                            ) : (
                                <span />
                            )}
                            <button type="button" className="btn-primary" onClick={closePreview}>
                                إغلاق المعاينة
                            </button>
                        </div>
                    </div>
                </Modal>
            )}
        </>
    );
}
