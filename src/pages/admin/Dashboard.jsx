import { useLayoutEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { gsap } from 'gsap';
import { reducedMotion, useStagger } from '../../utils/motion';
import { useAuth } from '../../context/useAuth';
import AgentsTab from './AgentsTab';
import ClosedDaysTab from './ClosedDaysTab';
import SlotsTab from './SlotsTab';
import StatsTab from './StatsTab';

const TABS = [
    { id: 'stats', label: 'الإحصائيات', Component: StatsTab },
    { id: 'slots', label: 'الفترات', Component: SlotsTab },
    { id: 'closed', label: 'الأيام المغلقة', Component: ClosedDaysTab },
    { id: 'agents', label: 'الأعوان', Component: AgentsTab },
];

export default function AdminDashboard() {
    const { user } = useAuth();
    const [params, setParams] = useSearchParams();

    const active = TABS.find((tab) => tab.id === params.get('tab')) || TABS[0];
    const ActiveTab = active.Component;

    const listRef = useRef(null);
    const barRef = useRef(null);
    const contentRef = useRef(null);

    useLayoutEffect(() => {
        const el = listRef.current?.querySelector('[aria-selected="true"]');
        if (!el || !barRef.current) return;
        gsap.to(barRef.current, {
            x: el.offsetLeft,
            width: el.offsetWidth,
            duration: reducedMotion() ? 0 : 0.4,
            ease: 'power3.out',
            overwrite: 'auto',
        });
        el.scrollIntoView?.({ inline: 'nearest', block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
    }, [active.id]);

    useStagger(contentRef, ':scope > div > *', [active.id], { y: 12, stagger: 0.05 });

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold">لوحة المدير</h1>
                    <p className="text-sm text-slate-500">
                        مرحبًا {user.first_name} {user.last_name}
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Link to="/admin/activity" className="btn-secondary">
                        سجل النشاط
                    </Link>
                    <Link to="/agent" className="btn-secondary">
                        فضاء العون
                    </Link>
                </div>
            </div>

            <div ref={listRef} role="tablist" className="tab-scroll relative flex gap-1 overflow-x-auto border-b border-slate-200">
                <span
                    ref={barRef}
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-0 left-0 h-0.5 rounded-full bg-emerald-700 dark:bg-emerald-400"
                />
                {TABS.map((tab) => {
                    const selected = tab.id === active.id;

                    return (
                        <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={selected}
                            onClick={() => setParams({ tab: tab.id })}
                            className={`shrink-0 px-4 py-2.5 text-sm font-semibold transition-colors ${selected
                                ? 'text-emerald-800 dark:text-emerald-300'
                                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                                }`}
                        >
                            {tab.label}
                        </button>
                    );
                })}
            </div>

            <div ref={contentRef}>
                <ActiveTab />
            </div>
        </div>
    );
}