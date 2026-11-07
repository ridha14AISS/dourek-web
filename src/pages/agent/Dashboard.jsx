import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/useAuth';
import api, { getErrorMessage } from '../../services/api';
import Modal from '../../components/Modal';
import QrScanner from '../../components/QrScanner';
import StatusBadge from '../../components/StatusBadge';
import { formatDate, toLatinDigits } from '../../utils/format';
import { useStagger } from '../../utils/motion';
import DossierDialog from './DossierDialog';
import ReviewQueue from './ReviewQueue';
import ReviewBadge from '../../components/ReviewBadge';
import CorrectionBadge from '../../components/CorrectionBadge';
import { useDeferredEffect } from '../../utils/hooks';

const POLL_MS = 30000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const FILTERS = [
    { value: 'all', label: 'الكل' },
    { value: 'booked', label: 'بانتظار الحضور' },
    { value: 'attended', label: 'حضروا' },
    { value: 'missed', label: 'فاتوا' },
    { value: 'cancelled', label: 'ملغاة' },
];

function todayIso() {
    const d = new Date();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${month}-${day}`;
}

function AppointmentRow({ appointment, onOpen }) {
    const { dossier } = appointment;
    const citizen = dossier.citizen;
    const dim = ['cancelled', 'missed'].includes(appointment.status.value);

    return (
        <li>
            <button
                type="button"
                onClick={onOpen}
                className={`flex w-full flex-wrap items-center gap-3 px-4 py-3 text-right transition hover:bg-slate-50 ${dim ? 'opacity-60' : ''
                    }`}
            >
                <span
                    dir="ltr"
                    className="w-28 shrink-0 rounded-lg bg-slate-100 px-2 py-1 text-center text-sm font-semibold"
                >
                    {appointment.start_time} - {appointment.end_time}
                </span>

                <span className="min-w-[9rem] flex-1">
                    <span className="block font-semibold">
                        {citizen.first_name} {citizen.last_name}
                    </span>
                    <span className="block text-xs text-slate-500">
                        <span dir="ltr">{citizen.nin}</span> · {dossier.document_type.label} ·{' '}
                        {dossier.reason.label}
                    </span>
                </span>

                <span className="flex flex-wrap items-center gap-2">
                    {dossier.is_student_priority && (
                        <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                            أولوية تلميذ (BEM)
                        </span>
                    )}
                    {dossier.status.value === 'waiting' && <CorrectionBadge correction={dossier.correction} />}
                    {dossier.status.value === 'waiting' && <ReviewBadge review={dossier.review} />}
                    <StatusBadge status={dossier.status} />
                </span>
            </button>
        </li>
    );
}

export default function AgentDashboard() {
    const { user } = useAuth();
    const today = todayIso();

    const [date, setDate] = useState(todayIso);
    const [appointments, setAppointments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [updatedAt, setUpdatedAt] = useState(null);

    const [filter, setFilter] = useState('all');
    const listRef = useRef(null);
    useStagger(listRef, ':scope > li', [loading, filter, date], { y: 10, stagger: 0.035 });
    const [search, setSearch] = useState('');

    const [scanOpen, setScanOpen] = useState(false);
    const [manualToken, setManualToken] = useState('');
    const [checkInBusy, setCheckInBusy] = useState(false);
    const [checkInError, setCheckInError] = useState('');

    const [searchParams, setSearchParams] = useSearchParams();
    const [openDossierId, setOpenDossierId] = useState(null);
    const [justChecked, setJustChecked] = useState(false);
    const [queueKey, setQueueKey] = useState(0);

    const load = useCallback(
        async (silent = false) => {
            if (!silent) {
                setLoading(true);
            }

            try {
                const { data } = await api.get('/agent/appointments', { params: { date } });
                setAppointments(data.data);
                setError('');
                setUpdatedAt(new Date());
            } catch (err) {
                setError(getErrorMessage(err));
            } finally {
                if (!silent) {
                    setLoading(false);
                }
            }
        },
        [date]
    );

    useDeferredEffect(load, [load]);

    // تحديث تلقائي والتبويب ظاهر
    useEffect(() => {
        const timer = setInterval(() => {
            if (document.visibilityState === 'visible') {
                load(true);
            }
        }, POLL_MS);

        function handleVisibility() {
            if (document.visibilityState === 'visible') {
                load(true);
            }
        }
        document.addEventListener('visibilitychange', handleVisibility);

        return () => {
            clearInterval(timer);
            document.removeEventListener('visibilitychange', handleVisibility);
        };
    }, [load]);

    const counts = useMemo(() => {
        const result = { all: appointments.length, booked: 0, attended: 0, missed: 0, cancelled: 0 };
        appointments.forEach((a) => {
            if (result[a.status.value] !== undefined) {
                result[a.status.value] += 1;
            }
        });
        return result;
    }, [appointments]);

    const visible = useMemo(() => {
        const q = toLatinDigits(search.trim().toLowerCase());

        return appointments.filter((a) => {
            if (filter !== 'all' && a.status.value !== filter) {
                return false;
            }
            if (!q) {
                return true;
            }

            const c = a.dossier?.citizen;
            if (!c) {
                return false;
            }

            const haystack =
                `${c.first_name} ${c.last_name} ${c.nin} ${a.dossier.receipt_number}`.toLowerCase();
            return haystack.includes(q);
        });
    }, [appointments, filter, search]);

    function handleDateChange(value) {
        if (!value) {
            return;
        }
        setAppointments([]);
        setError('');
        setFilter('all');
        setDate(value);
    }

    const runCheckIn = useCallback(
        async (token) => {
            setCheckInBusy(true);
            setCheckInError('');

            try {
                const { data } = await api.post('/agent/check-in', { qr_token: token });
                setManualToken('');
                setJustChecked(true);
                setOpenDossierId(data.data.dossier.id);
                load(true);
            } catch (err) {
                setCheckInError(getErrorMessage(err));
            } finally {
                setCheckInBusy(false);
            }
        },
        [load]
    );

    function handleManual(e) {
        e.preventDefault();
        const token = toLatinDigits(manualToken).trim().toLowerCase();

        if (!UUID_RE.test(token)) {
            setCheckInError('الرمز غير صحيح. يجب أن يكون بصيغة xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx.');
            return;
        }

        runCheckIn(token);
    }

    const closeDossier = useCallback(() => {
        setOpenDossierId(null);
        setJustChecked(false);
    }, []);

    // فتح ملف مباشرة من إشعار (/agent?dossier=ID) ثم تنظيف الرابط
    const dossierParam = searchParams.get('dossier');
    useDeferredEffect(() => {
        if (!dossierParam) return;
        setOpenDossierId(Number(dossierParam) || null);
        setJustChecked(false);
        setSearchParams({}, { replace: true });
    }, [dossierParam]);

    const chipClass = (active) =>
        `inline-flex items-center gap-1.5 min-h-10 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${active
            ? 'border-emerald-700 bg-emerald-700 text-white'
            : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
        }`;

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold">فضاء العون</h1>
                <p className="text-sm text-slate-500">
                    مرحبًا {user.first_name} {user.last_name}
                </p>
            </div>

            <section className="card space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h2 className="font-semibold">تسجيل حضور مواطن</h2>
                        <p className="text-xs text-slate-500">
                            امسح رمز QR من وصل المواطن، ورقيًا كان أو على هاتفه.
                        </p>
                    </div>
                    <button
                        type="button"
                        className="btn-primary"
                        disabled={checkInBusy}
                        onClick={() => {
                            setCheckInError('');
                            setScanOpen(true);
                        }}
                    >
                        مسح بالكاميرا
                    </button>
                </div>

                <form onSubmit={handleManual} className="flex flex-col gap-2 sm:flex-row">
                    <input
                        dir="ltr"
                        className="input"
                        placeholder="أو الصق الرمز هنا، أو امسحه بقارئ الباركود"
                        value={manualToken}
                        onChange={(e) => setManualToken(e.target.value)}
                        aria-label="رمز QR"
                    />
                    <button type="submit" className="btn-secondary shrink-0" disabled={checkInBusy}>
                        {checkInBusy ? 'جارٍ التسجيل...' : 'تسجيل الحضور'}
                    </button>
                </form>

                {checkInError && <div className="alert-error">{checkInError}</div>}
            </section>

            <ReviewQueue
                refreshKey={queueKey}
                onOpen={(id) => {
                    setJustChecked(false);
                    setOpenDossierId(id);
                }}
            />

            <section className="space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                        <h2 className="font-semibold">
                            {date === today ? 'مواعيد اليوم' : 'المواعيد'}: {formatDate(date)}
                        </h2>
                        {updatedAt && (
                            <p className="text-xs text-slate-400">
                                آخر تحديث:{' '}
                                {updatedAt.toLocaleTimeString('ar-DZ', { hour: '2-digit', minute: '2-digit' })}
                            </p>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <input
                            type="date"
                            dir="ltr"
                            className="input w-auto"
                            value={date}
                            onChange={(e) => handleDateChange(e.target.value)}
                            aria-label="اختر اليوم"
                        />
                        {date !== today && (
                            <button type="button" className="btn-secondary" onClick={() => handleDateChange(today)}>
                                اليوم
                            </button>
                        )}
                        <button type="button" className="btn-secondary" onClick={() => load()}>
                            تحديث
                        </button>
                    </div>
                </div>

                <div className="flex flex-wrap gap-2">
                    {FILTERS.map((item) => (
                        <button
                            key={item.value}
                            type="button"
                            className={chipClass(filter === item.value)}
                            onClick={() => setFilter(item.value)}
                        >
                            {item.label}
                            <span
                                className={`rounded-full px-1.5 text-[11px] ${filter === item.value ? 'bg-white/20' : 'bg-slate-100'
                                    }`}
                            >
                                {counts[item.value]}
                            </span>
                        </button>
                    ))}
                </div>

                <input
                    className="input"
                    placeholder="ابحث بالاسم أو رقم التعريف أو رقم الوصل"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    aria-label="بحث"
                />

                {error && <div className="alert-error">{error}</div>}
                {loading && <p className="text-sm text-slate-500">جارٍ تحميل المواعيد...</p>}

                {!loading && !error && appointments.length === 0 && (
                    <div className="card text-center text-slate-500">لا توجد مواعيد في هذا اليوم.</div>
                )}

                {!loading && appointments.length > 0 && visible.length === 0 && (
                    <div className="card text-center text-slate-500">لا نتائج مطابقة.</div>
                )}

                {visible.length > 0 && (
                    <ul ref={listRef} className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                        {visible.map((appointment) => (
                            <AppointmentRow
                                key={appointment.id}
                                appointment={appointment}
                                onOpen={() => {
                                    setJustChecked(false);
                                    setOpenDossierId(appointment.dossier.id);
                                }}
                            />
                        ))}
                    </ul>
                )}
            </section>

            {scanOpen && (
                <Modal title="مسح رمز QR" onClose={() => setScanOpen(false)}>
                    <QrScanner
                        onScan={(token) => {
                            setScanOpen(false);
                            runCheckIn(token);
                        }}
                    />
                    <div className="mt-4 flex justify-end">
                        <button type="button" className="btn-secondary" onClick={() => setScanOpen(false)}>
                            إغلاق
                        </button>
                    </div>
                </Modal>
            )}

            {openDossierId && (
                <DossierDialog
                    key={openDossierId}
                    dossierId={openDossierId}
                    today={today}
                    justCheckedIn={justChecked}
                    onClose={closeDossier}
                    onChanged={() => {
                        load(true);
                        setQueueKey((key) => key + 1);
                    }}
                />
            )}
        </div>
    );
}