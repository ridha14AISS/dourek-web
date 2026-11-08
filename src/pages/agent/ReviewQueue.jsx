import { useCallback, useEffect, useState } from 'react';
import api, { getErrorMessage } from '../../services/api';
import { formatDate } from '../../utils/format';
import { useDeferredEffect } from '../../utils/hooks';
import CorrectionBadge from '../../components/CorrectionBadge';
import { SkeletonRows } from '../../components/Skeleton';

const POLL_MS = 60000;

function dayInfo(iso) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const diff = Math.round((new Date(`${iso}T00:00:00`).getTime() - today) / 86400000);

  if (diff <= 0) return { text: 'اليوم', urgent: true };
  if (diff === 1) return { text: 'غدًا', urgent: true };
  return { text: formatDate(iso), urgent: false };
}

export default function ReviewQueue({ refreshKey, onOpen, onCount, countOnly = false }) {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/agent/review-queue');
      setItems(data.data);
      const n = data.meta?.total ?? data.data.length;
      setTotal(n);
      onCount?.(n);
      setError('');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useDeferredEffect(load, [load, refreshKey]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        load();
      }
    }, POLL_MS);

    return () => clearInterval(timer);
  }, [load]);

  if (countOnly) return null;

  return (
    <section className="card space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold">ملفات بانتظار المراجعة المسبقة</h2>
          <p className="text-xs text-slate-500">
            راجع وثائق المواطن قبل موعده، وأخبره إن كان ملفه ناقصًا ليصحّحه قبل أن يتنقل.
          </p>
        </div>
        {total > 0 && (
          <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
            {total}
          </span>
        )}
      </div>

      {error && <div className="alert-error">{error}</div>}
      {loading && <SkeletonRows rows={3} />}

      {!loading && !error && items.length === 0 && (
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          كل الملفات القادمة تمت مراجعتها ✓
        </p>
      )}

      {items.length > 0 && (
        <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
          {items.map((appointment) => {
            const { dossier } = appointment;
            const citizen = dossier.citizen;
            const day = dayInfo(appointment.date);

            return (
              <li key={appointment.id}>
                <button
                  type="button"
                  onClick={() => onOpen(dossier.id)}
                  className="flex w-full flex-wrap items-center gap-3 px-4 py-3 text-right transition hover:bg-slate-50"
                >
                  <span className="w-32 shrink-0 text-center text-xs">
                    <span
                      className={`block rounded-t-lg px-2 py-1 font-semibold ${
                        day.urgent ? 'bg-amber-100 text-amber-900' : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {day.text}
                      {day.urgent ? ' · عاجل' : ''}
                    </span>
                    <span dir="ltr" className="block rounded-b-lg bg-slate-50 px-2 py-1 font-semibold">
                      {appointment.start_time} - {appointment.end_time}
                    </span>
                  </span>

                  <span className="min-w-[9rem] flex-1">
                    <span className="block font-semibold">
                      {citizen.first_name} {citizen.last_name}
                    </span>
                    <span className="block text-xs text-slate-500">
                      {dossier.document_type.label} · {dossier.reason.label}
                      {dossier.is_student_priority && (
                        <span className="mr-1.5 inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                          أولوية تلميذ (BEM)
                        </span>
                      )}
                    </span>
                  </span>

                  <CorrectionBadge correction={dossier.correction} />

                  <span className="text-sm font-semibold text-emerald-700">راجع</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {total > items.length && (
        <p className="text-center text-xs text-slate-400">
          تُعرض أقرب {items.length} ملفًا من أصل {total}.
        </p>
      )}
    </section>
  );
}

