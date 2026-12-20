import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/useAuth';
import { timeAgo } from '../utils/format';
import { useOnSync } from '../utils/sync';

const POLL_MS = 60000;

const TONES = {
    amber: 'bg-amber-100 text-amber-700',
    red: 'bg-red-100 text-red-700',
    emerald: 'bg-emerald-100 text-emerald-700',
    sky: 'bg-sky-100 text-sky-700',
};

/** لون الإشعار حسب نوعه (مطابقة مرنة، وأي نوع غير معروف يأخذ اللون الأزرق) */
function toneOf(type) {
    const t = String(type || '').toLowerCase();

    if (/warning|absent|missed|correction|إنذار|غياب|غائب/.test(t)) return 'amber';
    if (/cancel|clos|reject|ألغ|رفض/.test(t)) return 'red';
    if (/ready|success|confirm|book|approved|جاهز|تأكيد/.test(t)) return 'emerald';
    return 'sky';
}

/**
 * سطر إشعار يُحذف بسحبه يمينًا أو يسارًا، على أبعاد الهاتف فقط (أقل من 640px)؛ على الشاشات الأكبر
 * يبقى الحذف بزر سلة المهملات. خلف السطر شريط أحمر بأيقونة الحذف يظهر أثناء السحب.
 * سحب أقل من ثلث العرض يعيده مكانه؛ والسحب العمودي يبقى تمريرًا للقائمة (touch-action: pan-y).
 * بعد السحب يُلغى النقر حتى لا يفتح الإشعار بالخطأ.
 */
function SwipeToDelete({ onDelete, children }) {
    const rowRef = useRef(null);
    const start = useRef(null);
    const swiped = useRef(false);
    const [dx, setDx] = useState(0);
    const [dragging, setDragging] = useState(false);
    const [gone, setGone] = useState(false);

    function onPointerDown(e) {
        if (!window.matchMedia('(max-width: 639px)').matches) return; // السحب للحذف على الهاتف فقط
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
        swiped.current = false;
    }

    function onPointerMove(e) {
        const s = start.current;
        if (!s || s.id !== e.pointerId) return;
        const mx = e.clientX - s.x;
        const my = e.clientY - s.y;

        if (!dragging) {
            if (Math.abs(mx) < 8 && Math.abs(my) < 8) return;
            if (Math.abs(my) > Math.abs(mx)) {
                start.current = null; // حركة عمودية: تمرير القائمة
                return;
            }
            setDragging(true);
            swiped.current = true;
            rowRef.current?.setPointerCapture?.(e.pointerId);
        }
        setDx(mx);
    }

    function onPointerEnd() {
        if (!start.current && !dragging) return;
        start.current = null;
        if (!dragging) return;
        setDragging(false);

        const width = rowRef.current?.offsetWidth || 320;
        if (Math.abs(dx) > Math.max(80, width * 0.33)) {
            setGone(true);
            setDx(Math.sign(dx) * (width + 40));
            setTimeout(onDelete, 220); // بعد انزلاق السطر خارج اللوحة
        } else {
            setDx(0);
        }
    }

    const progress = Math.min(1, Math.abs(dx) / 120);

    return (
        <div className="relative overflow-hidden">
            {/* الخلفية الحمراء تظهر من جهة السحب */}
            <div
                aria-hidden="true"
                className={`absolute inset-0 flex items-center bg-red-600 px-5 text-white ${dx > 0 ? 'justify-start' : 'justify-end'}`}
                style={{ opacity: dx === 0 ? 0 : 0.35 + progress * 0.65 }}
            >
                <span className="flex items-center gap-1.5 text-sm font-bold">
                    <Svg className="h-5 w-5">
                        <path d="M3 6h18M8 6V4h8v2m-9 0 1 14h8l1-14M10 11v5m4-5v5" />
                    </Svg>
                    حذف
                </span>
            </div>

            <div
                ref={rowRef}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerEnd}
                onPointerCancel={onPointerEnd}
                onClickCapture={(e) => {
                    if (swiped.current) {
                        e.preventDefault();
                        e.stopPropagation();
                        swiped.current = false;
                    }
                }}
                className="relative bg-white select-none [touch-action:pan-y] dark:bg-[#131f1a]"
                style={{
                    transform: `translateX(${dx}px)`,
                    transition: dragging ? 'none' : 'transform 0.22s ease-out, opacity 0.22s ease-out',
                    opacity: gone ? 0 : 1,
                }}
            >
                {children}
            </div>
        </div>
    );
}

function friendlyError(err) {
    if (err.response?.status >= 500) {
        return 'تعذّر تحميل الإشعارات الآن. حاول بعد قليل.';
    }
    return getErrorMessage(err);
}

function groupLabel(iso) {
    const startOf = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const days = Math.round((startOf(new Date()) - startOf(new Date(iso))) / 86400000);

    if (days <= 0) return 'اليوم';
    if (days === 1) return 'أمس';
    return 'أقدم';
}

function Svg({ children, className = 'h-5 w-5' }) {
    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={className}
            aria-hidden="true"
        >
            {children}
        </svg>
    );
}

function BellIcon() {
    return (
        <Svg>
            <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
            <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </Svg>
    );
}

function ToneIcon({ tone }) {
    if (tone === 'amber') {
        return (
            <Svg>
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
            </Svg>
        );
    }
    if (tone === 'red') {
        return (
            <Svg>
                <rect x="3" y="4" width="18" height="17" rx="2" />
                <path d="M16 2v4M8 2v4M3 10h18M10 14l4 4m0-4-4 4" />
            </Svg>
        );
    }
    if (tone === 'emerald') {
        return (
            <Svg>
                <circle cx="12" cy="12" r="9" />
                <path d="m8.5 12.5 2.5 2.5 4.5-5" />
            </Svg>
        );
    }
    return (
        <Svg>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 8h.01M11 12h1v5h1" />
        </Svg>
    );
}

function Skeleton() {
    return (
        <div className="space-y-4 p-4" aria-hidden="true">
            {[0, 1, 2].map((i) => (
                <div key={i} className="flex animate-pulse gap-3">
                    <div className="h-10 w-10 shrink-0 rounded-full bg-slate-200" />
                    <div className="flex-1 space-y-2 pt-1">
                        <div className="h-3 w-1/2 rounded bg-slate-200" />
                        <div className="h-3 w-5/6 rounded bg-slate-100" />
                    </div>
                </div>
            ))}
        </div>
    );
}

export default function NotificationBell() {
    const navigate = useNavigate();
    const { user, refreshUser } = useAuth();
    // المواطن والعون لكل منهما مسار إشعارات ووجهة خاصة
    const base = user?.role === 'citizen' ? '/citizen' : '/agent';
    const wrapperRef = useRef(null);
    const prevUnread = useRef(0);

    const [open, setOpen] = useState(false);
    const [tab, setTab] = useState('all');
    const [items, setItems] = useState([]);
    // إشعارات حُذفت من الواجهة وطلب حذفها ما زال جاريًا: لا تُعيدها قائمة وصلت في الأثناء
    const [deleting] = useState(() => new Set()); // مجموعة ثابتة طوال عمر المكوّن
    const [unread, setUnread] = useState(0);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [ringing, setRinging] = useState(false);

    const load = useCallback(async () => {
        try {
            const { data } = await api.get(`${base}/notifications`);
            const pending = deleting;
            const stale = data.data.filter((n) => pending.has(n.id));
            setItems(stale.length ? data.data.filter((n) => !pending.has(n.id)) : data.data);
            setUnread(Math.max(0, data.unread_count - stale.filter((n) => !n.is_read).length));
            setTotal(Math.max(0, data.meta.total - stale.length));
            setError('');
        } catch (err) {
            setError(friendlyError(err));
        } finally {
            setLoading(false);
        }
    }, [base, deleting]);

    useOnSync(load); // إشعار وصل أو قُرئ على جهاز آخر

    // تحديث دوري (والتبويب ظاهر فقط) + عند العودة إليه
    useEffect(() => {
        let active = true;
        Promise.resolve().then(() => {
            if (active) load();
        });

        const timer = setInterval(() => {
            if (document.visibilityState === 'visible') {
                load();
            }
        }, POLL_MS);

        function handleVisibility() {
            if (document.visibilityState === 'visible') {
                load();
            }
        }
        document.addEventListener('visibilitychange', handleVisibility);

        return () => {
            active = false;
            clearInterval(timer);
            document.removeEventListener('visibilitychange', handleVisibility);
        };
    }, [load]);

    // اهتزاز الجرس عند وصول إشعار جديد
    useEffect(() => {
        if (unread > prevUnread.current) {
            prevUnread.current = unread;
            setRinging(true);
            const timer = setTimeout(() => setRinging(false), 1300);
            return () => clearTimeout(timer);
        }

        prevUnread.current = unread;
        return undefined;
    }, [unread]);

    // الإغلاق بالنقر خارج القائمة أو بزر Esc
    useEffect(() => {
        if (!open) {
            return undefined;
        }

        function handleClick(e) {
            if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
                setOpen(false);
            }
        }
        function handleKey(e) {
            if (e.key === 'Escape') {
                setOpen(false);
            }
        }

        document.addEventListener('mousedown', handleClick);
        document.addEventListener('keydown', handleKey);

        return () => {
            document.removeEventListener('mousedown', handleClick);
            document.removeEventListener('keydown', handleKey);
        };
    }, [open]);

    const groups = useMemo(() => {
        const source = tab === 'unread' ? items.filter((n) => !n.is_read) : items;
        const list = [];

        source.forEach((item) => {
            const label = groupLabel(item.created_at);
            const last = list[list.length - 1];

            if (last && last.label === label) {
                last.items.push(item);
            } else {
                list.push({ label, items: [item] });
            }
        });

        return list;
    }, [items, tab]);

    function toggle() {
        if (!open) {
            load();
        }
        setOpen((current) => !current);
    }

    async function handleItemClick(item) {
        setOpen(false);
        // العون: يفتح ملف المواطن مباشرة من الإشعار
        const dossierId = item.data?.dossier_id;
        navigate(base === '/agent' && dossierId ? `/agent?dossier=${dossierId}` : base);

        if (item.is_read) {
            return;
        }

        // نحدّث الواجهة فورًا ثم نؤكد مع الخادم
        setItems((current) => current.map((n) => (n.id === item.id ? { ...n, is_read: true } : n)));
        setUnread((current) => Math.max(0, current - 1));

        try {
            await api.post(`${base}/notifications/${item.id}/read`);
        } catch {
            load();
        }
    }

    async function cancelFromReminder(e, item) {
        e.stopPropagation();
        const url = item.data?.cancel_url;
        if (!url) return;

        // التذكير يصل قبل الموعد بـ 24 ساعة أو أقل: إلغاء موعد إيداع من هنا يُسجَّل إنذارًا
        const ok = window.confirm(
            'إلغاء الموعد الآن يأتي قبل أقل من 24 ساعة من وقته، فيُسجَّل عليك إنذار (إن كان موعد إيداع) ويُحذف الملف.\n\nيمكنك بدلًا من ذلك تأجيله من «فضائي» بلا إنذار.\n\nهل تريد الإلغاء؟'
        );
        if (!ok) return;

        try {
            await api.post(url);
            refreshUser?.().catch(() => {});
            await api.post(`${base}/notifications/${item.id}/read`).catch(() => {});
            await load();
            setOpen(false);
            navigate(base);
        } catch (err) {
            setError(friendlyError(err));
        }
    }

    async function markAll() {
        try {
            await api.post(`${base}/notifications/read-all`);
            setItems((current) => current.map((n) => ({ ...n, is_read: true })));
            setUnread(0);
        } catch (err) {
            setError(friendlyError(err));
        }
    }

    async function removeItem(item) {
        // حذف فوري من الواجهة ثم تأكيد مع الخادم
        setItems((current) => current.filter((n) => n.id !== item.id));
        setTotal((current) => Math.max(0, current - 1));
        if (!item.is_read) {
            setUnread((current) => Math.max(0, current - 1));
        }

        deleting.add(item.id);
        try {
            await api.delete(`${base}/notifications/${item.id}`);
        } catch {
            deleting.delete(item.id);
            load();
            return;
        }
        // قائمة كانت في الطريق قبل الحذف قد تصل بعده بقليل
        setTimeout(() => deleting.delete(item.id), 15000);
    }

    async function removeRead() {
        try {
            await api.delete(`${base}/notifications/read`);
            await load();
        } catch (err) {
            setError(friendlyError(err));
        }
    }

    const hasRead = items.some((n) => n.is_read);

    const tabClass = (name) =>
        `rounded-full px-3 py-1 text-xs font-semibold transition ${tab === name ? 'bg-emerald-700 text-white' : 'text-slate-600 hover:bg-slate-100'
        }`;

    return (
        <div ref={wrapperRef} className="relative">
            <button
                type="button"
                onClick={toggle}
                aria-label={unread > 0 ? `الإشعارات، ${unread} غير مقروء` : 'الإشعارات'}
                aria-expanded={open}
                className={`relative flex h-10 w-10 items-center justify-center rounded-full border transition ${open
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-300 hover:text-emerald-700'
                    }`}
            >
                <span className={ringing ? 'bell-ring inline-flex' : 'inline-flex'}>
                    <BellIcon />
                </span>

                {unread > 0 && (
                    <span className="absolute -left-1 -top-1 flex h-5 min-w-[1.25rem] items-center justify-center">
                        <span className="absolute inset-0 animate-ping rounded-full bg-red-400 opacity-60 motion-reduce:hidden" />
                        <span className="relative flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-red-600 px-1 text-xs font-bold leading-none text-white">
                            {unread > 9 ? '9+' : unread}
                        </span>
                    </span>
                )}
            </button>

            {open && (
                <div className="fixed inset-x-3 top-16 z-40 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl sm:absolute sm:inset-x-auto sm:left-0 sm:top-full sm:mt-3 sm:w-[24rem]">
                    <div className="space-y-3 border-b border-slate-100 px-4 py-3">
                        <div className="flex items-center justify-between">
                            <h2 className="font-bold">الإشعارات</h2>
                            {unread > 0 && (
                                <button
                                    type="button"
                                    onClick={markAll}
                                    className="text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                                >
                                    تعليم الكل كمقروء
                                </button>
                            )}
                            {unread === 0 && hasRead && (
                                <button
                                    type="button"
                                    onClick={removeRead}
                                    className="text-xs font-semibold text-red-600 hover:text-red-700"
                                >
                                    حذف المقروءة
                                </button>
                            )}
                        </div>

                        <div className="flex gap-1">
                            <button type="button" className={tabClass('all')} onClick={() => setTab('all')}>
                                الكل
                            </button>
                            <button type="button" className={tabClass('unread')} onClick={() => setTab('unread')}>
                                غير المقروء{unread > 0 ? ` (${unread})` : ''}
                            </button>
                        </div>
                    </div>

                    <div className="max-h-[26rem] overflow-y-auto">
                        {loading && <Skeleton />}

                        {!loading && error && (
                            <div className="space-y-3 p-4 text-center">
                                <p className="text-sm text-red-700">{error}</p>
                                <button type="button" className="btn-secondary" onClick={load}>
                                    إعادة المحاولة
                                </button>
                            </div>
                        )}

                        {!loading && !error && groups.length === 0 && (
                            <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
                                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                                    <Svg className="h-7 w-7">
                                        <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                                        <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0M9 11.5l2 2 4-4" />
                                    </Svg>
                                </span>
                                <p className="font-semibold">
                                    {tab === 'unread' ? 'لا توجد إشعارات غير مقروءة' : 'لا توجد إشعارات بعد'}
                                </p>
                                <p className="text-xs text-slate-500">سنخبرك هنا بكل جديد يخص مواعيدك وملفاتك.</p>
                            </div>
                        )}

                        {!loading &&
                            !error &&
                            groups.map((group) => (
                                <section key={group.label}>
                                    <h3 className="sticky top-0 bg-slate-50 px-4 py-1.5 text-xs font-semibold text-slate-500">
                                        {group.label}
                                    </h3>
                                    <ul>
                                        {group.items.map((item) => {
                                            const tone = toneOf(item.type);

                                            return (
                                                <li key={item.id} className="relative border-b border-slate-100 last:border-b-0">
                                                    <SwipeToDelete onDelete={() => removeItem(item)}>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleItemClick(item)}
                                                        className={`flex w-full items-start gap-3 px-4 py-3 text-right transition hover:bg-slate-50 ${item.is_read ? '' : 'bg-emerald-50/50'
                                                            }`}
                                                    >
                                                        <span
                                                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${TONES[tone]}`}
                                                        >
                                                            <ToneIcon tone={tone} />
                                                        </span>

                                                        <span className="min-w-0 flex-1">
                                                            <span className="flex items-start justify-between gap-2">
                                                                <span
                                                                    className={`text-sm ${item.is_read ? 'font-medium' : 'font-bold'}`}
                                                                >
                                                                    {item.title}
                                                                </span>
                                                                {!item.is_read && (
                                                                    <span
                                                                        className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-emerald-600"
                                                                        aria-label="غير مقروء"
                                                                    />
                                                                )}
                                                            </span>
                                                            <span className="mt-0.5 block text-sm text-slate-600">
                                                                {item.message}
                                                            </span>
                                                            <span className="mt-1 block text-xs text-slate-500">
                                                                {timeAgo(item.created_at)}
                                                            </span>
                                                            {item.data?.cancel_url && (
                                                                <span className="mt-2 block">
                                                                    <span
                                                                        role="button"
                                                                        tabIndex={0}
                                                                        onClick={(e) => cancelFromReminder(e, item)}
                                                                        onKeyDown={(e) => {
                                                                            if (e.key === 'Enter' || e.key === ' ') {
                                                                                cancelFromReminder(e, item);
                                                                            }
                                                                        }}
                                                                        className="inline-flex items-center rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 transition hover:bg-red-100"
                                                                    >
                                                                        إلغاء الموعد بضغطة واحدة
                                                                    </span>
                                                                </span>
                                                            )}
                                                        </span>
                                                    </button>

                                                    <button
                                                        type="button"
                                                        onClick={() => removeItem(item)}
                                                        aria-label="حذف الإشعار"
                                                        title="حذف الإشعار"
                                                        className="absolute bottom-2 left-3 hidden h-7 w-7 items-center justify-center rounded-full text-slate-500 transition hover:bg-red-50 hover:text-red-600 sm:flex"
                                                    >
                                                        <Svg className="h-4 w-4">
                                                            <path d="M3 6h18M8 6V4h8v2m-9 0 1 14h8l1-14M10 11v5m4-5v5" />
                                                        </Svg>
                                                    </button>
                                                    </SwipeToDelete>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                </section>
                            ))}

                        {!loading && !error && items.length > 0 && (
                            <p className="border-t border-slate-100 px-3 pt-2 text-center text-[11px] text-slate-400 sm:hidden">
                                اسحب الإشعار يمينًا أو يسارًا لحذفه.
                            </p>
                        )}

                        {!loading && !error && total > items.length && (
                            <p className="border-t border-slate-100 p-3 text-center text-xs text-slate-500">
                                تُعرض أحدث {items.length} إشعارًا من أصل {total}.
                            </p>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}