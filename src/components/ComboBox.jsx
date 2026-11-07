import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { Check, ChevronDown } from 'lucide-react';
import { reducedMotion } from '../utils/motion';

/**
 * حقل نصي مع لوحة اقتراحات مخصّصة (بديل عن datalist الأصلية).
 * - الكتابة الحرّة ممكنة، والاقتراحات تُفلتَر أثناء الكتابة
 * - تنقّل بلوحة المفاتيح: ↑ ↓ Enter Esc
 * - فتح/إغلاق وتتابع الخيارات بـGSAP
 *
 * strict: وضع «اختيار» بدل «كتابة» (بديل عن <select>): لا كتابة حرّة، والقيمة تُطابق option.value
 *
 * options: [{ value, label?: string, icon?: Component, hint?: string }]
 */
const labelOf = (o) => String(o.label ?? o.value);

export default function ComboBox({ id, value, onChange, options, maxLength, placeholder, panelTitle, strict = false }) {
    const [open, setOpen] = useState(false);
    const [mounted, setMounted] = useState(false);
    const [dirty, setDirty] = useState(false);
    const [active, setActive] = useState(-1);

    const wrapRef = useRef(null);
    const panelRef = useRef(null);
    const chevRef = useRef(null);
    const listId = `${id}-listbox`;

    const isSelected = (o) => (strict ? String(o.value) === String(value) : o.value === value);

    const shown = useMemo(() => {
        if (strict) return options;
        const q = String(value).trim();
        if (!dirty || !q) return options;
        return options.filter((o) => labelOf(o).includes(q));
    }, [options, value, dirty, strict]);

    const selectedOption = strict ? options.find((o) => String(o.value) === String(value)) : null;

    const openPanel = useCallback(() => {
        setMounted(true);
        setOpen(true);
        if (strict) setActive(options.findIndex((o) => String(o.value) === String(value)));
    }, [strict, options, value]);

    const closePanel = useCallback(() => {
        setOpen(false);
        setActive(-1);
        setDirty(false);
    }, []);

    /* ---------- حركة الفتح والإغلاق ---------- */
    useLayoutEffect(() => {
        const panel = panelRef.current;
        const chev = chevRef.current;
        const still = reducedMotion();

        if (chev) gsap.to(chev, { rotation: open ? 180 : 0, duration: still ? 0 : 0.3, ease: 'power3.out' });
        if (!panel) return undefined;

        if (open) {
            if (still) return undefined;
            const ctx = gsap.context(() => {
                gsap.fromTo(
                    panel,
                    { opacity: 0, y: -10, scale: 0.97, transformOrigin: 'top center' },
                    { opacity: 1, y: 0, scale: 1, duration: 0.3, ease: 'power3.out' },
                );
                gsap.from('[data-option]', {
                    opacity: 0,
                    y: -8,
                    duration: 0.3,
                    ease: 'power3.out',
                    stagger: 0.045,
                    delay: 0.06,
                    clearProps: 'transform,opacity',
                });
            }, panel);
            return () => ctx.revert();
        }

        // إغلاق: تلاشٍ سريع ثم إزالة اللوحة من الشجرة
        const tween = gsap.to(panel, {
            opacity: 0,
            y: -8,
            scale: 0.98,
            duration: still ? 0 : 0.18,
            ease: 'power2.in',
            onComplete: () => setMounted(false),
        });
        return () => tween.kill();
    }, [open]);

    /* ---------- الإغلاق عند النقر خارج الحقل ---------- */
    useEffect(() => {
        if (!open) return undefined;
        const onDown = (e) => {
            if (!wrapRef.current?.contains(e.target)) closePanel();
        };
        document.addEventListener('pointerdown', onDown);
        return () => document.removeEventListener('pointerdown', onDown);
    }, [open, closePanel]);

    function select(option) {
        onChange(option.value);
        closePanel();
    }

    function handleKey(e) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            if (!open) {
                openPanel();
                return;
            }
            if (!shown.length) return;
            const step = e.key === 'ArrowDown' ? 1 : -1;
            setActive((i) => (i + step + shown.length) % shown.length);
        } else if (e.key === 'Enter' || (strict && e.key === ' ')) {
            if (open && active >= 0 && shown[active]) {
                e.preventDefault();
                select(shown[active]);
            } else if (strict) {
                e.preventDefault();
                if (open) closePanel();
                else openPanel();
            }
        } else if (e.key === 'Escape') {
            if (open) {
                e.preventDefault();
                e.stopPropagation();
                closePanel();
            }
        } else if (e.key === 'Tab') {
            closePanel();
        }
    }

    return (
        <div ref={wrapRef} className="relative">
            <input
                id={id}
                role="combobox"
                aria-expanded={open}
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={open && active >= 0 ? `${id}-opt-${active}` : undefined}
                autoComplete="off"
                readOnly={strict}
                aria-readonly={strict || undefined}
                className={`input pl-11 ${strict ? 'cursor-pointer caret-transparent' : ''}`}
                maxLength={maxLength}
                placeholder={placeholder}
                value={strict ? (selectedOption ? labelOf(selectedOption) : '') : value}
                onFocus={strict ? undefined : openPanel}
                onClick={() => (strict && open ? closePanel() : openPanel())}
                onKeyDown={handleKey}
                onChange={(e) => {
                    if (strict) return;
                    onChange(e.target.value);
                    setDirty(true);
                    setActive(-1);
                    if (!open) openPanel();
                }}
            />

            <button
                type="button"
                tabIndex={-1}
                aria-label={open ? 'إغلاق الاقتراحات' : 'عرض الاقتراحات'}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => (open ? closePanel() : openPanel())}
                className="absolute inset-y-0 left-0 flex w-11 items-center justify-center text-slate-500 transition-colors hover:text-emerald-700 dark:text-slate-400 dark:hover:text-emerald-300"
            >
                <span ref={chevRef} className="inline-flex">
                    <ChevronDown className="h-5 w-5" aria-hidden="true" />
                </span>
            </button>

            {mounted && (
                <div
                    ref={panelRef}
                    className="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-white/12 dark:bg-[#131f1a]"
                >
                    {panelTitle && (
                        <div className="px-3 pt-1.5 pb-1 text-xs font-semibold text-slate-500 dark:text-slate-400">{panelTitle}</div>
                    )}

                    <ul id={listId} role="listbox" className="max-h-72 overflow-y-auto">
                        {shown.length === 0 && (
                            <li className="px-3 py-3 text-sm text-slate-600 dark:text-slate-400">
                                لا اقتراح مطابق، سيُستعمل ما كتبته.
                            </li>
                        )}

                        {shown.map((option, index) => {
                            const Icon = option.icon;
                            const selected = isSelected(option);
                            const isActive = index === active;

                            return (
                                <li
                                    key={String(option.value)}
                                    id={`${id}-opt-${index}`}
                                    role="option"
                                    aria-selected={selected}
                                    data-option
                                    onMouseDown={(e) => e.preventDefault()}
                                    onMouseEnter={() => setActive(index)}
                                    onClick={() => select(option)}
                                    className={`flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 transition-colors ${
                                        isActive
                                            ? 'bg-emerald-50 dark:bg-emerald-500/15'
                                            : selected
                                              ? 'bg-slate-50 dark:bg-white/5'
                                              : ''
                                    }`}
                                >
                                    {Icon && (
                                        <span
                                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors ${
                                                isActive || selected
                                                    ? 'bg-emerald-700 text-white dark:bg-emerald-400 dark:text-emerald-950'
                                                    : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300'
                                            }`}
                                        >
                                            <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                                        </span>
                                    )}

                                    <span className="min-w-0 flex-1">
                                        <span className="block whitespace-nowrap text-sm font-semibold text-slate-900 dark:text-white">{labelOf(option)}</span>
                                        {option.hint && (
                                            <span className="block text-xs text-slate-600 dark:text-slate-400">{option.hint}</span>
                                        )}
                                    </span>

                                    {selected && <Check className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />}
                                </li>
                            );
                        })}
                    </ul>
                </div>
            )}
        </div>
    );
}
