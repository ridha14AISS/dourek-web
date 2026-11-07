const COLORS = {
  pending: 'bg-slate-100 text-slate-700 border-slate-300',
  approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  needs_correction: 'bg-amber-50 text-amber-900 border-amber-300',
};

export default function ReviewBadge({ review }) {
  return (
    <span
      className={`inline-block shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold ${
        COLORS[review.value] || COLORS.pending
      }`}
    >
      {review.label}
    </span>
  );
}

