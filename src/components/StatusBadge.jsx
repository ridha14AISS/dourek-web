const COLORS = {
    waiting: 'bg-amber-50 text-amber-800 border-amber-200',
    received: 'bg-sky-50 text-sky-800 border-sky-200',
    processing: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    ready: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    delivered: 'bg-teal-50 text-teal-800 border-teal-200',
    rejected: 'bg-red-50 text-red-800 border-red-200',
    absent: 'bg-slate-100 text-slate-700 border-slate-300',
    cancelled: 'bg-slate-100 text-slate-600 border-slate-300',
};

export default function StatusBadge({ status }) {
    const color = COLORS[status.value] || COLORS.cancelled;

    return (
        <span
            className={`inline-block shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold ${color}`}
        >
            {status.label}
        </span>
    );
}
