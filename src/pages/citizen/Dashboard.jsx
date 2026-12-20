import { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { useAuth } from '../../context/useAuth';
import api, { getErrorMessage, getFieldErrors } from '../../services/api';
import StatusBadge from '../../components/StatusBadge';
import StatusTimeline from '../../components/StatusTimeline';
import { BirthDataEditor, BirthSummary } from '../../components/BirthData';
import { ResidenceEditor, ResidenceSummary } from '../../components/ResidenceFields';
import { AlertTriangle, IdCard, Mail, Phone } from 'lucide-react';
import ActionMenu from '../../components/ActionMenu';
import { SkeletonCards } from '../../components/Skeleton';
import { CalendarCheck, CalendarClock, Download, Maximize2, PackageCheck, Trash2, XCircle } from 'lucide-react';
import Modal from '../../components/Modal';
import ConfirmDialog from '../../components/ConfirmDialog';
import SlotPicker from '../../components/SlotPicker';
import RequiredDocuments from '../../components/RequiredDocuments';
import PushCard from '../../components/PushCard';
import { formatDate, onlyDigits } from '../../utils/format';
import { useStagger } from '../../utils/motion';
import { downloadFile } from '../../utils/download';
import { useDeferredEffect } from '../../utils/hooks';
import { useOnSync } from '../../utils/sync';


/** إلغاء موعد إيداع قبل أقل من هذه المدة من وقته يُسجَّل إنذارًا (والخادم هو الحَكَم) */
const LATE_CANCEL_HOURS = 24;

function startOf(appointment) {
    return new Date(`${appointment.date}T${appointment.start_time}:00`);
}

/** RG07: الإلغاء والتأجيل متاحان في أي وقت ما دام الموعد لم يبدأ */
function canModify(appointment) {
    return startOf(appointment).getTime() > Date.now();
}

/** إلغاء متأخر = إنذار (موعد إيداع فقط؛ موعد الاستلام بلا إنذار) */
function isLateCancel(appointment) {
    return appointment?.kind?.value !== 'pickup'
        && startOf(appointment).getTime() - Date.now() < LATE_CANCEL_HOURS * 60 * 60 * 1000;
}

/** موعد الإيداع القادم: الملف «قيد الانتظار» وموعده محجوز */
function isEditable(dossier) {
    return (
        dossier.status.value === 'waiting' &&
        dossier.appointment &&
        dossier.appointment.status.value === 'booked'
    );
}

/** موعد استلام الوثيقة القادم: الوثيقة «جاهزة» وموعد استلامها محجوز */
function upcomingPickup(dossier) {
    const pickup = dossier.pickup_appointment;
    return dossier.status.value === 'ready' && pickup?.status.value === 'booked' ? pickup : null;
}

/** الموعد القادم الذي يُعرض رمزه ويُلغى أو يُؤجَّل: الإيداع أو الاستلام */
function activeAppointment(dossier) {
    if (isEditable(dossier)) return dossier.appointment;
    return upcomingPickup(dossier);
}

/** الملفات المنتهية فقط (الخادم هو الحَكَم). «جاهز» لا يُحذف: الوثيقة ما زالت بانتظار صاحبها */
function isDeletable(dossier) {
    return ['delivered', 'rejected', 'absent', 'cancelled'].includes(dossier.status.value);
}

const isPickup = (appointment) => appointment?.kind?.value === 'pickup';

/* ---------- نافذة حذف الملف ---------- */

function DeleteDialog({ dossier, onClose, onDone }) {
    async function confirm() {
        try {
            await api.delete(`/citizen/dossiers/${dossier.id}`);
        } catch (err) {
            throw new Error(getErrorMessage(err), { cause: err });
        }
        onDone('تم حذف الملف نهائيًا.');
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
            <span dir="ltr">{dossier.receipt_number}</span>) من قائمتك ولا يمكن استرجاعه. هل تريد المتابعة؟
        </ConfirmDialog>
    );
}

/* ---------- نافذة الإلغاء ---------- */

function CancelDialog({ dossier, appointment, warnings, onClose, onDone }) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const pickup = isPickup(appointment);
    const late = isLateCancel(appointment);

    async function confirm() {
        setBusy(true);
        setError('');

        try {
            const { data } = await api.post(`/citizen/appointments/${appointment.id}/cancel`);
            const warning = data.warning;
            let message = pickup
                ? 'تم إلغاء موعد الاستلام. وثيقتك ما زالت جاهزة، احجز موعدًا آخر متى شئت.'
                : 'تم إلغاء الموعد وحذف الملف. يمكنك حجز موعد جديد متى شئت.';
            // الإنذار (إن سُجّل) يصل إشعارًا في الجرس؛ هنا رسالة الإلغاء فقط
            onDone(message, Boolean(warning));
        } catch (err) {
            setError(getErrorMessage(err));
            setBusy(false);
        }
    }

    return (
        <Modal title={pickup ? 'إلغاء موعد الاستلام' : 'إلغاء الموعد'} onClose={busy ? () => { } : onClose}>
            <div className="space-y-4">
                {error && <div className="alert-error">{error}</div>}

                <p className="text-sm text-slate-600">
                    هل تريد إلغاء موعد {pickup ? 'استلام' : ''} <strong>{dossier.document_type.label}</strong> يوم{' '}
                    <strong>{formatDate(appointment.date)}</strong> الساعة{' '}
                    <span dir="ltr">{appointment.start_time}</span>؟{' '}
                    {pickup
                        ? 'تبقى وثيقتك جاهزة لدى البلدية، وتستطيع حجز موعد استلام آخر.'
                        : 'سيُحذف ملف الطلب نهائيًا من قائمتك ولا يمكن التراجع، لكن تستطيع حجز موعد جديد بعده.'}
                </p>

                {late && (
                    <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
                        <strong>تنبيه: </strong>
                        موعدك بعد أقل من 24 ساعة، فإلغاؤه الآن يُسجَّل عليك <strong>إنذارًا</strong>
                        {warnings ? ` (سيصبح لديك ${warnings.count + 1} من ${warnings.max})` : ''}.
                        {warnings ? ` ${warnings.max} إنذارات (مع حالات الغياب) خلال ${warnings.window_months} أشهر تمنع الحجز ${warnings.block_days} يومًا.` : ''}
                        {' '}يمكنك بدلًا من ذلك تأجيل الموعد بلا إنذار.
                    </div>
                )}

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

/** إنذارات المواطن خلال المدة (غياب غير معذور + إلغاء متأخر) وتعليق الحجز إن وُجد */
function WarningsBanner({ user }) {
    const w = user.warnings;
    const blocked = user.booking_blocked_until;
    // الإنذارات تصل إشعارات في الجرس؛ الشريط يظهر فقط حين يُعلَّق الحجز فعلًا
    if (!w || !blocked) return null;

    return (
        <div role="status" className="flex items-start gap-3 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 dark:bg-red-500/10 dark:text-red-200">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div>
                <div className="font-bold">
                    لديك {w.count} {w.count === 1 ? 'إنذار' : 'إنذارات'} من {w.max} خلال آخر {w.window_months} أشهر
                </div>
                <div className="mt-0.5">
                    الحجز معلّق حتى {formatDate(blocked)}. يمكنك دائمًا حجز موعد لاستلام وثيقة جاهزة.
                </div>
            </div>
        </div>
    );
}

/* ---------- نافذة التأجيل ---------- */

function RescheduleDialog({ dossier, appointment, onClose, onDone }) {
    const pickup = isPickup(appointment);
    // حصة التلاميذ تخص موعد الإيداع فقط
    const student = !pickup && dossier.is_student_priority;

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
                params: { student: student ? 1 : 0 },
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
    }, [appointment.date, appointment.start_time, student]);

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
        <Modal title={pickup ? 'تأجيل موعد الاستلام' : 'تأجيل الموعد'} onClose={busy ? () => { } : onClose}>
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

/* ---------- نافذة حجز موعد الاستلام ---------- */

function PickupDialog({ dossier, onClose, onDone }) {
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
            const { data } = await api.get('/citizen/slots', { params: { student: 0 } });
            setSlots(data.data);
        } catch (err) {
            setLoadError(getErrorMessage(err));
        } finally {
            setLoading(false);
        }
    }, []);

    useDeferredEffect(loadSlots, [loadSlots]);

    async function confirm() {
        if (!slotId) {
            setError('اختر فترة الاستلام أولًا.');
            return;
        }

        setBusy(true);
        setError('');

        try {
            await api.post(`/citizen/dossiers/${dossier.id}/pickup`, { time_slot_id: slotId });
            onDone('تم حجز موعد الاستلام. قدّم رمز QR الجديد للعون مع بطاقة تعريفك.');
        } catch (err) {
            setError(getErrorMessage(err));
            setSlotId(null);
            setBusy(false);
            loadSlots();
        }
    }

    return (
        <Modal title="حجز موعد استلام الوثيقة" onClose={busy ? () => { } : onClose}>
            <div className="space-y-4">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                    وثيقة <strong>{dossier.document_type.label}</strong> (وصل{' '}
                    <span dir="ltr">{dossier.receipt_number}</span>) جاهزة. اختر موعدًا لاستلامها من مصلحة
                    الوثائق البيومترية بالبلدية.
                </p>

                {error && <div className="alert-error">{error}</div>}
                {loadError && <div className="alert-error">{loadError}</div>}
                {loading && <p className="text-sm text-slate-500">جارٍ تحميل الفترات المتاحة...</p>}

                {!loading && !loadError && <SlotPicker slots={slots} value={slotId} onChange={setSlotId} />}

                <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                    <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>
                        تراجع
                    </button>
                    <button type="button" className="btn-primary" onClick={confirm} disabled={busy || !slotId}>
                        {busy ? 'جارٍ الحجز...' : 'تأكيد موعد الاستلام'}
                    </button>
                </div>
            </div>
        </Modal>
    );
}

/* ---------- بطاقة الموعد داخل الملف (إيداع أو استلام) ---------- */

function AppointmentBlock({ appointment, title, live, hint, onQrLarge }) {
    return (
        <div className="flex items-stretch gap-3 rounded-xl bg-slate-50 p-3 dark:bg-white/5">
            <div className="min-w-0 flex-1 self-center text-sm">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">{title}</div>
                <div className="font-bold text-slate-900 dark:text-white">{formatDate(appointment.date)}</div>
                <div className="text-slate-600 dark:text-slate-300">
                    من {appointment.start_time} إلى {appointment.end_time}
                </div>
                {hint && <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">{hint}</p>}
            </div>

            {live && (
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
    );
}

/* ---------- بطاقة الملف ---------- */

function DossierCard({ dossier, onCancel, onReschedule, onReceipt, receiptBusy, onBookPickup, onDelete, onQrLarge }) {
    const deposit = dossier.appointment;
    const pickup = dossier.pickup_appointment;
    const editable = isEditable(dossier);
    const nextPickup = upcomingPickup(dossier);
    const active = activeAppointment(dossier);
    const modifiable = Boolean(active) && canModify(active);
    const status = dossier.status.value;
    const pickupMissed = status === 'ready' && ['missed', 'cancelled'].includes(pickup?.status.value);

    const menu = [
        active && {
            label: nextPickup ? 'تأجيل موعد الاستلام' : 'تأجيل الموعد',
            icon: CalendarClock,
            onClick: () => onReschedule(active),
            disabled: !modifiable,
            hint: modifiable ? undefined : 'بدأ الموعد أو فات وقته',
        },
        active && {
            label: nextPickup ? 'إلغاء موعد الاستلام' : 'إلغاء الموعد',
            icon: XCircle,
            onClick: () => onCancel(active),
            danger: true,
            disabled: !modifiable,
            hint: !modifiable
                ? 'بدأ الموعد أو فات وقته'
                : isLateCancel(active)
                    ? 'إلغاء متأخر: يُسجَّل إنذار'
                    : undefined,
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

            {deposit && (
                <AppointmentBlock
                    appointment={deposit}
                    title="موعد إيداع الملف"
                    live={editable}
                    hint={editable ? 'قدّم رمز QR للعون عند الشباك مع الوثائق المطلوبة.' : null}
                    onQrLarge={() => onQrLarge(deposit)}
                />
            )}

            {editable && (
                <div className="rounded-xl border border-slate-200 p-3 dark:border-white/10">
                    <div className="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">أحضر معك يوم الموعد</div>
                    <RequiredDocuments items={dossier.required_documents} compact />
                </div>
            )}

            {dossier.expected_ready_on && (
                <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-200">
                    تصبح وثيقتك جاهزة للاستلام يوم <strong>{formatDate(dossier.expected_ready_on)}</strong>،
                    ويصلك إشعار لتحجز موعد استلامها.
                </div>
            )}

            {nextPickup && (
                <AppointmentBlock
                    appointment={nextPickup}
                    title="موعد استلام الوثيقة"
                    live
                    hint="قدّم رمز QR هذا مع بطاقة تعريفك لاستلام وثيقتك."
                    onQrLarge={() => onQrLarge(nextPickup)}
                />
            )}

            {dossier.can_book_pickup && (
                <div className="space-y-3 rounded-xl border border-emerald-300 bg-emerald-50 p-3 dark:border-emerald-500/40 dark:bg-emerald-500/10">
                    <div className="text-sm">
                        <div className="font-semibold text-emerald-900 dark:text-emerald-200">وثيقتك جاهزة ✓</div>
                        <p className="mt-0.5 text-xs text-emerald-800 dark:text-emerald-300">
                            {pickupMissed
                                ? 'لم يتم استلامها في الموعد السابق. احجز موعدًا آخر لاستلامها من البلدية.'
                                : 'احجز موعدًا لاستلامها من مصلحة الوثائق البيومترية بالبلدية.'}
                        </p>
                    </div>
                    <button type="button" className="btn-primary w-full gap-2" onClick={onBookPickup}>
                        <CalendarCheck className="h-4 w-4" aria-hidden="true" />
                        حجز موعد الاستلام
                    </button>
                </div>
            )}

            {status === 'delivered' && (
                <p className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300">
                    <PackageCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                    استلمت وثيقتك{pickup?.date ? ` يوم ${formatDate(pickup.date)}` : ''}.
                </p>
            )}

            {dossier.rejection_reason && <div className="alert-error">سبب الرفض: {dossier.rejection_reason}</div>}

            {active && (
                <div className="flex items-center gap-2 border-t border-slate-100 pt-3 dark:border-white/10">
                    <button type="button" className="btn-secondary flex-1 gap-2" onClick={() => onReceipt(active)} disabled={receiptBusy}>
                        <Download className="h-4 w-4" aria-hidden="true" />
                        {receiptBusy ? 'جارٍ التحميل...' : nextPickup ? 'وصل الاستلام PDF' : 'تحميل الوصل PDF'}
                    </button>
                    <ActionMenu items={menu} />
                </div>
            )}

            {!active && isDeletable(dossier) && (
                <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-white/10">
                    <p className="text-xs text-slate-500 dark:text-slate-400">انتهى هذا الملف. يمكنك حذفه من قائمتك.</p>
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

/* ---------- رقم الهاتف: يدخل به المواطن إلى حسابه ---------- */

/** البريد الاختياري: تُرسل إليه نسخة من الإشعارات؛ حذفه يوقفها */
function EmailRow({ user, onUpdated }) {
    const [editing, setEditing] = useState(false);
    const [value, setValue] = useState(user.email || '');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    async function submit(next) {
        setBusy(true);
        setError('');
        try {
            const { data } = await api.patch('/citizen/profile', { email: next });
            onUpdated(data.data);
            setEditing(false);
        } catch (err) {
            setError(getFieldErrors(err).email || getErrorMessage(err));
        } finally {
            setBusy(false);
        }
    }

    function save(e) {
        e.preventDefault();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
            setError('أدخل بريدًا إلكترونيًا صحيحًا (مثال: name@gmail.com).');
            return;
        }
        submit(value);
    }

    if (!editing) {
        return (
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl border border-slate-200 px-4 py-3 dark:border-white/10">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <Mail className="h-4 w-4" aria-hidden="true" />
                    البريد الإلكتروني (اختياري)
                </div>
                <div className="flex min-w-0 items-center gap-3">
                    {user.email ? (
                        <span dir="ltr" className="truncate font-semibold text-slate-900 dark:text-white">{user.email}</span>
                    ) : (
                        <span className="text-sm text-slate-500 dark:text-slate-400">لتصلك الإشعارات على بريدك</span>
                    )}
                    <button
                        type="button"
                        className="shrink-0 text-sm font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                        onClick={() => {
                            setValue(user.email || '');
                            setError('');
                            setEditing(true);
                        }}
                    >
                        {user.email ? 'تغيير' : 'إضافة'}
                    </button>
                    {user.email && (
                        <button
                            type="button"
                            disabled={busy}
                            className="shrink-0 text-sm font-semibold text-red-700 hover:underline disabled:opacity-60 dark:text-red-400"
                            onClick={() => submit('')}
                        >
                            حذف
                        </button>
                    )}
                </div>
                {error && <p className="field-error w-full">{error}</p>}
            </div>
        );
    }

    return (
        <form onSubmit={save} className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-white/10">
            <label htmlFor="profile-email" className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                {user.email ? 'البريد الجديد' : 'أضف بريدك لتصلك نسخة من الإشعارات عليه'}
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
                <input
                    id="profile-email"
                    type="email"
                    dir="ltr"
                    inputMode="email"
                    autoComplete="email"
                    className="input"
                    placeholder="name@gmail.com"
                    value={value}
                    onChange={(e) => setValue(e.target.value.trim())}
                />
                <div className="flex gap-2">
                    <button type="submit" className="btn-primary" disabled={busy}>
                        {busy ? 'جارٍ الحفظ...' : 'حفظ'}
                    </button>
                    <button type="button" className="btn-secondary" disabled={busy} onClick={() => setEditing(false)}>
                        إلغاء
                    </button>
                </div>
            </div>
            {error && <p className="field-error">{error}</p>}
        </form>
    );
}

function PhoneRow({ user, onUpdated }) {
    const [editing, setEditing] = useState(false);
    const [value, setValue] = useState(user.phone || '');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    async function save(e) {
        e.preventDefault();
        if (!/^0[5-7][0-9]{8}$/.test(value)) {
            setError('أدخل رقم هاتف جوال صحيحًا من 10 أرقام (مثال: 0550123456).');
            return;
        }

        setBusy(true);
        setError('');
        try {
            const { data } = await api.patch('/citizen/profile', { phone: value });
            onUpdated(data.data);
            setEditing(false);
        } catch (err) {
            setError(getFieldErrors(err).phone || getErrorMessage(err));
        } finally {
            setBusy(false);
        }
    }

    if (!editing && user.phone) {
        return (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3 dark:border-white/10">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <Phone className="h-4 w-4" aria-hidden="true" />
                    رقم الهاتف (للدخول)
                </div>
                <div className="flex items-center gap-3">
                    <span dir="ltr" className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                        {user.phone}
                    </span>
                    <button
                        type="button"
                        className="text-sm font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                        onClick={() => {
                            setValue(user.phone);
                            setError('');
                            setEditing(true);
                        }}
                    >
                        تغيير
                    </button>
                </div>
            </div>
        );
    }

    return (
        <form onSubmit={save} className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3 dark:bg-amber-500/10">
            <label htmlFor="profile-phone" className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                {user.phone ? 'رقم الهاتف الجديد' : 'أضف رقم هاتفك لتدخل به إلى حسابك.'}
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
                <input
                    id="profile-phone"
                    type="tel"
                    dir="ltr"
                    inputMode="numeric"
                    autoComplete="tel"
                    className="input"
                    placeholder="0550123456"
                    maxLength={10}
                    value={value}
                    onChange={(e) => setValue(onlyDigits(e.target.value).slice(0, 10))}
                />
                <button type="submit" className="btn-primary shrink-0" disabled={busy}>
                    {busy ? 'جارٍ الحفظ...' : 'حفظ الرقم'}
                </button>
                {user.phone && (
                    <button type="button" className="btn-secondary shrink-0" disabled={busy} onClick={() => setEditing(false)}>
                        إلغاء
                    </button>
                )}
            </div>
            {error && <p className="field-error">{error}</p>}
        </form>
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

            <PhoneRow user={user} onUpdated={onUpdated} />
            <EmailRow user={user} onUpdated={onUpdated} />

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
    const { user, updateUser, refreshUser } = useAuth();
    const gridRef = useRef(null);
    const [dossiers, setDossiers] = useState([]);
    const [loading, setLoading] = useState(true);
    useStagger(gridRef, ':scope > *', [loading], { y: 24, stagger: 0.09 });
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [qrLarge, setQrLarge] = useState(null); // { dossier, appointment }
    const [action, setAction] = useState(null); // { type: 'cancel' | 'reschedule' | 'pickup' | 'delete', dossier, appointment? }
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
    useOnSync(load); // تغيير من جهاز آخر (حجز، إلغاء، العون...): تحديث صامت

    function handleDone(message, warned = false) {
        setAction(null);
        setNotice(message);
        load();
        if (warned) refreshUser().catch(() => {}); // عدد الإنذارات وتاريخ تعليق الحجز
    }

    async function handleReceipt(dossier, appointment) {
        setReceiptBusyId(dossier.id);
        setReceiptError('');

        try {
            await downloadFile(
                `/citizen/appointments/${appointment.id}/receipt`,
                `${isPickup(appointment) ? 'pickup' : 'receipt'}-${dossier.receipt_number}.pdf`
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
                    حجز موعد
                </Link>
            </div>

            {notice && (
                <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                    {notice}
                </div>
            )}

            <WarningsBanner user={user} />

            {error && <div className="alert-error">{error}</div>}
            {receiptError && <div className="alert-error">{receiptError}</div>}

            <ProfileCard user={user} onUpdated={updateUser} />
            <PushCard />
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
                        onQrLarge={(appointment) => setQrLarge({ dossier, appointment })}
                        onCancel={(appointment) => setAction({ type: 'cancel', dossier, appointment })}
                        onReschedule={(appointment) => setAction({ type: 'reschedule', dossier, appointment })}
                        onBookPickup={() => setAction({ type: 'pickup', dossier })}
                        onReceipt={(appointment) => handleReceipt(dossier, appointment)}
                        receiptBusy={receiptBusyId === dossier.id}
                        onDelete={() => setAction({ type: 'delete', dossier })}
                    />
                ))}
            </div>

            {qrLarge && (
                <Modal
                    title={isPickup(qrLarge.appointment) ? 'رمز QR لموعد الاستلام' : 'رمز QR للموعد'}
                    onClose={() => setQrLarge(null)}
                >
                    <div className="flex flex-col items-center gap-3 text-center">
                        <div className="qr-white-plate rounded-2xl border border-slate-200 bg-white p-4">
                            <QRCodeSVG value={qrLarge.appointment.qr_token} size={240} />
                        </div>
                        <div className="text-sm text-slate-600 dark:text-slate-300">
                            <div className="font-bold text-slate-900 dark:text-white">
                                {qrLarge.dossier.document_type.label} · {qrLarge.appointment.kind?.label}
                            </div>
                            {formatDate(qrLarge.appointment.date)} · {qrLarge.appointment.start_time}
                        </div>
                        <div dir="ltr" className="font-mono text-xs text-slate-500">{qrLarge.dossier.receipt_number}</div>
                        <button type="button" className="btn-secondary w-full" onClick={() => setQrLarge(null)}>
                            إغلاق
                        </button>
                    </div>
                </Modal>
            )}

            {action?.type === 'cancel' && (
                <CancelDialog dossier={action.dossier} appointment={action.appointment} warnings={user.warnings} onClose={closeAction} onDone={handleDone} />
            )}
            {action?.type === 'reschedule' && (
                <RescheduleDialog dossier={action.dossier} appointment={action.appointment} onClose={closeAction} onDone={handleDone} />
            )}
            {action?.type === 'pickup' && (
                <PickupDialog dossier={action.dossier} onClose={closeAction} onDone={handleDone} />
            )}
            {action?.type === 'delete' && (
                <DeleteDialog dossier={action.dossier} onClose={closeAction} onDone={handleDone} />
            )}
        </div>
    );
}