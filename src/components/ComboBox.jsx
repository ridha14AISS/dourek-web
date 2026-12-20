import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { Check, ChevronDown } from 'lucide-react';
import { reducedMotion } from '../utils/motion';
import { usePopover } from '../utils/popover';

/**
 * حقل نصي مع لوحة اقتراحات مخصّصة (بديل عن datalist الأصلية).
 * - الكتابة الحرّة ممكنة، والاقتراحات تُفلتَر أثناء الكتابة
 * - تنقّل بلوحة المفاتيح: ↑ ↓ Enter Esc
 * - فتح/إغلاق وتتابع الخيارات بـGSAP
 *
 * strict: وضع «اختيار» بدل «كتابة» (بديل عن <select>): لا كتابة حرّة، والقيمة تُطابق option.value
 *
 * typeahead (مع strict): يمكن الكتابة للبحث ثم Enter أو الخروج من الحقل لاختيار أفضل مطابقة (اسم أو رقم)
 *
 * options: [{ value, label?: string, icon?: Component, hint?: string, keywords?: string[] }]
 */
const labelOf = (o) => String(o.label ?? o.value);

/** تطبيع للمطابقة: أرقام عربية/فارسية ← لاتينية، إزالة التشكيل والتطويل، توحيد الألف والياء والتاء المربوطة */
function norm(str) {
    return String(str ?? '')
        .toLowerCase()
        .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
        .replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
        .normalize('NFD')
        .replace(/[\u0300-\u036f\u064b-\u065f\u0640]/g, '')
        .replace(/[أإآٱ]/g, 'ا')
        .replace(/ى/g, 'ي')
        .replace(/ة/g, 'ه')
        .replace(/\s+/g, ' ')
        .trim();
}

/** درجة مطابقة خيار لما كتبه المستخدم (0 = لا مطابقة): رقم مطابق تمامًا ثم اسم كامل ثم بداية كلمة ثم احتواء */
function score(option, query) {
    const q = norm(query);
    if (!q) return 1;
    if (/^\d+$/.test(q) && String(option.value) === String(Number(q))) return 100;
    const words = [labelOf(option), ...(option.keywords || [])].map(norm);
    if (words.some((w) => w === q)) return 90;
    if (words.some((w) => w.split(' ').some((part) => part.startsWith(q)))) return 70;
    if (words.some((w) => w.includes(q))) return 40;
    return 0;
}

export default function ComboBox({ id, value, onChange, options, maxLength, placeholder, panelTitle, strict = false, typeahead = false, disabled = false }) {
    const typing = strict && typeahead;
    const [open, setOpen] = useState(false);
    const [mounted, setMounted] = useState(false);
    const [dirty, setDirty] = useState(false);
    const [active, setActive] = useState(-1);
    const [query, setQuery] = useState(null); // نص الكتابة الجاري (null = لا كتابة)

    const wrapRef = useRef(null);
    const panelRef = useRef(null);
    const chevRef = useRef(null);
    const listId = `${id}-listbox`;
    // على الهاتف: تُفتح القائمة فوق الحقل إن لم تتسع تحته، وبارتفاع يناسب الشاشة (ولوحة المفاتيح)
    const pos = usePopover(wrapRef, panelRef, open, { preferred: 320, scrollIntoView: true });

    const isSelected = (o) => (strict ? String(o.value) === String(value) : o.value === value);

    const shown = useMemo(() => {
        if (typing && query !== null && query.trim()) {
            return options
                .map((o, i) => ({ o, i, sc: score(o, query) }))
                .filter((x) => x.sc > 0)
                .sort((a, b) => b.sc - a.sc || a.i - b.i)
                .map((x) => x.o);
        }
        if (strict) return options;
        const q = String(value).trim();
        if (!dirty || !q) return options;
        return options.filter((o) => labelOf(o).includes(q));
    }, [options, value, dirty, strict, typing, query]);

    const selectedOption = strict ? options.find((o) => String(o.value) === String(value)) : null;

    const openPanel = useCallback(() => {
        if (disabled) return;
        setMounted(true);
        setOpen(true);
        if (strict) setActive(options.findIndex((o) => String(o.value) === String(value)));
    }, [strict, options, value, disabled]);

    const closePanel = useCallback(() => {
        setOpen(false);
        setActive(-1);
        setDirty(false);
        setQuery(null);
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
                const up = panel.classList.contains('bottom-full'); // اللوحة فوق الحقل
                gsap.fromTo(
                    panel,
                    { opacity: 0, y: up ? 10 : -10, scale: 0.97, transformOrigin: up ? 'bottom center' : 'top center' },
                    { opacity: 1, y: 0, scale: 1, duration: 0.3, ease: 'power3.out' },
                );
                gsap.from('[data-option]', {
                    opacity: 0,
                    y: up ? 8 : -8,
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

    /* ---------- القائمة الطويلة: يظهر الخيار المختار عند الفتح ---------- */
    useEffect(() => {
        if (!open) return;
        panelRef.current?.querySelector('[role="option"][aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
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

    /** يثبّت أفضل مطابقة لما كُتب (أو يتجاهل الكتابة إن لم تطابق شيئًا فيعود النص إلى القيمة المختارة) */
    function commitQuery() {
        if (query !== null && query.trim() && shown[0]) onChange(shown[0].value);
        setQuery(null);
    }

    function select(option) {
        onChange(option.value);
        closePanel();
    }

    function handleKey(e) {
        // أول حرف يُكتب بعد اختيار سابق يستبدل النص الظاهر بدل أن يُلحَق به
        if (typing && query === null && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
            e.currentTarget.select();
        }

        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            if (!open) {
                openPanel();
                return;
            }
            if (!shown.length) return;
            const step = e.key === 'ArrowDown' ? 1 : -1;
            setActive((i) => (i + step + shown.length) % shown.length);
        } else if (e.key === 'Enter' || (strict && !typing && e.key === ' ')) {
            if (open && active >= 0 && shown[active]) {
                e.preventDefault();
                select(shown[active]);
            } else if (strict) {
                e.preventDefault();
                if (typing && open && query?.trim() && shown[0]) select(shown[0]);
                else if (open) closePanel();
                else openPanel();
            }
        } else if (e.key === 'Escape') {
            if (open) {
                e.preventDefault();
                e.stopPropagation();
                closePanel();
            }
        } else if (e.key === 'Tab') {
            if (typing) commitQuery();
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
                disabled={disabled}
                readOnly={strict && !typing}
                aria-readonly={(strict && !typing) || undefined}
                className={`input pl-11 ${strict && !typing ? 'cursor-pointer caret-transparent' : ''}`}
                maxLength={maxLength}
                placeholder={placeholder}
                value={strict ? (typing && query !== null ? query : selectedOption ? labelOf(selectedOption) : '') : value}
                onFocus={(e) => {
                    if (typing) {
                        e.target.select(); // الكتابة تستبدل القيمة الحالية
                        openPanel();
                    } else if (!strict) openPanel();
                }}
                onBlur={() => {
                    if (typing) commitQuery();
                }}
                onClick={() => (strict && !typing && open ? closePanel() : openPanel())}
                onKeyDown={handleKey}
                onChange={(e) => {
                    if (typing) {
                        const label = selectedOption ? labelOf(selectedOption) : '';
                        const raw = e.target.value;
                        const typed = query === null && label && raw.includes(label) ? raw.replace(label, '') : raw;
                        setQuery(typed);
                        if (!open) openPanel();
                        setActive(0); // أفضل مطابقة مظلَّلة: Enter يختارها
                        return;
                    }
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
                disabled={disabled}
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
                    className={`absolute z-30 w-max min-w-full max-w-[min(24rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-white/12 dark:bg-[#131f1a] ${
                        pos.side === 'top' ? 'bottom-full mb-2' : 'top-full mt-2'
                    } ${pos.align === 'left' ? 'left-0' : 'right-0'}`}
                >
                    {panelTitle && (
                        <div className="px-3 pt-1.5 pb-1 text-xs font-semibold text-slate-500 dark:text-slate-400">{panelTitle}</div>
                    )}

                    <ul
                        id={listId}
                        role="listbox"
                        className="overflow-y-auto overscroll-contain"
                        style={{ maxHeight: pos.maxHeight - (panelTitle ? 40 : 14) }}
                    >
                        {shown.length === 0 && (
                            <li className="px-3 py-3 text-sm text-slate-600 dark:text-slate-400">
                                {strict ? 'لا نتيجة مطابقة لما كتبته.' : 'لا اقتراح مطابق، سيُستعمل ما كتبته.'}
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
                                        selected
                                            ? 'bg-emerald-100 font-semibold text-emerald-900 dark:bg-emerald-500/25 dark:text-emerald-100'
                                            : isActive
                                              ? 'bg-emerald-50 dark:bg-emerald-500/15'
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
