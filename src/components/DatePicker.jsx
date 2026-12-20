import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { reducedMotion } from '../utils/motion';
import { usePopover } from '../utils/popover';

const WEEKDAYS = ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
const pad = (n) => String(n).padStart(2, '0');
const toIso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromIso = (iso) => (iso ? new Date(`${iso}T00:00:00`) : null);

function monthLabel(d) {
    return d.toLocaleDateString('ar-DZ', { month: 'long', year: 'numeric' });
}

function formatPicked(iso, short = false) {
    const d = fromIso(iso);
    if (!d) return '';
    return short
        ? d.toLocaleDateString('ar-DZ', { day: 'numeric', month: 'short' })
        : d.toLocaleDateString('ar-DZ', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

/**
 * منتقي تاريخ عربي بدل <input type="date"> (الذي يعرض mm/dd/yyyy).
 * value/onChange بصيغة ISO (YYYY-MM-DD). min/max بالصيغة نفسها. clearable يسمح بالمسح.
 */
export default function DatePicker({
    id,
    value,
    onChange,
    min,
    max,
    placeholder = 'اختر يومًا',
    clearable = false,
    short = false,
    className = '',
}) {
    const [open, setOpen] = useState(false);
    const [view, setView] = useState(() => {
        const base = fromIso(value) || fromIso(min) || new Date();
        return new Date(base.getFullYear(), base.getMonth(), 1);
    });
    const wrapRef = useRef(null);
    const panelRef = useRef(null);
    const gridRef = useRef(null);
    const btnRef = useRef(null);
    const todayIso = toIso(new Date());
    // التقويم يُفتح فوق الحقل إن لم يتسع تحته، ولا يتجاوز حافتي الشاشة على الهاتف
    const pos = usePopover(wrapRef, panelRef, open, { preferred: 360, scrollIntoView: true });

    useLayoutEffect(() => {
        if (!open || !panelRef.current || reducedMotion()) return undefined;
        const up = panelRef.current.classList.contains('bottom-full'); // التقويم فوق الحقل
        const ctx = gsap.context(() => {
            gsap.from(panelRef.current, {
                opacity: 0,
                y: up ? 8 : -8,
                scale: 0.97,
                duration: 0.25,
                ease: 'power3.out',
                transformOrigin: up ? 'bottom center' : 'top center',
            });
            gsap.from('[data-day]', {
                opacity: 0,
                scale: 0.6,
                duration: 0.3,
                ease: 'back.out(2)',
                stagger: { each: 0.008, grid: [6, 7], from: 'start' },
                clearProps: 'transform,opacity',
            });
        }, panelRef);
        return () => ctx.revert();
    }, [open]);

    // تحريك الشبكة عند تبديل الشهر
    const slideMonth = (dir) => {
        const next = new Date(view.getFullYear(), view.getMonth() + dir, 1);
        if (gridRef.current && !reducedMotion()) {
            gsap.fromTo(
                gridRef.current,
                { x: dir * -16, opacity: 0.4 },
                { x: 0, opacity: 1, duration: 0.3, ease: 'power3.out', clearProps: 'transform,opacity' },
            );
        }
        setView(next);
    };

    useEffect(() => {
        if (!open) return undefined;
        const onDown = (e) => {
            if (!wrapRef.current?.contains(e.target)) setOpen(false);
        };
        const onKey = (e) => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                setOpen(false);
                btnRef.current?.focus();
            }
        };
        document.addEventListener('pointerdown', onDown);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('pointerdown', onDown);
            document.removeEventListener('keydown', onKey);
        };
    }, [open]);

    const cells = useMemo(() => {
        const first = new Date(view.getFullYear(), view.getMonth(), 1);
        const lead = first.getDay(); // 0 = الأحد
        const days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
        const list = [];
        for (let i = 0; i < lead; i += 1) list.push(null);
        for (let d = 1; d <= days; d += 1) list.push(new Date(view.getFullYear(), view.getMonth(), d));
        while (list.length % 7) list.push(null);
        return list;
    }, [view]);

    const disabled = (iso) => (min && iso < min) || (max && iso > max);

    function pick(iso) {
        onChange(iso);
        setOpen(false);
        btnRef.current?.focus();
    }

    function openPanel() {
        const base = fromIso(value) || fromIso(min) || new Date();
        setView(new Date(base.getFullYear(), base.getMonth(), 1));
        setOpen(true);
    }

    function clear(e) {
        e.stopPropagation();
        onChange('');
    }

    return (
        <div ref={wrapRef} className={`relative ${className}`}>
            <button
                ref={btnRef}
                id={id}
                type="button"
                aria-haspopup="dialog"
                aria-expanded={open}
                onClick={() => (open ? setOpen(false) : openPanel())}
                className={`input flex items-center justify-between gap-2 text-right ${value ? '' : 'text-slate-500'}`}
            >
                <span className="min-w-0 flex-1 truncate">{value ? formatPicked(value, short) : placeholder}</span>
                {clearable && value ? (
                    <span
                        role="button"
                        tabIndex={0}
                        aria-label="مسح التاريخ"
                        onClick={clear}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                clear(e);
                            }
                        }}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-white/10"
                    >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                ) : (
                    <CalendarDays className="h-[18px] w-[18px] shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                )}
            </button>

            {open && (
                <div
                    ref={panelRef}
                    role="dialog"
                    aria-label="اختيار يوم"
                    style={{ maxHeight: pos.maxHeight }}
                    className={`absolute z-30 w-[19.5rem] max-w-[calc(100vw-2rem)] overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 bg-white p-3 shadow-xl dark:border-white/12 dark:bg-[#16251f] ${
                        pos.side === 'top' ? 'bottom-full mb-2' : 'top-full mt-2'
                    } ${pos.align === 'left' ? 'left-0' : 'right-0'}`}
                >
                    <div className="mb-2 flex items-center justify-between">
                        <button
                            type="button"
                            aria-label="الشهر السابق"
                            onClick={() => slideMonth(-1)}
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10"
                        >
                            <ChevronRight className="h-5 w-5" aria-hidden="true" />
                        </button>
                        <span className="text-sm font-bold text-slate-900 dark:text-white" aria-live="polite">
                            {monthLabel(view)}
                        </span>
                        <button
                            type="button"
                            aria-label="الشهر التالي"
                            onClick={() => slideMonth(1)}
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10"
                        >
                            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                        </button>
                    </div>

                    <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-slate-500 dark:text-slate-400">
                        {WEEKDAYS.map((w) => (
                            <span key={w} className="py-1">
                                {w}
                            </span>
                        ))}
                    </div>

                    <div ref={gridRef} className="grid grid-cols-7 gap-1" role="group" aria-label="أيام الشهر">
                        {cells.map((d, i) => {
                            if (!d) return <span key={`e${i}`} aria-hidden="true" />;
                            const iso = toIso(d);
                            const off = disabled(iso);
                            const selected = iso === value;
                            const isToday = iso === todayIso;
                            let tone = 'text-slate-800 hover:bg-emerald-50 dark:text-slate-100 dark:hover:bg-emerald-500/15';
                            if (selected) tone = 'bg-emerald-700 font-bold text-white dark:bg-emerald-400 dark:text-emerald-950';
                            else if (off) tone = 'cursor-not-allowed text-slate-300 dark:text-slate-600';
                            return (
                                <button
                                    key={iso}
                                    type="button"
                                    data-day
                                    aria-pressed={selected}
                                    aria-label={formatPicked(iso)}
                                    disabled={off}
                                    onClick={() => pick(iso)}
                                    className={`flex h-9 items-center justify-center rounded-lg text-sm tabular-nums transition-colors ${tone} ${
                                        isToday && !selected ? 'ring-1 ring-emerald-500/60' : ''
                                    }`}
                                >
                                    {d.getDate()}
                                </button>
                            );
                        })}
                    </div>

                    <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2 text-xs dark:border-white/10">
                        <button
                            type="button"
                            disabled={disabled(todayIso)}
                            onClick={() => pick(todayIso)}
                            className="font-semibold text-emerald-700 hover:underline disabled:opacity-40 dark:text-emerald-400"
                        >
                            اليوم
                        </button>
                        <span className="text-slate-500 dark:text-slate-400">{value ? formatPicked(value) : 'لم يُختر يوم'}</span>
                    </div>
                </div>
            )}
        </div>
    );
}
