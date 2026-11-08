import { useState } from 'react';
import ComboBox from './ComboBox';
import { onlyDigits } from '../utils/format';

const MONTH_NAMES = [
    ['جانفي', 'يناير', 'janvier', 'january', 'jan'],
    ['فيفري', 'فبراير', 'février', 'february', 'fev', 'feb'],
    ['مارس', 'mars', 'march'],
    ['أفريل', 'أبريل', 'avril', 'april'],
    ['ماي', 'مايو', 'mai', 'may'],
    ['جوان', 'يونيو', 'juin', 'june'],
    ['جويلية', 'يوليو', 'juillet', 'july'],
    ['أوت', 'أغسطس', 'août', 'aout', 'august'],
    ['سبتمبر', 'septembre', 'september'],
    ['أكتوبر', 'اكتوبر', 'octobre', 'october'],
    ['نوفمبر', 'novembre', 'november'],
    ['ديسمبر', 'décembre', 'decembre', 'december'],
];

// الاسم الجزائري يظهر في القائمة؛ وكل الأسماء الأخرى (عربية مشرقية وفرنسية وإنجليزية) والرقم تصلح للكتابة
const MONTHS = MONTH_NAMES.map(([label, ...keywords], index) => ({
    value: index + 1,
    label: `${index + 1} - ${label}`,
    keywords,
}));

const pad = (n) => String(n).padStart(2, '0');

/** يرجع 'YYYY-MM-DD' إن كان التاريخ موجودًا فعلًا في التقويم (مثلًا 31 فيفري غير موجود)، وإلا ''. */
function toIso({ d, m, y }) {
    const day = Number(d);
    const month = Number(m);
    const year = Number(y);
    if (!day || !month || String(y).length !== 4) return '';

    const probe = new Date(Date.UTC(year, month - 1, day));
    const real =
        probe.getUTCFullYear() === year && probe.getUTCMonth() === month - 1 && probe.getUTCDate() === day;

    return real ? `${year}-${pad(month)}-${pad(day)}` : '';
}

function split(iso) {
    const [y = '', m = '', d = ''] = (iso || '').split('-');
    return { d: d ? String(Number(d)) : '', m: m ? Number(m) : '', y };
}

/**
 * إدخال تاريخ بثلاثة حقول صريحة (يوم / شهر / سنة) بدل <input type="date">
 * الذي يعرض mm/dd/yyyy ويربك من يكتب يوم/شهر/سنة.
 * يستدعي onChange بقيمة ISO (أو '' إن كان التاريخ ناقصًا أو غير موجود).
 */
export default function DatePartsField({ id, value, onChange }) {
    const [parts, setParts] = useState(() => split(value));

    const complete = parts.d !== '' && parts.m !== '' && String(parts.y).length === 4;
    const nonexistent = complete && toIso(parts) === '';

    function update(next) {
        setParts(next);
        onChange(toIso(next));
    }

    return (
        <div>
            <div role="group" className="grid grid-cols-[4.5rem_minmax(0,1fr)_5.5rem] gap-2 sm:grid-cols-[5rem_minmax(0,1fr)_6rem]">
                <input
                    id={id}
                    inputMode="numeric"
                    autoComplete="bday-day"
                    dir="ltr"
                    maxLength={2}
                    placeholder="يوم"
                    aria-label="يوم الميلاد"
                    aria-invalid={nonexistent || undefined}
                    className="input px-2 text-center"
                    value={parts.d}
                    onChange={(e) => update({ ...parts, d: onlyDigits(e.target.value).slice(0, 2) })}
                />

                <ComboBox
                    id={`${id}-month`}
                    strict
                    typeahead
                    value={parts.m}
                    onChange={(v) => update({ ...parts, m: Number(v) })}
                    options={MONTHS}
                    placeholder="اكتب الشهر أو رقمه"
                    panelTitle="شهر الميلاد"
                />

                <input
                    inputMode="numeric"
                    autoComplete="bday-year"
                    dir="ltr"
                    maxLength={4}
                    placeholder="السنة"
                    aria-label="سنة الميلاد"
                    aria-invalid={nonexistent || undefined}
                    className="input px-2 text-center"
                    value={parts.y}
                    onChange={(e) => update({ ...parts, y: onlyDigits(e.target.value).slice(0, 4) })}
                />
            </div>

            {nonexistent && <p className="field-error">هذا التاريخ غير موجود في التقويم، تأكد من اليوم والشهر.</p>}
            {!nonexistent && <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">اكتب اليوم، ثم اكتب الشهر (اسمه أو رقمه) أو اختره من القائمة، ثم اكتب السنة. مثال: 25 / مارس أو 3 / 1990.</p>}
        </div>
    );
}
