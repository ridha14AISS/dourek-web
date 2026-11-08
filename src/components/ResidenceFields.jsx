import { useEffect, useMemo, useState } from 'react';
import api, { getErrorMessage, getFieldErrors } from '../services/api';
import ComboBox from './ComboBox';
import FormField from './FormField';
import wilayas from '../data/dz/wilayas.json';
import { MapPin } from 'lucide-react';
import { describeResidence } from '../utils/residence';

/** 58 ولاية: تظهر «14 - تيارت»، ويمكن كتابة الاسم (عربي/لاتيني) أو الرقم */
const WILAYA_OPTIONS = wilayas.map((w) => ({
    value: w.code,
    label: `${Number(w.code)} - ${w.ar}`,
    keywords: [w.ar, w.fr, String(Number(w.code))],
}));

let communesCache = null;
/** قائمة البلديات (1541) تُحمَّل مرة واحدة عند الحاجة، لا مع أول تحميل للصفحة */
async function loadCommunes() {
    if (!communesCache) {
        const mod = await import('../data/dz/communes.json');
        communesCache = mod.default ?? mod;
    }
    return communesCache;
}


/**
 * حقلا الولاية والبلدية (الجزائر). values: { wilaya_code, commune_id }
 * البلديات تُفلتَر بالولاية المختارة، ويمكن كتابة اسم البلدية أو اختيارها.
 */
export default function ResidenceFields({ values, errors = {}, onChange, idPrefix = 'residence' }) {
    const [communes, setCommunes] = useState(communesCache);

    useEffect(() => {
        if (communes || !values.wilaya_code) return undefined;
        let active = true;
        loadCommunes().then((list) => {
            if (active) setCommunes(list);
        });
        return () => {
            active = false;
        };
    }, [communes, values.wilaya_code]);

    const communeOptions = useMemo(() => {
        if (!communes || !values.wilaya_code) return [];
        return communes
            .filter((c) => c.w === values.wilaya_code)
            .map((c) => ({ value: c.id, label: c.ar, keywords: [c.fr] }));
    }, [communes, values.wilaya_code]);

    return (
        <div className="grid gap-4 sm:grid-cols-2">
            <FormField id={`${idPrefix}_wilaya`} label="الولاية" error={errors.wilaya_code} hint="اكتب اسمها أو رقمها">
                <ComboBox
                    id={`${idPrefix}_wilaya`}
                    strict
                    typeahead
                    value={values.wilaya_code || ''}
                    onChange={(code) => {
                        onChange('wilaya_code', String(code));
                        onChange('commune_id', ''); // تغيير الولاية يُفرغ البلدية
                    }}
                    options={WILAYA_OPTIONS}
                    placeholder="مثال: 16 أو الجزائر"
                    panelTitle="الولاية"
                />
            </FormField>

            <FormField
                id={`${idPrefix}_commune`}
                label="البلدية"
                error={errors.commune_id}
                hint={values.wilaya_code ? 'اكتب اسم البلدية أو اخترها' : 'اختر الولاية أولًا'}
            >
                <ComboBox
                    id={`${idPrefix}_commune`}
                    strict
                    typeahead
                    disabled={!values.wilaya_code}
                    value={values.commune_id || ''}
                    onChange={(id) => onChange('commune_id', Number(id))}
                    options={communeOptions}
                    placeholder={!values.wilaya_code ? 'اختر الولاية أولًا' : communes ? 'اكتب اسم البلدية' : 'جارٍ تحميل البلديات...'}
                    panelTitle="البلدية"
                />
            </FormField>
        </div>
    );
}

/** ملخص مكان الإقامة المحفوظ على الحساب */
export function ResidenceSummary({ user, onEdit }) {
    return (
        <div className="flex items-start justify-between gap-3 rounded-xl bg-slate-50 p-3 text-sm dark:bg-white/5">
            <div className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                <div>
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">مكان الإقامة</div>
                    <div className="font-bold text-slate-900 dark:text-white">{describeResidence(user)}</div>
                </div>
            </div>
            {onEdit && (
                <button type="button" className="btn-secondary !min-h-9 !px-3 !py-1.5 text-xs" onClick={onEdit}>
                    تعديل
                </button>
            )}
        </div>
    );
}

/** اختيار الولاية والبلدية وحفظهما على الحساب (قابل للتعديل دائمًا) */
export function ResidenceEditor({ initial, onSaved, onCancel }) {
    const [values, setValues] = useState({ wilaya_code: initial?.wilaya_code || '', commune_id: initial?.commune_id || '' });
    const [errors, setErrors] = useState({});
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    function change(name, value) {
        setValues((v) => ({ ...v, [name]: value }));
        setErrors((e) => ({ ...e, [name]: undefined }));
    }

    async function save() {
        const problems = {};
        if (!values.wilaya_code) problems.wilaya_code = 'اختر الولاية.';
        if (!values.commune_id) problems.commune_id = 'اختر البلدية.';
        setErrors(problems);
        if (Object.keys(problems).length) return;

        setBusy(true);
        setError('');
        try {
            const { data } = await api.patch('/citizen/profile', { wilaya_code: values.wilaya_code, commune_id: values.commune_id });
            onSaved?.(data.data ?? data);
        } catch (err) {
            const fields = getFieldErrors(err);
            if (Object.keys(fields).length) setErrors(fields);
            else setError(getErrorMessage(err));
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="space-y-4">
            {error && <div className="alert-error">{error}</div>}
            <ResidenceFields values={values} errors={errors} onChange={change} idPrefix="profile_res" />
            <div className="flex flex-wrap justify-end gap-2">
                {onCancel && (
                    <button type="button" className="btn-secondary" onClick={onCancel} disabled={busy}>
                        إلغاء
                    </button>
                )}
                <button type="button" className="btn-primary" onClick={save} disabled={busy}>
                    {busy ? 'جارٍ الحفظ...' : 'حفظ مكان الإقامة'}
                </button>
            </div>
        </div>
    );
}
