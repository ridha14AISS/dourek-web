import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Download, Info } from 'lucide-react';
import api, { downloadFile, getErrorMessage } from '../../services/api';
import { SkeletonRows } from '../../components/Skeleton';
import { ActionSelect, ActivityLogList, Pager, PeriodFilter } from '../../components/ActivityShared';
import { initialPeriod, periodParams, rangeLabel } from '../../utils/activity';

const COLUMNS = [
    { key: 'reviewed', label: 'ملفات راجعها' },
    { key: 'approved', label: 'قبلها' },
    { key: 'corrections', label: 'طلب تصحيحها' },
    { key: 'rejected', label: 'رفضها نهائيًا' },
    { key: 'ready', label: 'جاهزة للاستلام' },
    { key: 'checked_in', label: 'استقبلهم' },
];

const percent = (rate) => (rate === null || rate === undefined ? '—' : `${Math.round(rate * 1000) / 10}%`);

/** طلب بيانات مع إلغاء النتيجة إذا تغيّرت المعاملات قبل وصولها */
function useFetch(path, params, enabled = true) {
    const [state, setState] = useState({ data: null, loading: true, error: '' });
    const key = enabled && params ? JSON.stringify(params) : null;

    useEffect(() => {
        if (!key) return undefined;
        let active = true;

        Promise.resolve()
            .then(() => {
                if (!active) return null;
                setState((s) => ({ ...s, loading: true, error: '' }));
                return api.get(path, { params: JSON.parse(key) });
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
    }, [path, key]);

    return state;
}

/** تنبيهات بعبارات محايدة: تدعو إلى النظر، لا تحكم */
function Alerts({ alerts, config, onOpenActor }) {
    if (!alerts?.length) return null;

    const text = (a) => {
        if (a.type === 'rejection_rate') {
            return (
                <>
                    <button type="button" className="font-semibold underline-offset-2 hover:underline" onClick={() => onOpenActor(a.actor_id)}>
                        {a.name}
                    </button>
                    : نسبة الرفض النهائي {percent(a.rate)} (المرفوض {a.rejected} من مجموع {a.decisions})، والعتبة {percent(config.rejection_rate)}.
                </>
            );
        }
        if (a.type === 'status_changes') {
            return (
                <>
                    الملف{' '}
                    <span dir="ltr" className="font-mono text-xs">
                        {a.receipt || `#${a.dossier_id}`}
                    </span>{' '}
                    تغيّرت حالته في هذه الفترة، وعدد التغييرات: {a.changes}.
                </>
            );
        }
        return (
            <>
                <button type="button" className="font-semibold underline-offset-2 hover:underline" onClick={() => onOpenActor(a.actor_id)}>
                    {a.name}
                </button>
                : عدد العمليات خارج ساعات العمل ({config.working_hours.start} – {config.working_hours.end}): {a.count}.
            </>
        );
    };

    return (
        <section aria-labelledby="alerts-title" className="rounded-2xl border border-slate-300 bg-slate-50 p-4 dark:border-white/15 dark:bg-white/5">
            <h2 id="alerts-title" className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <Info className="h-4 w-4" aria-hidden="true" />
                يستحق المراجعة
            </h2>
            <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                {alerts.map((a, i) => (
                    <li key={`${a.type}-${a.actor_id ?? a.dossier_id}-${i}`} className="flex gap-2">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" aria-hidden="true" />
                        <span>{text(a)}</span>
                    </li>
                ))}
            </ul>
        </section>
    );
}

/** أ) جدول الملخص: صف لكل عون، مرتب أبجديًا، بلا ترتيب «أفضل/أسوأ» ولا ألوان للأعداد */
function SummaryTable({ rows, onOpen }) {
    return (
        <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-sm">
                <caption className="sr-only">ملخص عمليات كل عون في الفترة المختارة</caption>
                <thead>
                    <tr className="border-b border-slate-300 text-slate-600 dark:border-white/15 dark:text-slate-400">
                        <th scope="col" className="py-2.5 pe-3 text-start font-semibold">
                            العون
                        </th>
                        {COLUMNS.map((c) => (
                            <th key={c.key} scope="col" className="px-2 py-2.5 text-center font-semibold">
                                {c.label}
                            </th>
                        ))}
                        <th scope="col" className="px-2 py-2.5 text-center font-semibold">
                            نسبة طلبات التصحيح
                        </th>
                        <th scope="col" className="px-2 py-2.5 text-center font-semibold">
                            نسبة الرفض
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {rows.map((row) => (
                        <tr key={row.actor_id} className="border-b border-slate-200 dark:border-white/10">
                            <th scope="row" className="py-2.5 pe-3 text-start font-normal">
                                <button
                                    type="button"
                                    onClick={() => onOpen(row.actor_id)}
                                    className="inline-flex min-h-10 items-center gap-2 rounded-lg font-semibold text-emerald-800 underline-offset-2 hover:underline dark:text-emerald-300"
                                >
                                    {row.name}
                                </button>
                                {row.role === 'admin' && <span className="ms-2 rounded-full bg-slate-200 px-2 py-0.5 text-xs text-slate-700 dark:bg-white/10 dark:text-slate-300">مدير</span>}
                                {!row.is_active && <span className="ms-2 rounded-full bg-slate-200 px-2 py-0.5 text-xs text-slate-700 dark:bg-white/10 dark:text-slate-300">موقوف</span>}
                            </th>
                            {COLUMNS.map((c) => (
                                <td key={c.key} className="px-2 py-2.5 text-center tabular-nums text-slate-900 dark:text-white">
                                    {row[c.key]}
                                </td>
                            ))}
                            <td className="px-2 py-2.5 text-center tabular-nums text-slate-900 dark:text-white">{percent(row.correction_rate)}</td>
                            <td className="px-2 py-2.5 text-center tabular-nums text-slate-900 dark:text-white">{percent(row.rejection_rate)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

/** ب) السجل المفصّل لعون واحد أو لأعمال المدير */
function Detail({ title, baseParams, filter, actions, onBack }) {
    const [action, setAction] = useState('');
    const [page, setPage] = useState(1);
    const [exporting, setExporting] = useState(false);
    const [exportError, setExportError] = useState('');

    const params = baseParams ? { ...baseParams, ...filter, ...(action ? { action } : {}), page } : null;
    const { data, loading, error } = useFetch('/admin/activity/logs', params);

    async function exportLogs() {
        setExporting(true);
        setExportError('');
        try {
            await downloadFile('/admin/activity/export', { ...baseParams, ...filter, ...(action ? { action } : {}), scope: 'logs' }, 'dourek-activity-logs.xlsx');
        } catch (err) {
            setExportError(getErrorMessage(err));
        } finally {
            setExporting(false);
        }
    }

    return (
        <section className="card space-y-4" aria-labelledby="detail-title">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <button type="button" onClick={onBack} className="btn-secondary mb-3 !border-emerald-700/40 !bg-emerald-50 !text-emerald-900 hover:!bg-emerald-100 dark:!border-emerald-400/30 dark:!bg-emerald-500/15 dark:!text-emerald-200 dark:hover:!bg-emerald-500/25">
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        كل الأعوان
                    </button>
                    <h2 id="detail-title" className="text-xl font-bold text-slate-900 dark:text-white">
                        {title}
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-400">{rangeLabel(data?.range)}</p>
                </div>

                <button type="button" className="btn-secondary" onClick={exportLogs} disabled={exporting || !data?.meta?.total}>
                    <Download className="h-4 w-4" aria-hidden="true" />
                    {exporting ? 'جارٍ التصدير...' : 'تصدير إلى Excel'}
                </button>
            </div>

            <div className="max-w-xs">
                <ActionSelect
                    id="detail-action"
                    value={action}
                    actions={actions}
                    onChange={(value) => {
                        setAction(value);
                        setPage(1);
                    }}
                />
            </div>

            {(error || exportError) && <div className="alert-error">{error || exportError}</div>}

            <ActivityLogList logs={data?.data} loading={loading} showDay={data?.range?.from !== data?.range?.to} />
            <Pager meta={data?.meta} onPage={setPage} />
        </section>
    );
}

export default function AdminActivity() {
    const [period, setPeriod] = useState(initialPeriod);
    const [searchParams, setSearchParams] = useSearchParams();
    const [exporting, setExporting] = useState(false);
    const [exportError, setExportError] = useState('');

    const baseParams = periodParams(period);
    const summary = useFetch('/admin/activity/summary', baseParams);

    const actorParam = searchParams.get('actor'); // رقم عون، أو admin لأعمال المدير
    const rows = summary.data?.data || [];
    const openRow = actorParam && actorParam !== 'admin' ? rows.find((r) => String(r.actor_id) === actorParam) : null;

    const openActor = (id) => setSearchParams({ actor: String(id) });
    const closeDetail = () => setSearchParams({});

    async function exportSummary() {
        setExporting(true);
        setExportError('');
        try {
            await downloadFile('/admin/activity/export', { ...baseParams, scope: 'summary' }, 'dourek-activity-summary.xlsx');
        } catch (err) {
            setExportError(getErrorMessage(err));
        } finally {
            setExporting(false);
        }
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold">سجل نشاط الأعوان</h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400">للمتابعة والمساءلة عند الخطأ أو الشكوى. السجل للقراءة فقط ولا يُعدَّل.</p>
                </div>
                <Link to="/admin" className="btn-secondary">
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    لوحة المدير
                </Link>
            </div>

            <div className="card space-y-3">
                <PeriodFilter value={period} onChange={setPeriod} />
                {!baseParams && <p className="text-sm text-red-700 dark:text-red-300">حدّد بداية الفترة ونهايتها، والبداية قبل النهاية.</p>}
                {summary.data?.range && <p className="text-sm text-slate-600 dark:text-slate-400">{rangeLabel(summary.data.range)}</p>}
            </div>

            {(summary.error || exportError) && <div className="alert-error">{summary.error || exportError}</div>}

            {actorParam ? (
                <Detail
                    key={`${actorParam}|${JSON.stringify(baseParams)}`}
                    title={actorParam === 'admin' ? 'أعمال المدير' : openRow?.name || 'سجل العون'}
                    baseParams={baseParams}
                    filter={actorParam === 'admin' ? { actor_role: 'admin' } : { actor_id: actorParam }}
                    actions={summary.data?.actions}
                    onBack={closeDetail}
                />
            ) : (
                <>
                    <Alerts alerts={summary.data?.alerts} config={summary.data?.config} onOpenActor={openActor} />

                    <section className="card space-y-4" aria-labelledby="summary-title">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <h2 id="summary-title" className="text-lg font-bold text-slate-900 dark:text-white">
                                الملخص
                            </h2>
                            <div className="flex flex-wrap gap-2">
                                <button type="button" className="btn-secondary" onClick={() => setSearchParams({ actor: 'admin' })}>
                                    أعمال المدير
                                </button>
                                <button type="button" className="btn-secondary" onClick={exportSummary} disabled={exporting || !rows.length}>
                                    <Download className="h-4 w-4" aria-hidden="true" />
                                    {exporting ? 'جارٍ التصدير...' : 'تصدير الملخص إلى Excel'}
                                </button>
                            </div>
                        </div>

                        {summary.loading && !summary.data ? (
                            <SkeletonRows rows={4} />
                        ) : rows.length ? (
                            <div className={summary.loading ? 'opacity-60' : ''} aria-busy={summary.loading}>
                                <SummaryTable rows={rows} onOpen={openActor} />
                            </div>
                        ) : (
                            <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">لا يوجد أعوان بعد.</p>
                        )}

                        <p className="text-xs text-slate-500 sm:hidden dark:text-slate-400">اسحب الجدول أفقيًا لرؤية بقية الأعمدة.</p>

                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            اضغط على اسم العون لفتح سجله المفصّل. «راجعها» = قبلها + طلب تصحيحها. نسبة الرفض = المرفوض ÷ (المرفوض + الجاهز للاستلام). العمليات
                            الآلية (الغياب والتذكيرات) لا تُحسب لأي عون.
                        </p>
                    </section>
                </>
            )}
        </div>
    );
}
