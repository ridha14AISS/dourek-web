import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import CountUp from '../../components/CountUp';
import { reducedMotion } from '../../utils/motion';
import api, { getErrorMessage } from '../../services/api';
import { addDaysIso, formatDate, todayIso } from '../../utils/format';

const PRESETS = [
    { label: 'آخر 7 أيام', days: 7 },
    { label: 'آخر 30 يومًا', days: 30 },
    { label: 'آخر 90 يومًا', days: 90 },
];

const STATUS_COLORS = {
    waiting: 'bg-amber-500',
    received: 'bg-sky-500',
    processing: 'bg-indigo-500',
    ready: 'bg-emerald-600',
    rejected: 'bg-red-500',
    absent: 'bg-slate-500',
    cancelled: 'bg-slate-400',
    booked: 'bg-amber-500',
    attended: 'bg-emerald-600',
    missed: 'bg-slate-500',
};

const TYPE_COLORS = {
    identity_card: 'bg-emerald-600',
    passport: 'bg-sky-500',
    driving_license: 'bg-indigo-500',
};

const TONES = {
    slate: 'text-slate-900',
    emerald: 'text-emerald-700',
    red: 'text-red-600',
    amber: 'text-amber-600',
};

function StatCard({ label, value, suffix = '', hint, tone = 'slate' }) {
    return (
        <div className="card">
            <div className="text-sm text-slate-500">{label}</div>
            <div className={`mt-1 text-3xl font-bold ${TONES[tone]}`}>
                <CountUp value={value} suffix={suffix} />
            </div>
            {hint && <div className="mt-1 text-xs text-slate-400">{hint}</div>}
        </div>
    );
}

function BarList({ title, items, colors }) {
    const shown = items.filter((item) => item.count > 0);
    const total = items.reduce((sum, item) => sum + item.count, 0);
    const rootRef = useRef(null);

    useLayoutEffect(() => {
        const root = rootRef.current;
        if (!root || reducedMotion()) return undefined;
        const ctx = gsap.context(() => {
            gsap.from('[data-bar]', { width: 0, duration: 0.9, ease: 'power3.out', stagger: 0.08, delay: 0.15 });
        }, root);
        return () => ctx.revert();
    }, [total, shown.length]);

    return (
        <div ref={rootRef} className="card space-y-3">
            <h3 className="font-semibold">{title}</h3>

            {total === 0 && <p className="text-sm text-slate-500">لا توجد بيانات في هذه الفترة.</p>}

            {shown.map((item) => {
                const percent = Math.round((item.count / total) * 100);

                return (
                    <div key={item.value} className="space-y-1">
                        <div className="flex items-center justify-between text-sm">
                            <span>{item.label}</span>
                            <span className="text-slate-500">
                                {item.count} · {percent}%
                            </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100">
                            <div
                                data-bar
                                className={`h-2 rounded-full ${colors[item.value] || 'bg-slate-400'}`}
                                style={{ width: `${percent}%` }}
                            />
                        </div>
                    </div>
                );
            })}
        </div>
    );
}

export default function StatsTab() {
    const [to, setTo] = useState(todayIso);
    const [from, setFrom] = useState(() => addDaysIso(todayIso(), -29));
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const invalid = !from || !to || from > to;

    useEffect(() => {
        if (invalid) {
            return undefined;
        }

        let active = true;

        // تأجيل إلى microtask: لا setState متزامن داخل الـeffect
        Promise.resolve()
            .then(() => {
                if (!active) return null;
                setLoading(true);
                setError('');
                return api.get('/admin/stats', { params: { from, to } });
            })
            .then((res) => {
                if (active && res) setData(res.data);
            })
            .catch((err) => {
                if (active) setError(getErrorMessage(err));
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, [from, to, invalid]);

    function applyPreset(days) {
        const end = todayIso();
        setTo(end);
        setFrom(addDaysIso(end, -(days - 1)));
    }

    const appointments = data?.appointments;
    const rate = appointments?.absence_rate ?? 0;

    return (
        <div className="space-y-6">
            <div className="card space-y-3">
                <div className="grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap">
                    <div className="min-w-0">
                        <label htmlFor="stats-from" className="label">
                            من
                        </label>
                        <input
                            id="stats-from"
                            type="date"
                            dir="ltr"
                            className="input"
                            value={from}
                            max={to}
                            onChange={(e) => setFrom(e.target.value)}
                        />
                    </div>
                    <div className="min-w-0">
                        <label htmlFor="stats-to" className="label">
                            إلى
                        </label>
                        <input
                            id="stats-to"
                            type="date"
                            dir="ltr"
                            className="input"
                            value={to}
                            min={from}
                            onChange={(e) => setTo(e.target.value)}
                        />
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {PRESETS.map((preset) => (
                            <button
                                key={preset.days}
                                type="button"
                                className="btn-secondary"
                                onClick={() => applyPreset(preset.days)}
                            >
                                {preset.label}
                            </button>
                        ))}
                    </div>
                </div>

                {invalid && <div className="alert-error">تاريخ البداية يجب ألا يتجاوز تاريخ النهاية.</div>}
            </div>

            {error && <div className="alert-error">{error}</div>}
            {loading && !invalid && <p className="text-slate-500">جارٍ تحميل الإحصائيات...</p>}

            {data && !error && (
                <div className={loading ? 'space-y-6 opacity-60' : 'space-y-6'}>
                    <p className="text-sm text-slate-500">
                        الفترة: {formatDate(data.period.from)} ← {formatDate(data.period.to)}
                    </p>

                    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                        <StatCard
                            label="الملفات المسجَّلة"
                            value={data.dossiers.total}
                            hint="حسب تاريخ إنشاء الملف"
                        />
                        <StatCard label="حضروا" value={appointments.attended} tone="emerald" />
                        <StatCard label="غابوا" value={appointments.missed} tone="amber" />
                        <StatCard
                            label="نسبة الغياب"
                            value={rate}
                            suffix="%"
                            tone={rate >= 30 ? 'red' : rate >= 15 ? 'amber' : 'emerald'}
                            hint="الغائبون ÷ (الحاضرون + الغائبون)، للمواعيد التي انتهى وقتها فقط"
                        />
                    </div>

                    <div className="grid gap-4 lg:grid-cols-2">
                        <BarList
                            title="الملفات حسب الحالة"
                            items={data.dossiers.by_status}
                            colors={STATUS_COLORS}
                        />
                        <BarList
                            title="الملفات حسب نوع الوثيقة"
                            items={data.dossiers.by_document_type}
                            colors={TYPE_COLORS}
                        />
                        <BarList
                            title="المواعيد حسب الحالة"
                            items={appointments.by_status}
                            colors={STATUS_COLORS}
                        />
                    </div>
                </div>
            )}
        </div>
    );
}