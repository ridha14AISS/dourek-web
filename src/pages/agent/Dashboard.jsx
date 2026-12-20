import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/useAuth';
import api, { getErrorMessage } from '../../services/api';
import Modal from '../../components/Modal';
import QrScanner from '../../components/QrScanner';
import StatusBadge from '../../components/StatusBadge';
import { formatDate, toLatinDigits } from '../../utils/format';
import { useStagger } from '../../utils/motion';
import DossierDialog from './DossierDialog';
import MyActivity from './MyActivity';
import DatePicker from '../../components/DatePicker';
import { SkeletonRows } from '../../components/Skeleton';
import { gsap } from 'gsap';
import { reducedMotion } from '../../utils/motion';
import { useDeferredEffect } from '../../utils/hooks';
import { useOnSync } from '../../utils/sync';

const POLL_MS = 30000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const KINDS = [
    { value: 'all', label: 'كل المواعيد' },
    { value: 'deposit', label: 'إيداع الملفات' },
    { value: 'pickup', label: 'استلام الوثائق' },
];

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
    const pickup = appointment.kind?.value === 'pickup';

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
                        <span dir="ltr">{citizen.phone}</span> · {dossier.document_type.label} ·{' '}
                        {dossier.reason.label}
                    </span>
                </span>

                <span className="flex flex-wrap items-center gap-2">
                    <span
                        className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${pickup
                            ? 'border-teal-300 bg-teal-50 text-teal-800'
                            : 'border-slate-300 bg-slate-50 text-slate-700'
                            }`}
                    >
                        {appointment.kind?.label}
                    </span>
                    {!pickup && dossier.is_student_priority && (
                        <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                            أولوية تلميذ (BEM)
                        </span>
                    )}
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
    const [kind, setKind] = useState('all');
    const listRef = useRef(null);
    useStagger(listRef, ':scope > li', [loading, filter, kind, date], { y: 10, stagger: 0.035 });
    const [search, setSearch] = useState('');

    const [scanOpen, setScanOpen] = useState(false);
    const [manualToken, setManualToken] = useState('');
    const [checkInBusy, setCheckInBusy] = useState(false);
    const [checkInError, setCheckInError] = useState('');

    const [searchParams, setSearchParams] = useSearchParams();
    const [openDossierId, setOpenDossierId] = useState(null);
    const [justChecked, setJustChecked] = useState(null); // null | 'deposit' | 'pickup'
    const [tab, setTab] = useState(() => (searchParams.get('tab') === 'mine' ? 'mine' : 'today'));
    const tabsRef = useRef(null);
    const tabBarRef = useRef(null);

    /* المؤشر المنزلق: نفس أسلوب الشريط العلوي. يتبع الفأرة ويعود إلى التبويب النشط */
    const tabPlaced = useRef(false);
    const moveTab = useCallback((el, instant = false) => {
        const pill = tabBarRef.current;
        if (!pill) return;
        tabsRef.current?.querySelectorAll('[data-lit]').forEach((n) => n.removeAttribute('data-lit'));
        if (!el) return;
        el.setAttribute('data-lit', 'true');
        const vars = { x: el.offsetLeft, width: el.offsetWidth, opacity: 1 };
        if (instant || reducedMotion() || !tabPlaced.current) {
            gsap.set(pill, vars);
            tabPlaced.current = true;
        } else {
            gsap.to(pill, { ...vars, duration: 0.45, ease: 'power3.out', overwrite: 'auto' });
        }
    }, []);
    const activeTabEl = useCallback(() => tabsRef.current?.querySelector('[aria-selected="true"]') ?? null, []);

    useLayoutEffect(() => {
        moveTab(activeTabEl());
    }, [tab, moveTab, activeTabEl]);

    useEffect(() => {
        const onResize = () => moveTab(activeTabEl(), true);
        window.addEventListener('resize', onResize);
        document.fonts?.ready.then(onResize);
        return () => window.removeEventListener('resize', onResize);
    }, [moveTab, activeTabEl]);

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
    useOnSync(() => load(true)); // حجز أو إلغاء أو حضور سُجّل على جهاز آخر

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

    const ofKind = useMemo(
        () => (kind === 'all' ? appointments : appointments.filter((a) => a.kind?.value === kind)),
        [appointments, kind]
    );

    const kindCounts = useMemo(() => {
        const result = { all: appointments.length, deposit: 0, pickup: 0 };
        appointments.forEach((a) => {
            if (result[a.kind?.value] !== undefined) result[a.kind.value] += 1;
        });
        return result;
    }, [appointments]);

    const counts = useMemo(() => {
        const result = { all: ofKind.length, booked: 0, attended: 0, missed: 0, cancelled: 0 };
        ofKind.forEach((a) => {
            if (result[a.status.value] !== undefined) {
                result[a.status.value] += 1;
            }
        });
        return result;
    }, [ofKind]);

    const visible = useMemo(() => {
        const q = toLatinDigits(search.trim().toLowerCase());

        return ofKind.filter((a) => {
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
                `${c.first_name} ${c.last_name} ${c.phone || ''} ${a.dossier.receipt_number}`.toLowerCase();
            return haystack.includes(q);
        });
    }, [ofKind, filter, search]);

    function handleDateChange(value) {
        if (!value) {
            return;
        }
        setAppointments([]);
        setError('');
        setFilter('all');
        setKind('all');
        setDate(value);
    }

    const runCheckIn = useCallback(
        async (token) => {
            setCheckInBusy(true);
            setCheckInError('');

            try {
                const { data } = await api.post('/agent/check-in', { qr_token: token });
                setManualToken('');
                setJustChecked(data.data.kind?.value || 'deposit');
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
        setJustChecked(null);
    }, []);

    // فتح ملف مباشرة من إشعار (/agent?dossier=ID) ثم تنظيف الرابط
    const dossierParam = searchParams.get('dossier');
    useDeferredEffect(() => {
        if (!dossierParam) return;
        setOpenDossierId(Number(dossierParam) || null);
        setJustChecked(null);
        setSearchParams({}, { replace: true });
    }, [dossierParam]);

    const chipClass = (active) =>
        `inline-flex items-center gap-1.5 min-h-10 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${active
            ? 'border-emerald-700 bg-emerald-700 text-white'
            : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
        }`;

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold">فضاء العون</h1>
                    <p className="text-sm text-slate-500">
                        مرحبًا {user.first_name} {user.last_name}
                    </p>
                    {user.role === 'admin' && (
                        <Link to="/admin" className="btn-secondary mt-2">
                            ← الرجوع إلى لوحة المدير
                        </Link>
                    )}
                </div>

                <div
                    ref={tabsRef}
                    role="tablist"
                    aria-label="أقسام فضاء العون"
                    className="nav-tray relative flex items-center gap-0.5 rounded-full p-0.5"
                    onMouseLeave={() => moveTab(activeTabEl())}
                >
                    <span ref={tabBarRef} aria-hidden="true" className="pointer-events-none absolute top-0.5 bottom-0.5 left-0 rounded-full bg-emerald-700 opacity-0 dark:bg-emerald-400" />
                    {[
                        { id: 'today', label: 'اليوم' },
                        { id: 'mine', label: 'نشاطي' },
                    ].map((t) => (
                        <button
                            key={t.id}
                            type="button"
                            role="tab"
                            aria-selected={tab === t.id}
                            onClick={() => setTab(t.id)}
                            onMouseEnter={(e) => moveTab(e.currentTarget)}
                            onFocus={(e) => moveTab(e.currentTarget)}
                            onBlur={() => moveTab(activeTabEl())}
                            className="nav-link relative z-10 inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold text-slate-800 transition-colors duration-150 hover:text-emerald-900 dark:text-slate-100 dark:hover:text-emerald-200"
                        >
                            {t.label}
                            {t.count > 0 && (
                                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-500 px-1.5 text-xs font-bold text-white">
                                    {t.count}
                                </span>
                            )}
                        </button>
                    ))}
                </div>
            </div>

            {tab === 'mine' && <MyActivity />}

            <div className={tab === 'today' ? 'space-y-6' : 'hidden'}>
            <section className="card space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h2 className="font-semibold">تسجيل حضور مواطن</h2>
                        <p className="text-xs text-slate-500">
                            امسح رمز QR من وصل المواطن، ورقيًا كان أو على هاتفه: موعد إيداع ملف أو موعد استلام وثيقة.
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

            <section className="space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                        <h2 className="font-semibold">
                            {date === today ? 'مواعيد اليوم' : 'المواعيد'}: {formatDate(date)}
                        </h2>
                        {updatedAt && (
                            <p className="text-xs text-slate-500">
                                آخر تحديث:{' '}
                                {updatedAt.toLocaleTimeString('ar-DZ', { hour: '2-digit', minute: '2-digit' })}
                            </p>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <DatePicker id="agent-day" value={date} onChange={handleDateChange} className="w-64 max-w-full" />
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

                <div className="flex flex-wrap gap-2" role="group" aria-label="نوع الموعد">
                    {KINDS.map((item) => (
                        <button
                            key={item.value}
                            type="button"
                            className={chipClass(kind === item.value)}
                            onClick={() => setKind(item.value)}
                        >
                            {item.label}
                            <span
                                className={`rounded-full px-1.5 text-xs ${kind === item.value ? 'bg-white/20' : 'bg-slate-100'
                                    }`}
                            >
                                {kindCounts[item.value]}
                            </span>
                        </button>
                    ))}
                </div>

                <div className="flex flex-wrap gap-2" role="group" aria-label="حالة الموعد">
                    {FILTERS.map((item) => (
                        <button
                            key={item.value}
                            type="button"
                            className={chipClass(filter === item.value)}
                            onClick={() => setFilter(item.value)}
                        >
                            {item.label}
                            <span
                                className={`rounded-full px-1.5 text-xs ${filter === item.value ? 'bg-white/20' : 'bg-slate-100'
                                    }`}
                            >
                                {counts[item.value]}
                            </span>
                        </button>
                    ))}
                </div>

                <input
                    className="input"
                    placeholder="ابحث بالاسم أو رقم الهاتف أو رقم الوصل"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    aria-label="بحث"
                />

                {error && <div className="alert-error">{error}</div>}
                {loading && <SkeletonRows rows={4} />}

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
                                    setJustChecked(null);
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

            </div>

            {openDossierId && (
                <DossierDialog
                    key={openDossierId}
                    dossierId={openDossierId}
                    today={today}
                    justCheckedIn={justChecked}
                    onClose={closeDossier}
                    onChanged={() => load(true)}
                />
            )}
        </div>
    );
}