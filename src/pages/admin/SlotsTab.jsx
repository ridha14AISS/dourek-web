import { useCallback, useEffect, useMemo, useState } from 'react';
import api, { getErrorMessage, getFieldErrors } from '../../services/api';
import ConfirmDialog from '../../components/ConfirmDialog';
import { Clock } from 'lucide-react';
import ComboBox from '../../components/ComboBox';
import FormField from '../../components/FormField';
import { addDaysIso, daysBetween, formatDate, todayIso } from '../../utils/format';

const WEEK = [
  { day: 0, label: 'الأحد' },
  { day: 1, label: 'الاثنين' },
  { day: 2, label: 'الثلاثاء' },
  { day: 3, label: 'الأربعاء' },
  { day: 4, label: 'الخميس' },
  { day: 5, label: 'الجمعة' },
  { day: 6, label: 'السبت' },
];

const MINUTES = [10, 15, 20, 30, 45, 60];
const MINUTE_OPTIONS = MINUTES.map((m) => ({
  value: m,
  label: `${m} دقيقة`,
  icon: Clock,
}));
const MAX_SPAN = 62;
const HATCH =
  'repeating-linear-gradient(45deg, #bae6fd 0, #bae6fd 3px, #e0f2fe 3px, #e0f2fe 6px)';

function toMinutes(time) {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

function estimate(form) {
  if (!form.date_from || !form.date_to || !form.start_time || !form.end_time) {
    return null;
  }

  const span = daysBetween(form.date_from, form.date_to);
  const perDay = Math.floor(
    (toMinutes(form.end_time) - toMinutes(form.start_time)) / Number(form.slot_minutes)
  );

  if (span < 0 || span > MAX_SPAN || perDay <= 0) {
    return null;
  }

  let days = 0;
  for (let i = 0; i <= span; i += 1) {
    const dayOfWeek = new Date(`${addDaysIso(form.date_from, i)}T00:00:00`).getDay();
    if (form.workdays.includes(dayOfWeek)) {
      days += 1;
    }
  }

  return { days, perDay, total: days * perDay };
}

function validateForm(form) {
  if (!form.date_from || !form.date_to) return 'حدّد تاريخ البداية والنهاية.';
  if (form.date_from < todayIso()) return 'لا يمكن توليد فترات في تاريخ فات.';
  if (form.date_to < form.date_from) return 'تاريخ النهاية قبل تاريخ البداية.';
  if (daysBetween(form.date_from, form.date_to) > MAX_SPAN) {
    return `المدى الأقصى للتوليد ${MAX_SPAN} يومًا.`;
  }
  if (!form.start_time || !form.end_time || form.end_time <= form.start_time) {
    return 'ساعة النهاية يجب أن تكون بعد ساعة البداية.';
  }
  if (!estimate(form)) return 'مدة العمل أقصر من فترة واحدة.';

  const capacity = Number(form.capacity);
  const priority = Number(form.priority_capacity || 0);

  if (!capacity || capacity < 1 || capacity > 100) return 'عدد الأماكن بين 1 و100.';
  if (!Number.isInteger(priority) || priority < 0 || priority > capacity) {
    return 'حصة التلاميذ يجب أن تكون بين 0 وعدد الأماكن الكلي.';
  }
  if (form.workdays.length === 0) return 'اختر يوم عمل واحدًا على الأقل.';
  return '';
}

/* ---------- شريط الحجوزات بلونين ---------- */

function Legend() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
      <span className="flex items-center gap-1.5">
        <span className="h-2.5 w-5 rounded-full bg-emerald-600" /> حجوزات عادية
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-2.5 w-5 rounded-full bg-sky-500" /> حجوزات التلاميذ (BEM)
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-2.5 w-5 rounded-full" style={{ backgroundImage: HATCH }} /> محجوزة للتلاميذ
        ولم تُحجز بعد
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-2.5 w-5 rounded-full bg-slate-200" /> متاحة
      </span>
    </div>
  );
}

function SlotBar({ slot }) {
  const capacity = Number(slot.capacity) || 0;
  const booked = Number(slot.booked) || 0;
  const student = Math.min(Number(slot.student_booked) || 0, booked);
  const general = Math.max(0, booked - student);
  const quota = Math.min(Number(slot.priority_capacity) || 0, capacity);
  // الأماكن المحفوظة للتلاميذ غير المحجوزة، ولا تتجاوز ما بقي من السعة
  const reserved = slot.priority_released
    ? 0
    : Math.max(0, Math.min(quota - student, capacity - booked));

  const pct = (n) => (capacity > 0 ? Math.min(100, (n / capacity) * 100) : 0);
  const full = capacity > 0 && booked >= capacity;

  return (
    <div className="min-w-[10rem] flex-1">
      <div
        role="img"
        aria-label={`${general} عادي، ${student} تلاميذ، ${reserved} محجوزة للتلاميذ، من أصل ${capacity}`}
        className="flex h-2.5 overflow-hidden rounded-full bg-slate-200"
      >
        {general > 0 && (
          <div
            className="bg-emerald-600"
            style={{ width: `${pct(general)}%` }}
            title={`حجوزات عادية: ${general}`}
          />
        )}
        {student > 0 && (
          <div
            className="bg-sky-500"
            style={{ width: `${pct(student)}%` }}
            title={`حجوزات التلاميذ: ${student}`}
          />
        )}
        {reserved > 0 && (
          <div
            style={{ width: `${pct(reserved)}%`, backgroundImage: HATCH }}
            title={`محجوزة للتلاميذ ولم تُحجز بعد: ${reserved}`}
          />
        )}
      </div>

      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500">
        <span>
          {booked} / {capacity} محجوز
        </span>
        {student > 0 && <span className="text-sky-700">منها {student} تلاميذ</span>}
        {quota > 0 && (
          <span className="text-sky-700">
            حصة التلاميذ {quota}
            {slot.priority_released ? ' (حُرّرت للجميع)' : ''}
          </span>
        )}
        {capacity === 0 && <span className="text-amber-600">مخفية عن الحجز</span>}
        {full && <span className="text-red-600">ممتلئة</span>}
      </div>
    </div>
  );
}

/* ---------- نموذج التوليد ---------- */

function GenerateForm({ onGenerated }) {
  const [form, setForm] = useState(() => ({
    date_from: todayIso(),
    date_to: addDaysIso(todayIso(), 13),
    start_time: '08:00',
    end_time: '15:00',
    slot_minutes: '30',
    capacity: '5',
    priority_capacity: '2',
    update_existing: true,
    workdays: [0, 1, 2, 3, 4],
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [notice, setNotice] = useState('');

  const preview = useMemo(() => estimate(form), [form]);
  const capacityNumber = Number(form.capacity) || 0;
  const priorityNumber = Number(form.priority_capacity) || 0;

  function setField(name, value) {
    setForm((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
    setNotice('');
  }

  function toggleDay(day) {
    setForm((current) => ({
      ...current,
      workdays: current.workdays.includes(day)
        ? current.workdays.filter((d) => d !== day)
        : [...current.workdays, day],
    }));
    setNotice('');
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    setNotice('');

    const problem = validateForm(form);
    if (problem) {
      setError(problem);
      return;
    }

    setBusy(true);
    try {
      const { data } = await api.post('/admin/slots', {
        date_from: form.date_from,
        date_to: form.date_to,
        start_time: form.start_time,
        end_time: form.end_time,
        slot_minutes: Number(form.slot_minutes),
        capacity: Number(form.capacity),
        priority_capacity: Number(form.priority_capacity || 0),
        update_existing: form.update_existing,
        skip_days: WEEK.filter((d) => !form.workdays.includes(d.day)).map((d) => d.day),
      });

      const parts = [`تم إنشاء ${data.created} فترة`];
      if (data.skipped > 0) {
        parts.push(`وتخطّي ${data.skipped} فترة موجودة مسبقًا`);
      }
      if (form.update_existing && data.updated !== undefined) {
        parts.push(`وتحديث حصة التلاميذ في ${data.updated} فترة`);
      }
      setNotice(`${parts.join('، ')}.`);
      onGenerated({ from: form.date_from, to: form.date_to });
    } catch (err) {
      const fields = getFieldErrors(err);
      setFieldErrors(fields);
      if (Object.keys(fields).length === 0) {
        setError(getErrorMessage(err));
      } else {
        setError('راجع الحقول المظلّلة بالأحمر.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="card space-y-4">
      <div>
        <h2 className="font-semibold">توليد فترات جديدة</h2>
        <p className="text-xs text-slate-500">
          تُنشأ الفترات بين الساعتين لكل يوم عمل في المدى. وما كان موجودًا بالتاريخ والساعة نفسهما لا
          يتكرر، ولا تتغير حصته إلا إذا فعّلت خيار التطبيق على الموجود أدناه.
        </p>
      </div>

      {error && <div className="alert-error">{error}</div>}
      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-2 gap-x-3 gap-y-4 sm:gap-x-4">
        <FormField id="gen-from" label="من تاريخ" error={fieldErrors.date_from}>
          <input
            id="gen-from"
            type="date"
            dir="ltr"
            className="input"
            min={todayIso()}
            value={form.date_from}
            onChange={(e) => setField('date_from', e.target.value)}
          />
        </FormField>

        <FormField id="gen-to" label="إلى تاريخ" error={fieldErrors.date_to}>
          <input
            id="gen-to"
            type="date"
            dir="ltr"
            className="input"
            min={form.date_from || todayIso()}
            value={form.date_to}
            onChange={(e) => setField('date_to', e.target.value)}
          />
        </FormField>

        <FormField id="gen-start" label="بداية العمل" error={fieldErrors.start_time}>
          <input
            id="gen-start"
            type="time"
            dir="ltr"
            className="input"
            value={form.start_time}
            onChange={(e) => setField('start_time', e.target.value)}
          />
        </FormField>

        <FormField id="gen-end" label="نهاية العمل" error={fieldErrors.end_time}>
          <input
            id="gen-end"
            type="time"
            dir="ltr"
            className="input"
            value={form.end_time}
            onChange={(e) => setField('end_time', e.target.value)}
          />
        </FormField>

        <FormField id="gen-minutes" label="مدة الفترة" error={fieldErrors.slot_minutes}>
          <ComboBox
            id="gen-minutes"
            strict
            value={form.slot_minutes}
            onChange={(v) => setField('slot_minutes', String(v))}
            options={MINUTE_OPTIONS}
            panelTitle="مدة كل فترة"
          />
        </FormField>

        <FormField id="gen-capacity" label="عدد الأماكن الكلي في كل فترة" error={fieldErrors.capacity}>
          <input
            id="gen-capacity"
            type="number"
            dir="ltr"
            min="1"
            max="100"
            className="input"
            value={form.capacity}
            onChange={(e) => setField('capacity', e.target.value)}
          />
        </FormField>

        <FormField
          id="gen-priority"
          className="col-span-2 sm:col-span-1"
          label="منها حصة مخصصة للتلاميذ (BEM)"
          hint="تتحول تلقائيًا إلى أماكن عادية قبل الموعد بـ 48 ساعة إن لم تُحجز."
          error={fieldErrors.priority_capacity}
        >
          <input
            id="gen-priority"
            type="number"
            dir="ltr"
            min="0"
            max={capacityNumber || 100}
            className="input"
            value={form.priority_capacity}
            onChange={(e) => setField('priority_capacity', e.target.value)}
          />
        </FormField>
      </div>

      <fieldset>
        <legend className="label">أيام العمل</legend>
        <div className="flex flex-wrap gap-2">
          {WEEK.map(({ day, label }) => {
            const checked = form.workdays.includes(day);

            return (
              <label
                key={day}
                className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  checked
                    ? 'border-emerald-700 bg-emerald-700 text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                }`}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={checked}
                  onChange={() => toggleDay(day)}
                />
                {label}
              </label>
            );
          })}
        </div>
      </fieldset>

      <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-200 p-3 text-sm">
        <input
          type="checkbox"
          className="mt-1"
          checked={form.update_existing}
          onChange={(e) => setField('update_existing', e.target.checked)}
        />
        <span>
          <span className="font-medium">تطبيق حصة التلاميذ على الفترات الموجودة في هذا المدى</span>
          <span className="block text-xs text-slate-500">
            الفترات الموجودة مسبقًا لا تُنشأ من جديد، فبدون هذا الخيار تبقى حصتها كما هي. لا يُلغى أي
            حجز قائم، ويُغيَّر ما يراه المواطنون للحجوزات القادمة فقط.
          </span>
        </span>
      </label>

      {preview && (
        <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
          سيُنشأ حتى <strong>{preview.total}</strong> فترة ({preview.days} يوم عمل × {preview.perDay}{' '}
          فترة يوميًا). في كل فترة:{' '}
          <strong>{Math.max(0, capacityNumber - priorityNumber)}</strong> مكانًا للجميع و
          <strong> {priorityNumber}</strong> للتلاميذ.
        </p>
      )}

      <button type="submit" className="btn-primary" disabled={busy}>
        {busy ? 'جارٍ التوليد...' : 'توليد الفترات'}
      </button>
    </form>
  );
}

/* ---------- صف فترة ---------- */

function SlotRow({ slot, onChanged }) {
  const [editing, setEditing] = useState(false);
  const [capValue, setCapValue] = useState(String(slot.capacity));
  const [priValue, setPriValue] = useState(String(slot.priority_capacity ?? 0));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);

  async function save() {
    const capacity = Number(capValue);
    const priority = Number(priValue || 0);

    if (!Number.isInteger(capacity) || capacity < 0 || capacity > 100) {
      setError('عدد الأماكن الكلي بين 0 و100.');
      return;
    }
    if (!Number.isInteger(priority) || priority < 0 || priority > capacity) {
      setError('حصة التلاميذ بين 0 وعدد الأماكن الكلي.');
      return;
    }

    setBusy(true);
    setError('');

    try {
      await api.patch(`/admin/slots/${slot.id}`, { capacity, priority_capacity: priority });
      setEditing(false);
      onChanged();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    try {
      await api.delete(`/admin/slots/${slot.id}`);
    } catch (err) {
      throw new Error(getErrorMessage(err), { cause: err });
    }
    setDeleting(false);
    onChanged();
  }

  return (
    <li className="space-y-2 px-4 py-3">
      <div className="flex flex-wrap items-center gap-3">
        <span
          dir="ltr"
          className="w-28 shrink-0 rounded-lg bg-slate-100 px-2 py-1 text-center text-sm font-semibold"
        >
          {slot.start_time} - {slot.end_time}
        </span>

        <SlotBar slot={slot} />

        {!editing ? (
          <div className="flex gap-2">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setCapValue(String(slot.capacity));
                setPriValue(String(slot.priority_capacity ?? 0));
                setError('');
                setEditing(true);
              }}
            >
              تعديل الأماكن
            </button>
            <button
              type="button"
              className="inline-flex items-center justify-center rounded-lg border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50"
              onClick={() => setDeleting(true)}
            >
              حذف
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-end gap-2">
            <label className="text-xs text-slate-600">
              الكل
              <input
                type="number"
                dir="ltr"
                min="0"
                max="100"
                className="input mt-1 w-20"
                value={capValue}
                onChange={(e) => setCapValue(e.target.value)}
              />
            </label>
            <label className="text-xs text-slate-600">
              للتلاميذ
              <input
                type="number"
                dir="ltr"
                min="0"
                max="100"
                className="input mt-1 w-20"
                value={priValue}
                onChange={(e) => setPriValue(e.target.value)}
              />
            </label>
            <button type="button" className="btn-primary" onClick={save} disabled={busy}>
              {busy ? '...' : 'حفظ'}
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setEditing(false);
                setError('');
              }}
              disabled={busy}
            >
              تراجع
            </button>
          </div>
        )}
      </div>

      {error && <p className="field-error">{error}</p>}

      {deleting && (
        <ConfirmDialog
          title="حذف الفترة"
          confirmLabel="حذف الفترة"
          danger
          onConfirm={remove}
          onClose={() => setDeleting(false)}
        >
          هل تريد حذف فترة{' '}
          <span dir="ltr">
            {slot.start_time} - {slot.end_time}
          </span>{' '}
          ليوم {formatDate(slot.date)}؟ لا يمكن حذف فترة لها مواعيد مسجّلة، وفي تلك الحالة قلّل أماكنها
          أو أغلق اليوم.
        </ConfirmDialog>
      )}
    </li>
  );
}

/* ---------- يوم ---------- */

function DayGroup({ date, slots, defaultOpen, onChanged }) {
  const [open, setOpen] = useState(defaultOpen);
  const booked = slots.reduce((sum, s) => sum + (Number(s.booked) || 0), 0);
  const students = slots.reduce((sum, s) => sum + (Number(s.student_booked) || 0), 0);
  const capacity = slots.reduce((sum, s) => sum + (Number(s.capacity) || 0), 0);
  const closed = slots.some((s) => s.is_closed);

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3 text-right hover:bg-slate-50"
      >
        <span className="flex items-center gap-2">
          <span className="font-semibold">{formatDate(date)}</span>
          {closed && (
            <span className="rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">
              مغلق
            </span>
          )}
        </span>
        <span className="text-xs text-slate-500">
          {slots.length} فترة · {booked} / {capacity} محجوز
          {students > 0 ? ` (منها ${students} تلاميذ)` : ''}
        </span>
      </button>

      {open && (
        <ul className="divide-y divide-slate-100 border-t border-slate-100">
          {slots.map((slot) => (
            <SlotRow key={slot.id} slot={slot} onChanged={onChanged} />
          ))}
        </ul>
      )}
    </section>
  );
}

/* ---------- التبويب ---------- */

export default function SlotsTab() {
  const [from, setFrom] = useState(todayIso);
  const [to, setTo] = useState(() => addDaysIso(todayIso(), 13));
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const rangeError =
    !from || !to
      ? 'حدّد المدى.'
      : to < from
      ? 'تاريخ النهاية قبل البداية.'
      : daysBetween(from, to) > MAX_SPAN
      ? `المدى الأقصى للعرض ${MAX_SPAN} يومًا.`
      : '';

  const load = useCallback(
    async (silent = false) => {
      if (rangeError) {
        return;
      }
      if (!silent) {
        setLoading(true);
      }

      try {
        const { data } = await api.get('/admin/slots', { params: { from, to } });
        setSlots(data.data);
        setError('');
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [from, to, rangeError]
  );

  // تأجيل الاستدعاء إلى microtask: لا setState متزامن داخل الـeffect، والتنظيف يمنع الجلب المزدوج في StrictMode
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) load();
    });
    return () => {
      active = false;
    };
  }, [load]);

  const days = useMemo(() => {
    const map = new Map();
    slots.forEach((slot) => {
      if (!map.has(slot.date)) map.set(slot.date, []);
      map.get(slot.date).push(slot);
    });
    return Array.from(map, ([date, items]) => ({ date, items }));
  }, [slots]);

  function handleGenerated(range) {
    // نعرض المدى الذي وُلّدت فيه الفترات
    setFrom(range.from);
    setTo(range.to);
    load(true);
  }

  return (
    <div className="space-y-6">
      <GenerateForm onGenerated={handleGenerated} />

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-semibold">الفترات الحالية</h2>
          <div className="grid w-full grid-cols-2 items-end gap-2 sm:flex sm:w-auto sm:flex-wrap">
            <div className="min-w-0">
              <label htmlFor="slots-from" className="label">
                من
              </label>
              <input
                id="slots-from"
                type="date"
                dir="ltr"
                className="input"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              />
            </div>
            <div className="min-w-0">
              <label htmlFor="slots-to" className="label">
                إلى
              </label>
              <input
                id="slots-to"
                type="date"
                dir="ltr"
                className="input"
                value={to}
                min={from}
                onChange={(e) => setTo(e.target.value)}
              />
            </div>
            <button type="button" className="btn-secondary col-span-2 sm:col-span-1" onClick={() => load()}>
              تحديث
            </button>
          </div>
        </div>

        <Legend />

        {rangeError && <div className="alert-error">{rangeError}</div>}
        {error && <div className="alert-error">{error}</div>}
        {loading && !rangeError && <p className="text-sm text-slate-500">جارٍ تحميل الفترات...</p>}

        {!loading && !error && !rangeError && days.length === 0 && (
          <div className="card text-center text-slate-500">لا توجد فترات في هذا المدى.</div>
        )}

        <div className="space-y-3">
          {days.map((day, index) => (
            <DayGroup
              key={day.date}
              date={day.date}
              slots={day.items}
              defaultOpen={index === 0}
              onChanged={() => load(true)}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
