import { useEffect, useRef, useState } from 'react';
import api, { getErrorMessage, getFieldErrors } from '../../services/api';
import Modal from '../../components/Modal';

const ALLOWED = ['pdf', 'jpg', 'jpeg', 'png'];
const MAX_BYTES = 4 * 1024 * 1024;

function validateFile(file) {
  const ext = file.name.split('.').pop().toLowerCase();

  if (!ALLOWED.includes(ext)) {
    return 'نوع الملف غير مقبول. المسموح: pdf أو jpg أو png.';
  }
  if (file.size > MAX_BYTES) {
    return 'حجم الملف أكبر من 4 ميغابايت.';
  }
  return '';
}

function PickRow({ id, label, file, error, onPick }) {
  const ref = useRef(null);

  function handleChange(e) {
    const selected = e.target.files?.[0];
    if (selected) {
      onPick(selected);
    }
    e.target.value = '';
  }

  return (
    <div className="rounded-lg border border-slate-200 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        {file && <span className="text-xs text-emerald-700">سيُستبدل ✓</span>}
      </div>

      <input
        ref={ref}
        id={id}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png"
        className="hidden"
        onChange={handleChange}
      />

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn-secondary" onClick={() => ref.current?.click()}>
          {file ? 'تغيير الملف' : 'اختيار ملف جديد'}
        </button>
        {file && (
          <span dir="ltr" className="max-w-full truncate text-xs text-slate-500">
            {file.name}
          </span>
        )}
      </div>

      {error && <p className="field-error">{error}</p>}
    </div>
  );
}

export default function CorrectDocumentsDialog({ dossier, onClose, onDone }) {
  const [requirements, setRequirements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [files, setFiles] = useState({});
  const [fileErrors, setFileErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    api
      .get('/requirements', {
        params: { document_type: dossier.document_type.value, reason: dossier.reason.value },
      })
      .then(({ data }) => {
        if (active) setRequirements(data.data);
      })
      .catch((err) => {
        if (active) setLoadError(getErrorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [dossier.document_type.value, dossier.reason.value]);

  function pick(kind, file) {
    const problem = validateFile(file);

    if (problem) {
      setFileErrors((current) => ({ ...current, [kind]: problem }));
      return;
    }

    setFiles((current) => ({ ...current, [kind]: file }));
    setFileErrors((current) => ({ ...current, [kind]: undefined }));
  }

  async function submit() {
    if (Object.keys(files).length === 0) {
      setError('اختر وثيقة واحدة على الأقل لاستبدالها.');
      return;
    }

    setBusy(true);
    setError('');

    const formData = new FormData();
    Object.entries(files).forEach(([kind, file]) => {
      formData.append(`documents[${kind}]`, file);
    });

    try {
      await api.post(`/citizen/dossiers/${dossier.id}/documents`, formData);
      onDone('وصلت وثائقك الجديدة. سيراجعها العون وتصلك النتيجة هنا وفي الإشعارات.');
    } catch (err) {
      const fields = getFieldErrors(err);
      const mapped = {};

      Object.entries(fields).forEach(([key, message]) => {
        if (key.startsWith('documents.')) {
          mapped[key.slice('documents.'.length)] = message;
        }
      });

      setFileErrors(mapped);
      setError(getErrorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Modal title="تصحيح الوثائق" size="lg" onClose={busy ? () => {} : onClose}>
      <div className="space-y-4">
        {dossier.review.note && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            ملاحظة العون: {dossier.review.note}
          </div>
        )}

        <p className="text-sm text-slate-600">
          استبدل فقط الوثائق التي ذكر العون أنها ناقصة أو غير واضحة. يبقى موعدك كما هو، ويعود ملفك
          إلى المراجعة.
        </p>

        {error && <div className="alert-error">{error}</div>}
        {loadError && <div className="alert-error">{loadError}</div>}
        {loading && <p className="text-sm text-slate-500">جارٍ تحميل قائمة الوثائق...</p>}

        {requirements.map((item) => (
          <PickRow
            key={item.kind}
            id={`fix-${item.kind}`}
            label={item.label}
            file={files[item.kind]}
            error={fileErrors[item.kind]}
            onPick={(file) => pick(item.kind, file)}
          />
        ))}

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>
            تراجع
          </button>
          <button type="button" className="btn-primary" onClick={submit} disabled={busy || loading}>
            {busy ? 'جارٍ الإرسال...' : 'إرسال للمراجعة'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

