import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import AgentsTab from './AgentsTab';
import CleanupTab from './CleanupTab';
import ClosedDaysTab from './ClosedDaysTab';
import SlotsTab from './SlotsTab';
import StatsTab from './StatsTab';

const TABS = [
    { id: 'stats', label: 'الإحصائيات', Component: StatsTab },
    { id: 'slots', label: 'الفترات', Component: SlotsTab },
    { id: 'closed', label: 'الأيام المغلقة', Component: ClosedDaysTab },
    { id: 'agents', label: 'الأعوان', Component: AgentsTab },
    { id: 'cleanup', label: 'التنظيف', Component: CleanupTab },
];

export default function AdminDashboard() {
    const { user } = useAuth();
    const [params, setParams] = useSearchParams();

    const active = TABS.find((tab) => tab.id === params.get('tab')) || TABS[0];
    const ActiveTab = active.Component;

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold">لوحة المدير</h1>
                    <p className="text-sm text-slate-500">
                        مرحبًا {user.first_name} {user.last_name}
                    </p>
                </div>
                <Link to="/agent" className="btn-secondary">
                    فضاء العون
                </Link>
            </div>

            <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-slate-200">
                {TABS.map((tab) => {
                    const selected = tab.id === active.id;

                    return (
                        <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={selected}
                            onClick={() => setParams({ tab: tab.id })}
                            className={`shrink-0 border-b-2 px-4 py-2.5 text-sm font-semibold transition ${selected
                                ? 'border-emerald-700 text-emerald-800'
                                : 'border-transparent text-slate-500 hover:text-slate-800'
                                }`}
                        >
                            {tab.label}
                        </button>
                    );
                })}
            </div>

            <ActiveTab />
        </div>
    );
}