import { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../../services/api';
import { ActionSelect, ActivityLogList, Pager, PeriodFilter } from '../../components/ActivityShared';
import { initialPeriod, periodParams, rangeLabel } from '../../utils/activity';

/** «نشاطي»: يرى العون سجل عملياته هو فقط، للقراءة فقط */
export default function MyActivity() {
    const [period, setPeriod] = useState(initialPeriod);
    const [action, setAction] = useState('');
    const [page, setPage] = useState(1);
    const [state, setState] = useState({ data: null, loading: true, error: '' });

    const base = periodParams(period);
    const key = base ? JSON.stringify({ ...base, ...(action ? { action } : {}), page }) : null;

    useEffect(() => {
        if (!key) return undefined;
        let active = true;

        Promise.resolve()
            .then(() => {
                if (!active) return null;
                setState((s) => ({ ...s, loading: true, error: '' }));
                return api.get('/agent/activity', { params: JSON.parse(key) });
            })
            .then((res) => {
                if (active && res) setState({ data: res.data, loading: false, error: '' });
            })
            .catch((err) => {
                if (active) setState((s) => ({ ...s, loading: false, error: getErrorMessage(err) }));
            });

        return () => {
            active = false;
        };
    }, [key]);

    const { data, loading, error } = state;

    return (
        <section className="card space-y-4" aria-labelledby="my-activity-title">
            <div>
                <h2 id="my-activity-title" className="text-lg font-bold text-slate-900 dark:text-white">
                    نشاطي
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                    سجل عملياتك أنت فقط، كما يراه المدير. السجل للقراءة ولا يُعدَّل ولا يُحذف.
                </p>
            </div>

            <PeriodFilter
                idPrefix="mine"
                value={period}
                onChange={(next) => {
                    setPeriod(next);
                    setPage(1);
                }}
            />

            <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="w-full max-w-xs">
                    <ActionSelect
                        id="mine-action"
                        value={action}
                        actions={data?.actions}
                        onChange={(value) => {
                            setAction(value);
                            setPage(1);
                        }}
                    />
                </div>
                {data?.range && <p className="text-sm text-slate-600 dark:text-slate-400">{rangeLabel(data.range)}</p>}
            </div>

            {!base && <p className="text-sm text-red-700 dark:text-red-300">حدّد بداية الفترة ونهايتها، والبداية قبل النهاية.</p>}
            {error && <div className="alert-error">{error}</div>}

            <ActivityLogList logs={data?.data} loading={loading} showDay={data?.range?.from !== data?.range?.to} emptyText="لا توجد عمليات لك في هذه الفترة." />
            <Pager meta={data?.meta} onPage={setPage} />
        </section>
    );
}
