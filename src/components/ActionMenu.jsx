import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { usePopover } from '../utils/popover';
import { gsap } from 'gsap';
import { MoreHorizontal } from 'lucide-react';
import { reducedMotion } from '../utils/motion';

/**
 * قائمة «⋯» للإجراءات الثانوية.
 * items: [{ label, onClick, danger?, disabled?, hint?, icon? }]  (hint: سطر توضيحي تحت العنصر، يظهر إن وُجد)
 */
export default function ActionMenu({ items, label = 'إجراءات أخرى' }) {
    const [open, setOpen] = useState(false);
    const wrapRef = useRef(null);
    const panelRef = useRef(null);
    const btnRef = useRef(null);
    // تُفتح القائمة فوق الزر إن لم تتسع تحته (أسفل الشاشة على الهاتف)
    const pos = usePopover(wrapRef, panelRef, open, { preferred: 280 });

    useLayoutEffect(() => {
        if (!open || !panelRef.current || reducedMotion()) return undefined;
        const up = panelRef.current.classList.contains('bottom-full'); // القائمة فوق الزر
        const ctx = gsap.context(() => {
            gsap.from(panelRef.current, {
                opacity: 0,
                y: up ? 6 : -6,
                scale: 0.97,
                duration: 0.22,
                ease: 'power3.out',
                transformOrigin: up ? 'bottom left' : 'top left',
            });
            gsap.from('[data-item]', {
                opacity: 0,
                x: 6,
                duration: 0.25,
                stagger: 0.04,
                ease: 'power3.out',
                clearProps: 'transform,opacity',
            });
        }, panelRef);
        return () => ctx.revert();
    }, [open]);

    useEffect(() => {
        if (!open) return undefined;
        const onDown = (e) => {
            if (!wrapRef.current?.contains(e.target)) setOpen(false);
        };
        const onKey = (e) => {
            if (e.key === 'Escape') {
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

    const visible = items.filter(Boolean);
    if (visible.length === 0) return null;

    return (
        <div ref={wrapRef} className="relative">
            <button
                ref={btnRef}
                type="button"
                aria-label={label}
                aria-expanded={open}
                onClick={() => setOpen((v) => !v)}
                className="btn-secondary !px-3"
            >
                <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
            </button>

            {open && (
                <div
                    ref={panelRef}
                    role="group"
                    aria-label={label}
                    style={{ maxHeight: pos.maxHeight }}
                    className={`absolute left-0 z-30 w-56 overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-white/12 dark:bg-[#16251f] ${
                        pos.side === 'top' ? 'bottom-full mb-2' : 'top-full mt-2'
                    }`}
                >
                    {visible.map((item) => {
                        const Icon = item.icon;
                        return (
                            <button
                                key={item.label}
                                type="button"
                                data-item
                                disabled={item.disabled}
                                onClick={() => {
                                    setOpen(false);
                                    item.onClick?.();
                                }}
                                className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-right text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                                    item.danger
                                        ? 'text-red-700 hover:bg-red-50 dark:text-red-400'
                                        : 'text-slate-800 hover:bg-slate-100 dark:text-slate-100'
                                }`}
                            >
                                {Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
                                <span className="min-w-0 flex-1">
                                    {item.label}
                                    {item.hint && (
                                        <span className={`block text-xs font-normal ${item.danger && !item.disabled ? 'text-amber-700 dark:text-amber-300' : 'text-slate-500 dark:text-slate-400'}`}>
                                            {item.hint}
                                        </span>
                                    )}
                                </span>
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
