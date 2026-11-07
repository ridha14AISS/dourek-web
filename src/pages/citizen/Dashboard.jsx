import { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { useAuth } from '../../context/useAuth';
import api, { getErrorMessage } from '../../services/api';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import ConfirmDialog from '../../components/ConfirmDialog';
import SlotPicker from '../../components/SlotPicker';
import { formatDate } from '../../utils/format';
import { useStagger } from '../../utils/motion';
import { downloadFile } from '../../utils/download';
import ReviewNotice from '../../components/ReviewNotice';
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

function DossierCard({ dossier, qrOpen, onToggleQr, onCancel, onReschedule, onReceipt, receiptBusy, onCorrect, onDelete }) {
    const appointment = dossier.appointment;
    const editable = isEditable(dossier);
    const modifiable = editable && canModify(appointment);

    return (
        <div className="card space-y-3">
            <div className="flex items-start justify-between gap-2">
                <div>
                    <h2 className="font-semibold">{dossier.document_type.label}</h2>
                    <p className="text-sm text-slate-500">
                        {dossier.reason.label}
                        {dossier.is_student_priority && (
                            <span className="mr-2 inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                                أولوية تلميذ (BEM)
                            </span>
                        )}
                    </p>
                </div>
                <StatusBadge status={dossier.status} />
            </div>

            <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">رقم الوصل</span>
                <span dir="ltr" className="font-medium">
                    {dossier.receipt_number}
                </span>
            </div>

            {appointment && (
                <div className="rounded-lg bg-slate-50 p-3 text-sm">
                    <div className="font-medium">{formatDate(appointment.date)}</div>
                    <div className="text-slate-500">
                        من {appointment.start_time} إلى {appointment.end_time}
                    </div>
                </div>
            )}

            {editable && <ReviewNotice dossier={dossier} onCorrect={onCorrect} />}

            {dossier.rejection_reason && (
                <div className="alert-error">سبب الرفض: {dossier.rejection_reason}</div>
            )}

            {editable && (
                <div className="space-y-3 border-t border-slate-100 pt-3">
                    <div className="flex flex-wrap gap-2">
                        <button type="button" className="btn-secondary" onClick={onToggleQr}>
                            {qrOpen ? 'إخفاء رمز QR' : 'عرض رمز QR'}
                        </button>
                        <button type="button" className="btn-secondary" onClick={onReceipt} disabled={receiptBusy}>
                            {receiptBusy ? 'جارٍ التحميل...' : 'تحميل الوصل PDF'}
                        </button>

                        {modifiable && (
                            <>
                                <button type="button" className="btn-secondary" onClick={onReschedule}>
                                    تأجيل
                                </button>
                                <button
                                    type="button"
                                    className="inline-flex items-center justify-center rounded-lg border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50"
                                    onClick={onCancel}
                                >
                                    إلغاء
                                </button>
                            </>
                        )}
                    </div>

                    {!modifiable && (
                        <p className="text-xs text-slate-500">
                            لا يمكن الإلغاء أو التأجيل قبل أقل من 24 ساعة من الموعد.
                        </p>
                    )}

                    {qrOpen && (
                        <div className="space-y-2 text-center">
                            <div className="qr-white-plate inline-block rounded-2xl border border-slate-200 bg-white p-4 shadow-md">
                                <QRCodeSVG value={appointment.qr_token} size={160} />
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400">قدّم هذا الرمز للعون عند الشباك.</p>
                        </div>
                    )}
                </div>
            )}
            {isDeletable(dossier) && (
                <div className="flex justify-end border-t border-slate-100 pt-3">
                    <button
                        type="button"
                        onClick={onDelete}
                        className="inline-flex items-center justify-center rounded-lg border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50"
                    >
                        حذف الملف
                    </button>
                </div>
            )}
        </div>
    );
}

/* ---------- الصفحة ---------- */

export default function Dashboard() {
    const { user } = useAuth();
    const gridRef = useRef(null);
    const [dossiers, setDossiers] = useState([]);
    const [loading, setLoading] = useState(true);
    useStagger(gridRef, ':scope > *', [loading], { y: 24, stagger: 0.09 });
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [qrOpenId, setQrOpenId] = useState(null);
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
            {loading && <p className="text-slate-500">جارٍ التحميل...</p>}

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
                        qrOpen={qrOpenId === dossier.id}
                        onToggleQr={() => setQrOpenId((current) => (current === dossier.id ? null : dossier.id))}
                        onCancel={() => setAction({ type: 'cancel', dossier })}
                        onReschedule={() => setAction({ type: 'reschedule', dossier })}
                        onCorrect={() => setAction({ type: 'correct', dossier })}
                        onReceipt={() => handleReceipt(dossier)}
                        receiptBusy={receiptBusyId === dossier.id}
                        onDelete={() => setAction({ type: 'delete', dossier })}
                    />
                ))}
            </div>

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