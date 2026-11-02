import ReviewBadge from './ReviewBadge';

const HINTS = {
  pending: 'يراجع العون وثائقك قبل موعدك. ستصلك النتيجة هنا وفي الإشعارات.',
  approved: 'راجع العون ملفك وهو مكتمل. احضر في موعدك ومعك الوثائق الأصلية.',
  needs_correction:
    'ملفك ناقص أو غير واضح. صحّح الوثائق قبل موعدك حتى لا تعود دون إنهاء ملفك.',
};

export default function ReviewNotice({ dossier, onCorrect }) {
  const review = dossier.review;
  const warn = review.value === 'needs_correction';

  return (
    <div
      className={`space-y-2 rounded-lg border p-3 text-sm ${
        warn ? 'border-amber-300 bg-amber-50' : 'border-slate-200 bg-white'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold">مراجعة الملف</span>
        <ReviewBadge review={review} />
      </div>

      <p className="text-xs text-slate-600">{HINTS[review.value]}</p>

      {warn && review.note && (
        <p className="rounded-md bg-white px-3 py-2 text-amber-900">ملاحظة العون: {review.note}</p>
      )}

      {warn && (
        <button type="button" className="btn-primary" onClick={onCorrect}>
          تصحيح الوثائق
        </button>
      )}
    </div>
  );
}

