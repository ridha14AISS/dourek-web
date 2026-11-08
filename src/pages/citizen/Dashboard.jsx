import { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { useAuth } from '../../context/useAuth';
import api, { getErrorMessage } from '../../services/api';
import StatusBadge from '../../components/StatusBadge';
import StatusTimeline from '../../components/StatusTimeline';
import { BirthDataEditor, BirthSummary } from '../../components/BirthData';
import { ResidenceEditor, ResidenceSummary } from '../../components/ResidenceFields';
import { IdCard } from 'lucide-react';
import ActionMenu from '../../components/ActionMenu';
import { SkeletonCards } from '../../components/Skeleton';
import { CalendarClock, Download, FileX2, Maximize2, Trash2, XCircle } from 'lucide-react';
import Modal from '../../components/Modal';
import ConfirmDialog from '../../components/ConfirmDialog';
import SlotPicker from '../../components/SlotPicker';
import { formatDate } from '../../utils/format';
import { useStagger } from '../../utils/motion';
import { downloadFile } from '../../utils/download';
import CorrectDocumentsDialog from './CorrectDocumentsDialog';
import { useDeferredEffect } from '../../utils/hooks';


const HOURS_LIMIT = 24;

/** RG07: يبقى الإلغاء والتأجيل متاحين ما دام الموعد بعد 24 ساعة أو أكثر (والخادم هو الحَكَم) */
function canModify(appointment) {
    const start = new Date(`${appointment.date}T${appointment.start_time}:00`);
    return start.getTime() - Date.now() >= HOURS_LIMIT * 60 * 60 * 1000;
}

function isEditable(dossier) {
    return (
        dossier.status.value === 'waiting' &&
        dossier.appointment &&
        dossier.appointment.status.value === 'booked'
    );
}

/** الملفات التي انتهت بلا ما يُتتبَّع فقط (الخادم هو الحَكَم). «جاهز» لا يُحذف: قد لا تكون الوثيقة سُلّمت بعد */
function isDeletable(dossier) {
    return ['rejected', 'absent', 'cancelled'].includes(dossier.status.value);
}

/* ---------- نافذة حذف الملف ---------- */

function DeleteDialog({ dossier, onClose, onDone }) {
    async function confirm() {
        try {
            await api.delete(`/citizen/dossiers/${dossier.id}`);
        } catch (err) {
            throw new Error(getErrorMessage(err), { cause: err });
        }
        onDone('تم حذف الملف ووثائقه نهائيًا.');
    }

    return (
        <ConfirmDialog
            title="حذف الملف نهائيًا"
            confirmLabel="حذف نهائي"
            danger
            onConfirm={confirm}
            onClose={onClose}
        >
            سيُحذف ملف <strong>{dossier.document_type.label}</strong> (وصل{' '}
            <span dir="ltr">{dossier.receipt_number}</span>) مع كل وثائقه المرفوعة ولا يمكن استرجاعه. هل
            تريد المتابعة؟
        </ConfirmDialog>
    );
}

/* ---------- نافذة الإلغاء ---------- */

function CancelDialog({ dossier, onClose, onDone }) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    async function confirm() {
        setBusy(true);
        setError('');

        try {
            await api.post(`/citizen/appointments/${dossier.appointment.id}/cancel`);
            onDone('تم إلغاء الموعد. يمكنك حجز موعد جديد متى شئت.');
        } catch (err) {
            setError(getErrorMessage(err));
            setBusy(false);
        }
    }

    return (
        <Modal title="إلغاء الموعد" onClose={busy ? () => { } : onClose}>
            <div className="space-y-4">
                {error && <div className="alert-error">{error}</div>}

                <p className="text-sm text-slate-600">
                    هل تريد إلغاء موعد <strong>{dossier.document_type.label}</strong> يوم{' '}
                    <strong>{formatDate(dossier.appointment.date)}</strong> الساعة{' '}
                    <span dir="ltr">{dossier.appointment.start_time}</span>؟ لا يمكن التراجع عن الإلغاء، لكن
                    تستطيع حجز موعد جديد بعده.
                </p>

                <div className="flex justify-end gap-2">
                    <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>
                        تراجع
                    </button>
                    <button
                        type="button"
                        className="inline-flex items-center justify-center rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
                        onClick={confirm}
                        disabled={busy}
                    >
                        {busy ? 'جارٍ الإلغاء...' : 'تأكيد الإلغاء'}
                    </button>
                </div>
            </div>
        </Modal>
    );
}

/* ---------- نافذة التأجيل ---------- */

function RescheduleDialog({ dossier, onClose, onDone }) {
    const appointment = dossier.appointment;

    const [slots, setSlots] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [slotId, setSlotId] = useState(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const loadSlots = useCallback(async () => {
        setLoading(true);
        setLoadError('');

        try {
            const { data } = await api.get('/citizen/slots', {
                params: { student: dossier.is_student_priority ? 1 : 0 },
            });
            // نستبعد الفترة الحالية للموعد (الخادم يرفض تأجيلًا إلى الفترة نفسها)
            setSlots(
                data.data.filter(
                    (slot) => !(slot.date === appointment.date && slot.start_time === appointment.start_time)
                )
            );
        } catch (err) {
            setLoadError(getErrorMessage(err));
        } finally {
            setLoading(false);
        }
    }, [appointment.date, appointment.start_time, dossier.is_student_priority]);

    useDeferredEffect(loadSlots, [loadSlots]);

    async function confirm() {
        if (!slotId) {
            setError('اختر الفترة الجديدة أولًا.');
            return;
        }

        setBusy(true);
        setError('');

        try {
            await api.post(`/citizen/appointments/${appointment.id}/reschedule`, {
                time_slot_id: slotId,
            });
            onDone('تم تأجيل موعدك. رمز QR نفسه ما زال صالحًا.');
        } catch (err) {
            setError(getErrorMessage(err));
            setSlotId(null);
            setBusy(false);
            loadSlots(); // قد تكون الفترة امتلأت: نحدّث القائمة
        }
    }

    return (
        <Modal title="تأجيل الموعد" onClose={busy ? () => { } : onClose}>
            <div className="space-y-4">
                <p className="text-sm text-slate-600">
                    موعدك الحالي: <strong>{formatDate(appointment.date)}</strong> الساعة{' '}
                    <span dir="ltr">{appointment.start_time}</span>. اختر موعدًا جديدًا.
                </p>

                {error && <div className="alert-error">{error}</div>}
                {loadError && <div className="alert-error">{loadError}</div>}
                {loading && <p className="text-sm text-slate-500">جارٍ تحميل الفترات المتاحة...</p>}

                {!loading && !loadError && <SlotPicker slots={slots} value={slotId} onChange={setSlotId} />}

                <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                    <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>
                        تراجع
                    </button>
                    <button
                        type="button"
                        className="btn-primary"
                        onClick={confirm}
                        disabled={busy || !slotId}
                    >
                        {busy ? 'جارٍ التأجيل...' : 'تأكيد التأجيل'}
                    </button>
                </div>
            </div>
        </Modal>
    );
}

/* ---------- بطاقة الملف ---------- */

function DossierCard({ dossier, onCancel, onReschedule, onReceipt, receiptBusy, onCorrect, onDelete, onQrLarge }) {
    const appointment = dossier.appointment;
    const editable = isEditable(dossier);
    const modifiable = editable && canModify(appointment);
    const needsFix = editable && dossier.review.value === 'needs_correction';
    const approved = editable && dossier.review.value === 'approved';

    // إجراء رئيسي واحد حسب حالة الملف، والباقي في قائمة «⋯»
    const menu = [
        needsFix && editable && {
            label: receiptBusy ? 'جارٍ التحميل...' : 'تحميل الوصل PDF',
            icon: Download,
            onClick: onReceipt,
            disabled: receiptBusy,
        },
        editable && {
            label: 'تأجيل الموعد',
            icon: CalendarClock,
            onClick: onReschedule,
            disabled: !modifiable,
            hint: 'متاح حتى 24 ساعة قبل الموعد',
        },
        editable && {
            label: 'إلغاء الموعد',
            icon: XCircle,
            onClick: onCancel,
            danger: true,
            disabled: !modifiable,
            hint: 'متاح حتى 24 ساعة قبل الموعد',
        },
        isDeletable(dossier) && { label: 'حذف الملف نهائيًا', icon: Trash2, onClick: onDelete, danger: true },
    ];

    return (
        <article className="card space-y-4" aria-label={`ملف ${dossier.document_type.label}`}>
            <header className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <h2 className="font-bold text-slate-900 dark:text-white">{dossier.document_type.label}</h2>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-600 dark:text-slate-400">
                        <span>{dossier.reason.label}</span>
                        <span aria-hidden="true">·</span>
                        <span dir="ltr" className="font-mono text-xs">{dossier.receipt_number}</span>
                        {dossier.is_student_priority && (
                            <span className="inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                                أولوية تلميذ (BEM)
                            </span>
                        )}
                    </p>
                </div>
                <StatusBadge status={dossier.status} />
            </header>

            <StatusTimeline status={dossier.status} timeline={dossier.timeline} />

            {appointment && (
                <div className="flex items-stretch gap-3 rounded-xl bg-slate-50 p-3 dark:bg-white/5">
                    <div className="min-w-0 flex-1 self-center text-sm">
                        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">الموعد</div>
                        <div className="font-bold text-slate-900 dark:text-white">{formatDate(appointment.date)}</div>
                        <div className="text-slate-600 dark:text-slate-300">
                            من {appointment.start_time} إلى {appointment.end_time}
                        </div>
                        {editable && (
                            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">قدّم رمز QR للعون عند الشباك.</p>
                        )}
                    </div>

                    {editable && (
                        <button
                            type="button"
                            onClick={onQrLarge}
                            aria-label="تكبير رمز QR"
                            className="qr-white-plate group relative shrink-0 rounded-xl border border-slate-200 bg-white p-2 transition-transform hover:scale-[1.03]"
                        >
                            <QRCodeSVG value={appointment.qr_token} size={88} />
                            <span className="absolute -bottom-1.5 -left-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-700 text-white shadow dark:bg-emerald-500 dark:text-emerald-950">
                                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </span>
                        </button>
                    )}
                </div>
            )}

            {needsFix && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
                    <div className="font-semibold">ملفك ناقص، صحّحه قبل موعدك</div>
                    {dossier.review.note && <p className="mt-0.5 text-xs">ملاحظة العون: {dossier.review.note}</p>}
                </div>
            )}

            {approved && (
                <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                    راجع العون ملفك وهو مكتمل. احضر في موعدك ومعك الوثائق الأصلية.
                </p>
            )}

            {dossier.rejection_reason && <div className="alert-error">سبب الرفض: {dossier.rejection_reason}</div>}

            {editable && (
                <div className="flex items-center gap-2 border-t border-slate-100 pt-3 dark:border-white/10">
                    {needsFix ? (
                        <button type="button" className="btn-primary flex-1 gap-2" onClick={onCorrect}>
                            <FileX2 className="h-4 w-4" aria-hidden="true" />
                            تصحيح الوثائق
                        </button>
                    ) : (
                        <button type="button" className="btn-secondary flex-1 gap-2" onClick={onReceipt} disabled={receiptBusy}>
                            <Download className="h-4 w-4" aria-hidden="true" />
                            {receiptBusy ? 'جارٍ التحميل...' : 'تحميل الوصل PDF'}
                        </button>
                    )}
                    <ActionMenu items={menu} />
                </div>
            )}

            {!editable && isDeletable(dossier) && (
                <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-white/10">
                    <p className="text-xs text-slate-500 dark:text-slate-400">انتهى هذا الملف. يمكنك حذفه مع وثائقه نهائيًا.</p>
                    <button
                        type="button"
                        onClick={onDelete}
                        className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border border-red-300 px-3.5 text-sm font-semibold text-red-700 transition-colors hover:bg-red-50 dark:border-red-500/40 dark:text-red-400 dark:hover:bg-red-500/15"
                    >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        حذف الملف
                    </button>
                </div>
            )}
        </article>
    );
}

/* ---------- بطاقة «بياناتي»: بيانات الميلاد المحفوظة على الحساب ---------- */

function ProfileCard({ user, onUpdated }) {
    const [editing, setEditing] = useState(false);
    const [editingResidence, setEditingResidence] = useState(false);

    return (
        <section className="card space-y-3" aria-labelledby="profile-title">
            <div className="flex items-center justify-between gap-3">
                <h2 id="profile-title" className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                    <IdCard className="h-5 w-5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                    بياناتي
                </h2>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-600/20 bg-emerald-50 px-4 py-3 dark:border-emerald-400/20 dark:bg-emerald-400/10">
                <div className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">رقم التعريف الوطني</div>
                <div
                    dir="ltr"
                    className="font-mono text-base font-bold tabular-nums tracking-[0.12em] text-slate-900 dark:text-white"
                    aria-label={`رقم التعريف الوطني ${user.nin}`}
                >
                    {String(user.nin || '').replace(/(\d{3})(?=\d)/g, '$1 ')}
                </div>
            </div>

            {!user.birth_date && !editing && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
                    تاريخ ميلادك غير محفوظ. أدخله مرة واحدة لتتمكن من الحجز.
                </div>
            )}

            {editing || !user.birth_date ? (
                <BirthDataEditor
                    initial={user}
                    onCancel={user.birth_date ? () => setEditing(false) : undefined}
                    onSaved={(next) => {
                        onUpdated(next);
                        setEditing(false);
                    }}
                />
            ) : (
                <BirthSummary user={user} />
            )}

            {!user.commune_name && !editingResidence && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
                    اختر ولايتك وبلديتك مرة واحدة؛ تُكتب في كل حجز بدل العنوان.
                </div>
            )}

            {editingResidence || !user.commune_name ? (
                <ResidenceEditor
                    initial={user}
                    onCancel={user.commune_name ? () => setEditingResidence(false) : undefined}
                    onSaved={(next) => {
                        onUpdated(next);
                        setEditingResidence(false);
                    }}
                />
            ) : (
                <ResidenceSummary user={user} />
            )}
        </section>
    );
}

export default function Dashboard() {
    const { user, updateUser } = useAuth();
    const gridRef = useRef(null);
    const [dossiers, setDossiers] = useState([]);
    const [loading, setLoading] = useState(true);
    useStagger(gridRef, ':scope > *', [loading], { y: 24, stagger: 0.09 });
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [qrLargeId, setQrLargeId] = useState(null);
    const [action, setAction] = useState(null); // { type: 'cancel' | 'reschedule', dossier }
    const [receiptBusyId, setReceiptBusyId] = useState(null);
    const [receiptError, setReceiptError] = useState('');

    const load = useCallback(async () => {
        try {
            const { data } = await api.get('/citizen/dossiers');
            setDossiers(data.data);
            setError('');
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setLoading(false);
        }
    }, []);

    useDeferredEffect(load, [load]);

    function handleDone(message) {
        setAction(null);
        setNotice(message);
        load();
    }

    async function handleReceipt(dossier) {
        setReceiptBusyId(dossier.id);
        setReceiptError('');

        try {
            await downloadFile(
                `/citizen/appointments/${dossier.appointment.id}/receipt`,
                `receipt-${dossier.receipt_number}.pdf`
            );
        } catch (err) {
            setReceiptError(err.message);
        } finally {
            setReceiptBusyId(null);
        }
    }

    const closeAction = useCallback(() => setAction(null), []);

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold">
                        مرحبًا {user.first_name} {user.last_name}
                    </h1>
                    <p className="text-sm text-slate-500">ملفاتك ومواعيدك</p>
                </div>
                <Link to="/citizen/book" className="btn-primary">
                    حجز موعد جديد
                </Link>
            </div>

            {notice && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                    {notice}
                </div>
            )}

            {error && <div className="alert-error">{error}</div>}
            {receiptError && <div className="alert-error">{receiptError}</div>}

            <ProfileCard user={user} onUpdated={updateUser} />
            {loading && <SkeletonCards count={2} />}

            {!loading && !error && dossiers.length === 0 && (
                <div className="card text-center text-slate-500">
                    لا توجد ملفات بعد. ابدأ بحجز موعدك الأول.
                </div>
            )}

            <div ref={gridRef} className="grid gap-4 md:grid-cols-2">
                {dossiers.map((dossier) => (
                    <DossierCard
                        key={dossier.id}
                        dossier={dossier}
                        onQrLarge={() => setQrLargeId(dossier.id)}
                        onCancel={() => setAction({ type: 'cancel', dossier })}
                        onReschedule={() => setAction({ type: 'reschedule', dossier })}
                        onCorrect={() => setAction({ type: 'correct', dossier })}
                        onReceipt={() => handleReceipt(dossier)}
                        receiptBusy={receiptBusyId === dossier.id}
                        onDelete={() => setAction({ type: 'delete', dossier })}
                    />
                ))}
            </div>

            {qrLargeId && (() => {
                const d = dossiers.find((x) => x.id === qrLargeId);
                if (!d?.appointment) return null;
                return (
                    <Modal title="رمز QR للموعد" onClose={() => setQrLargeId(null)}>
                        <div className="flex flex-col items-center gap-3 text-center">
                            <div className="qr-white-plate rounded-2xl border border-slate-200 bg-white p-4">
                                <QRCodeSVG value={d.appointment.qr_token} size={240} />
                            </div>
                            <div className="text-sm text-slate-600 dark:text-slate-300">
                                <div className="font-bold text-slate-900 dark:text-white">{d.document_type.label}</div>
                                {formatDate(d.appointment.date)} · {d.appointment.start_time}
                            </div>
                            <div dir="ltr" className="font-mono text-xs text-slate-500">{d.receipt_number}</div>
                            <button type="button" className="btn-secondary w-full" onClick={() => setQrLargeId(null)}>
                                إغلاق
                            </button>
                        </div>
                    </Modal>
                );
            })()}

            {action?.type === 'cancel' && (
                <CancelDialog dossier={action.dossier} onClose={closeAction} onDone={handleDone} />
            )}
            {action?.type === 'reschedule' && (
                <RescheduleDialog dossier={action.dossier} onClose={closeAction} onDone={handleDone} />
            )}
            {action?.type === 'correct' && (
                <CorrectDocumentsDialog dossier={action.dossier} onClose={closeAction} onDone={handleDone} />
            )}
            {action?.type === 'delete' && (
                <DeleteDialog dossier={action.dossier} onClose={closeAction} onDone={handleDone} />
            )}
        </div>
    );
}