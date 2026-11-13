import { useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import ComboBox from './ComboBox';
import DatePicker from './DatePicker';
import { SkeletonRows } from './Skeleton';
import { todayIso } from '../utils/format';

/** مشترك بين صفحة المدير «سجل النشاط» وتبويب العون «نشاطي» */

const PERIODS = [
    { id: 'today', label: 'اليوم' },
    { id: 'week', label: 'هذا الأسبوع' },
    { id: 'month', label: 'هذا الشهر' },
    { id: 'custom', label: 'فترة مخصصة' },
];

/** مرشّح الفترة: اليوم، هذا الأسبوع، هذا الشهر، فترة مخصصة */
export function PeriodFilter({ value, onChange, idPrefix = 'activity' }) {
    const set = (patch) => onChange({ ...value, ...patch });

    return (
        <div className="space-y-3">
            <div role="group" aria-label="الفترة" className="flex flex-wrap gap-2">
                {PERIODS.map((p) => {
                    const active = value.period === p.id;
                    return (
                        <button
                            key={p.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => set({ period: p.id })}
                            className={`inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-semibold transition-colors ${
                                active
                                    ? 'border-emerald-700 bg-emerald-700 text-white dark:border-emerald-400 dark:bg-emerald-400 dark:text-emerald-950'
                                    : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 dark:hover:border-white/30'
                            }`}
                        >
                            {p.label}
                        </button>
                    );
                })}
            </div>

            {value.period === 'custom' && (
                <div className="grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap">
                    <div className="min-w-0">
                        <label htmlFor={`${idPrefix}-from`} className="label">
                            من
                        </label>
                        <DatePicker short id={`${idPrefix}-from`} value={value.from} max={value.to || todayIso()} onChange={(from) => set({ from })} />
                    </div>
                    <div className="min-w-0">
                        <label htmlFor={`${idPrefix}-to`} className="label">
                            إلى
                        </label>
                        <DatePicker short id={`${idPrefix}-to`} value={value.to} min={value.from} max={todayIso()} onChange={(to) => set({ to })} />
                    </div>
                </div>
            )}
        </div>
    );
}

function timeOf(iso) {
    return new Date(iso).toLocaleTimeString('ar-DZ', { hour: '2-digit', minute: '2-digit', hour12: false });
}

function dayOf(iso) {
    return new Date(iso).toLocaleDateString('ar-DZ', { weekday: 'short', day: 'numeric', month: 'short' });
}

/** تفاصيل إضافية مقروءة من meta */
function detailChips(log) {
    const d = log.details || {};
    const chips = [];

    if (d.method === 'manual') chips.push('تسجيل يدوي دون مسح');
    if (d.mode === 'excuse') chips.push('عذر مقبول');
    if (d.mode === 'attended') chips.push('حضر فعلًا');
    if (d.window) chips.push(d.window === '24h' ? 'قبل 24 ساعة' : 'قبل ساعتين');
    if (d.cancelled_appointments > 0) chips.push(`المواعيد الملغاة: ${d.cancelled_appointments}`);
    if (d.old_birth_date && d.new_birth_date) chips.push(`${d.old_birth_date} ← ${d.new_birth_date}`);
    if (d.created !== undefined) chips.push(`الفترات الجديدة: ${d.created}`);
    if (d.old_capacity !== undefined) chips.push(`الأماكن: ${d.old_capacity} ← ${d.new_capacity}`);
    if (d.documents !== undefined) chips.push(`الوثائق المحذوفة: ${d.documents}`);
    if (d.scope) chips.push(d.scope === 'logs' ? 'السجل المفصّل' : 'جدول الملخص');
    if (d.time) chips.push(d.time);

    return chips;
}

/** قائمة عمليات: كل سطر فيه الساعة، العملية، المرجع، والملاحظة أو السبب */
export function ActivityLogList({ logs, loading, showActor = false, showDay = true, emptyText = 'لا توجد عمليات في هذه الفترة.' }) {
    if (loading && !logs) return <SkeletonRows rows={6} />;
    if (!logs?.length) return <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">{emptyText}</p>;

    return (
        <ol className={`divide-y divide-slate-200 dark:divide-white/10 ${loading ? 'opacity-60' : ''}`} aria-busy={loading}>
            {logs.map((log) => {
                const chips = detailChips(log);

                return (
                    <li key={log.id} className="flex gap-3 py-3">
                        <div className="w-24 shrink-0 text-start">
                            <div dir="ltr" className="text-end text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                                {timeOf(log.at)}
                            </div>
                            {showDay && <div className="text-xs text-slate-500 dark:text-slate-400">{dayOf(log.at)}</div>}
                        </div>

                        <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                <span className="font-semibold text-slate-900 dark:text-white">{log.action.label}</span>
                                {showActor && log.actor.name && (
                                    <span className="text-xs text-slate-500 dark:text-slate-400">· {log.actor.name}</span>
                                )}
                                {log.subject.reference && (
                                    <span dir="ltr" className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700 dark:bg-white/10 dark:text-slate-200">
                                        {log.subject.reference}
                                    </span>
                                )}
                                {log.subject.nin_last4 && (
                                    <span dir="ltr" className="font-mono text-xs text-slate-500 dark:text-slate-400" title="آخر 4 أرقام من رقم التعريف الوطني">
                                        ••••{log.subject.nin_last4}
                                    </span>
                                )}
                            </div>

                            {log.old_status && log.new_status && (
                                <div className="text-xs text-slate-600 dark:text-slate-400">
                                    {log.old_status} ← {log.new_status}
                                </div>
                            )}

                            {log.note && <p className="text-sm text-slate-700 dark:text-slate-300">{log.note}</p>}

                            {chips.length > 0 && (
                                <div className="flex flex-wrap gap-1.5">
                                    {chips.map((chip) => (
                                        <span key={chip} className="rounded-full border border-slate-200 px-2 py-0.5 text-xs text-slate-600 dark:border-white/15 dark:text-slate-300">
                                            {chip}
                                        </span>
                                    ))}
                                </div>
                            )}
                        </div>
                    </li>
                );
            })}
        </ol>
    );
}

/** تنقل الصفحات (25 في الصفحة) */
export function Pager({ meta, onPage }) {
    if (!meta || meta.last_page <= 1) return null;

    const btn = 'inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-40 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/10';

    return (
        <nav aria-label="صفحات السجل" className="flex items-center justify-between gap-3 pt-2">
            <span className="text-sm text-slate-600 dark:text-slate-400">
                صفحة {meta.current_page} من {meta.last_page} · عدد العمليات: {meta.total}
            </span>
            <div className="flex gap-2">
                <button type="button" className={btn} aria-label="الصفحة السابقة" disabled={meta.current_page <= 1} onClick={() => onPage(meta.current_page - 1)}>
                    <ChevronRight className="h-5 w-5" aria-hidden="true" />
                </button>
                <button type="button" className={btn} aria-label="الصفحة التالية" disabled={meta.current_page >= meta.last_page} onClick={() => onPage(meta.current_page + 1)}>
                    <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                </button>
            </div>
        </nav>
    );
}

/** مرشّح نوع العملية: قائمة المشروع نفسها (ComboBox) بدل قائمة المتصفح الزرقاء */
export function ActionSelect({ id, value, onChange, actions }) {
    const options = useMemo(
        () => [{ value: '', label: 'كل العمليات' }, ...(actions || []).map((a) => ({ value: a.value, label: a.label }))],
        [actions],
    );

    return (
        <div className="min-w-0">
            <label htmlFor={id} className="label">
                نوع العملية
            </label>
            <ComboBox id={id} strict typeahead value={value} onChange={(v) => onChange(String(v))} options={options} placeholder="كل العمليات" panelTitle="نوع العملية" />
        </div>
    );
}
