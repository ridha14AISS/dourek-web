import { Check, X } from 'lucide-react';

/** المسار الطبيعي للملف */
const STEPS = [
    { value: 'waiting', label: 'مسجَّل' },
    { value: 'received', label: 'استُقبل' },
    { value: 'processing', label: 'قيد المعالجة' },
    { value: 'ready', label: 'جاهز' },
    { value: 'delivered', label: 'سُلِّمت' },
];

const TERMINAL = { rejected: 'مرفوض', absent: 'غائب', cancelled: 'ملغى' };

function shortDate(iso) {
    if (!iso) return '';
    return new Date(iso).toLocaleDateString('ar-DZ', { day: 'numeric', month: 'short' });
}

/**
 * خط زمني لحالة الملف: 5 محطات (حتى تسليم الوثيقة في موعد الاستلام) مع تاريخ الوصول إلى كل منها.
 * حالة نهائية (رفض/غياب/إلغاء) تُعرض كمحطة أخيرة حمراء بعد آخر محطة بُلغت.
 */
export default function StatusTimeline({ status, timeline = [] }) {
    const reached = Object.fromEntries((timeline || []).map((t) => [t.status, t.at]));
    const terminal = TERMINAL[status.value];
    const currentIndex = STEPS.findIndex((s) => s.value === status.value);
    const lastReached = STEPS.reduce((acc, s, i) => (reached[s.value] ? i : acc), 0);
    const activeIndex = terminal ? lastReached : Math.max(currentIndex, lastReached);
    const items = terminal
        ? [...STEPS.slice(0, lastReached + 1), { value: status.value, label: terminal, terminal: true }]
        : STEPS;

    // لون الوصلة التي تسبق المحطة i
    const linkBefore = (i) => {
        const step = items[i];
        if (step.terminal) return 'bg-red-300 dark:bg-red-500/50';
        return i <= activeIndex ? 'bg-emerald-600 dark:bg-emerald-500' : 'bg-slate-200 dark:bg-white/10';
    };

    return (
        <ol className="flex items-start" aria-label={`حالة الملف: ${status.label}`}>
            {items.map((step, i) => {
                const done = step.terminal || i < activeIndex || (i === activeIndex && status.value === 'delivered');
                const current = !step.terminal && i === activeIndex && status.value !== 'delivered';
                const future = !step.terminal && i > activeIndex;
                const at = reached[step.value];

                let dot = 'bg-slate-200 text-slate-600 dark:bg-white/10 dark:text-slate-300';
                if (step.terminal) dot = 'bg-red-600 text-white';
                else if (done) dot = 'bg-emerald-700 text-white dark:bg-emerald-500 dark:text-emerald-950';
                else if (current) dot = 'bg-white text-emerald-700 ring-2 ring-emerald-600 dark:bg-[#0e1713] dark:text-emerald-300 dark:ring-emerald-400';

                let labelColor = 'text-slate-800 dark:text-slate-200';
                if (future) labelColor = 'text-slate-500 dark:text-slate-400';
                if (step.terminal) labelColor = 'text-red-700 dark:text-red-400';

                return (
                    <li key={step.value} className="relative flex min-w-0 flex-1 flex-col items-center text-center">
                        {i > 0 && (
                            <span aria-hidden="true" className={`absolute top-3 right-0 h-0.5 w-1/2 -translate-y-1/2 ${linkBefore(i)}`} />
                        )}
                        {i < items.length - 1 && (
                            <span aria-hidden="true" className={`absolute top-3 left-0 h-0.5 w-1/2 -translate-y-1/2 ${linkBefore(i + 1)}`} />
                        )}
                        <span className={`relative z-10 flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${dot}`}>
                            {step.terminal ? (
                                <X className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : done ? (
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                                i + 1
                            )}
                        </span>
                        <span className={`mt-1.5 text-xs font-semibold leading-tight ${labelColor}`}>{step.label}</span>
                        {at && <span className="text-xs text-slate-500 dark:text-slate-400">{shortDate(at)}</span>}
                    </li>
                );
            })}
        </ol>
    );
}
