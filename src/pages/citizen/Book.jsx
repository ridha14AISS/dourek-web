import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import api, { downloadReceipt, getErrorMessage, getFieldErrors } from '../../services/api';
import { DourekIcon } from '../../components/BrandLogo';
import { useAuth } from '../../context/useAuth';
import { BirthDataEditor, BirthSummary } from '../../components/BirthData';
import FormField from '../../components/FormField';
import { formatDate, formatDayChip } from '../../utils/format';
import { reducedMotion, useStepSlide } from '../../utils/motion';
import { useDeferredEffect } from '../../utils/hooks';

const DOCUMENT_TYPES = [
    { value: 'identity_card', label: 'بطاقة التعريف الوطنية', hint: 'البطاقة البيومترية' },
    { value: 'passport', label: 'جواز السفر', hint: 'جواز السفر البيومتري' },
    { value: 'driving_license', label: 'رخصة السياقة', hint: 'رخصة السياقة البيومترية' },
];

const REASONS = [
    { value: 'first_time', label: 'لأول مرة', hint: 'لم تستخرج هذه الوثيقة من قبل' },
    { value: 'renewal', label: 'تجديد', hint: 'انتهت صلاحيتها أو ستنتهي قريبًا' },
    { value: 'loss', label: 'ضياع', hint: 'فُقدت الوثيقة أو سُرقت' },
];

const STEPS = ['نوع الوثيقة', 'المعلومات والوثائق', 'الموعد', 'المراجعة'];
const ACTIVE_STATUSES = ['waiting', 'received', 'processing'];
const ALLOWED_EXTENSIONS = ['pdf', 'jpg', 'jpeg', 'png'];
const MAX_FILE_BYTES = 4 * 1024 * 1024;

function validateFile(file) {
    const extension = file.name.split('.').pop().toLowerCase();

    if (!ALLOWED_EXTENSIONS.includes(extension)) {
        return 'نوع الملف غير مقبول. المسموح: pdf أو jpg أو png.';
    }

    if (file.size > MAX_FILE_BYTES) {
        return 'حجم الملف أكبر من 4 ميغابايت.';
    }

    return '';
}

function labelOf(list, value) {
    return list.find((item) => item.value === value)?.label || '';
}

/* ---------- مكوّنات صغيرة ---------- */

function Stepper({ current }) {
    const percent = ((current - 1) / (STEPS.length - 1)) * 100;
    const barRef = useRef(null);

    useLayoutEffect(() => {
        gsap.to(barRef.current, { width: `${percent}%`, duration: reducedMotion() ? 0 : 0.6, ease: 'power3.out' });
    }, [percent]);

    return (
        <div className="mb-6">
            <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10" aria-hidden="true">
                <div ref={barRef} className="h-full rounded-full bg-emerald-700 dark:bg-emerald-400" style={{ width: 0 }} />
            </div>
        <ol className="flex items-start justify-between gap-2">
            {STEPS.map((label, index) => {
                const number = index + 1;
                const done = number < current;
                const active = number === current;

                return (
                    <li key={label} className="flex flex-1 flex-col items-center gap-1 text-center">
                        <span
                            className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${done
                                ? 'bg-emerald-700 text-white'
                                : active
                                    ? 'bg-emerald-100 text-emerald-800 ring-2 ring-emerald-600'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                        >
                            {done ? '✓' : number}
                        </span>
                        <span className={`text-xs ${active ? 'font-semibold text-slate-800' : 'text-slate-500'}`}>
                            {label}
                        </span>
                    </li>
                );
            })}
        </ol>
        </div>
    );
}

function OptionCard({ selected, onSelect, title, hint }) {
    return (
        <button
            type="button"
            onClick={onSelect}
            aria-pressed={selected}
            className={`w-full rounded-xl border p-4 text-right transition ${selected
                ? 'border-emerald-600 bg-emerald-50 ring-2 ring-emerald-100'
                : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
        >
            <div className="font-semibold">{title}</div>
            {hint && <div className="mt-0.5 text-xs text-slate-500">{hint}</div>}
        </button>
    );
}

function FileInput({ id, label, file, error, onChange }) {
    const inputRef = useRef(null);

    function handleChange(e) {
        const selected = e.target.files?.[0];
        if (selected) {
            onChange(selected);
        }
        e.target.value = ''; // للسماح باختيار الملف نفسه مرة ثانية
    }

    return (
        <div className="rounded-lg border border-slate-200 p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
                <label htmlFor={id} className="text-sm font-medium">
                    {label}
                </label>
                {file && <span className="text-xs text-emerald-700">تم الاختيار ✓</span>}
            </div>

            <input
                ref={inputRef}
                id={id}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                className="hidden"
                onChange={handleChange}
            />

            <div className="flex flex-wrap items-center gap-2">
                <button type="button" className="btn-secondary" onClick={() => inputRef.current?.click()}>
                    {file ? 'تغيير الملف' : 'اختيار ملف'}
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

/* ---------- الخطوة 1 ---------- */

function StepType({ type, reason, studentAnswer, onType, onReason, onStudent, activeTypes }) {
    const blocked = activeTypes.includes(type);
    const askStudent = type === 'identity_card' && reason === 'first_time' && !blocked;

    return (
        <div className="space-y-6">
            <section>
                <h2 className="mb-3 font-semibold">ما الوثيقة التي تريد استخراجها؟</h2>
                <div className="grid gap-3 sm:grid-cols-3">
                    {DOCUMENT_TYPES.map((item) => (
                        <OptionCard
                            key={item.value}
                            selected={type === item.value}
                            onSelect={() => onType(item.value)}
                            title={item.label}
                            hint={activeTypes.includes(item.value) ? 'لديك موعد نشط لهذه الوثيقة' : item.hint}
                        />
                    ))}
                </div>
            </section>

            <section>
                <h2 className="mb-3 font-semibold">ما سبب الطلب؟</h2>
                <div className="grid gap-3 sm:grid-cols-3">
                    {REASONS.map((item) => (
                        <OptionCard
                            key={item.value}
                            selected={reason === item.value}
                            onSelect={() => onReason(item.value)}
                            title={item.label}
                            hint={item.hint}
                        />
                    ))}
                </div>
            </section>

            {askStudent && (
                <section className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                    <h2 className="mb-1 font-semibold text-emerald-950">
                        هل أنت تلميذ مقبل على امتحان شهادة التعليم المتوسط؟
                    </h2>
                    <p className="mb-3 text-xs text-slate-600">
                        يُمنح التلاميذ المقبلون على شهادة التعليم المتوسط الأولوية في حصة مخصصة من المواعيد، مع إرفاق الشهادة المدرسية ضمن الوثائق المطلوبة.
                    </p>
                    <div className="grid gap-3 sm:grid-cols-2">
                        <OptionCard
                            selected={studentAnswer === true}
                            onSelect={() => onStudent(true)}
                            title="نعم، تلميذ مقبل على شهادة التعليم المتوسط"
                            hint="أولوية في المواعيد + إرفاق الشهادة المدرسية"
                        />
                        <OptionCard
                            selected={studentAnswer === false}
                            onSelect={() => onStudent(false)}
                            title="لا، مواطن عادي"
                            hint="الحجز ضمن الأماكن العادية"
                        />
                    </div>
                </section>
            )}

            {blocked && (
                <div className="alert-error">
                    لديك موعد نشط لهذه الوثيقة. ألغِه من فضائك أو انتظر انتهاءه قبل حجز موعد جديد.
                </div>
            )}
        </div>
    );
}

/* ---------- الخطوة 2 ---------- */

function StepInfo({
    user,
    onBirthSaved,
    info,
    infoErrors,
    onInfo,
    requirements,
    reqLoading,
    reqError,
    files,
    fileErrors,
    onFile,
}) {
    return (
        <div className="space-y-6">
            <section className="space-y-4">
                <h2 className="font-semibold">معلوماتك الشخصية</h2>

                {user.birth_date ? (
                    <BirthSummary user={user} />
                ) : (
                    <div className="space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4 dark:bg-amber-500/10">
                        <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                            أكمل بيانات ميلادك مرة واحدة، وتُحفظ في حسابك للحجوزات القادمة.
                        </p>
                        {infoErrors.birth && <p className="field-error">{infoErrors.birth}</p>}
                        <BirthDataEditor onSaved={onBirthSaved} />
                    </div>
                )}

                <FormField
                    id="address"
                    label="العنوان الحالي"
                    hint={info.address && user.last_address === info.address ? 'مأخوذ من حجزك السابق، عدّله إن تغيّر.' : undefined}
                    error={infoErrors.address}
                >
                    <input
                        id="address"
                        className="input"
                        value={info.address}
                        maxLength={255}
                        onChange={(e) => onInfo('address', e.target.value)}
                    />
                </FormField>
            </section>

            <section className="space-y-3">
                <div>
                    <h2 className="font-semibold">الوثائق المطلوبة</h2>
                    <p className="text-xs text-slate-500">
                        ارفع نسخة واضحة من كل وثيقة (pdf أو jpg أو png، أقل من 4 ميغابايت). واحتفظ بالأصول
                        لتقديمها عند الشباك.
                    </p>
                </div>

                {reqLoading && <p className="text-sm text-slate-500">جارٍ تحميل قائمة الوثائق...</p>}
                {reqError && <div className="alert-error">{reqError}</div>}

                {requirements.map((item) => (
                    <FileInput
                        key={item.kind}
                        id={`file-${item.kind}`}
                        label={item.label}
                        file={files[item.kind]}
                        error={fileErrors[item.kind]}
                        onChange={(file) => onFile(item.kind, file)}
                    />
                ))}
            </section>
        </div>
    );
}

/* ---------- الخطوة 3 ---------- */

function StepSlot({ days, selectedDate, onDate, slotId, onSlot, loading, error, onRetry }) {
    const current = days.find((day) => day.date === selectedDate);

    if (loading && days.length === 0) {
        return <p className="text-slate-500">جارٍ تحميل الفترات المتاحة...</p>;
    }

    if (error) {
        return (
            <div className="space-y-3">
                <div className="alert-error">{error}</div>
                <button type="button" className="btn-secondary" onClick={onRetry}>
                    إعادة المحاولة
                </button>
            </div>
        );
    }

    if (days.length === 0) {
        return (
            <div className="alert-error">
                لا توجد فترات متاحة حاليًا. حاول لاحقًا أو تواصل مع المصلحة.
            </div>
        );
    }

    return (
        <div className="space-y-5">
            <section>
                <h2 className="mb-3 font-semibold">اختر اليوم</h2>
                <div className="flex gap-2 overflow-x-auto pb-2">
                    {days.map(({ date }) => {
                        const chip = formatDayChip(date);
                        const selected = date === selectedDate;

                        return (
                            <button
                                key={date}
                                type="button"
                                onClick={() => onDate(date)}
                                className={`shrink-0 rounded-xl border px-4 py-2 text-center text-sm transition ${selected
                                    ? 'border-emerald-700 bg-emerald-700 text-white'
                                    : 'border-slate-200 bg-white hover:border-slate-300'
                                    }`}
                            >
                                <div className="text-xs opacity-80">{chip.weekday}</div>
                                <div className="font-semibold">{chip.label}</div>
                            </button>
                        );
                    })}
                </div>
            </section>

            {current && (
                <section>
                    <h2 className="mb-3 font-semibold">اختر الفترة</h2>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                        {current.items.map((slot) => {
                            const selected = slot.id === slotId;

                            return (
                                <button
                                    key={slot.id}
                                    type="button"
                                    onClick={() => onSlot(slot.id)}
                                    aria-pressed={selected}
                                    className={`rounded-lg border px-3 py-3 text-center text-sm transition ${selected
                                        ? 'border-emerald-600 bg-emerald-50 ring-2 ring-emerald-100'
                                        : 'border-slate-200 bg-white hover:border-slate-300'
                                        }`}
                                >
                                    <div dir="ltr" className="font-semibold">
                                        {slot.start_time} - {slot.end_time}
                                    </div>
                                    <div className="text-xs text-slate-500">{slot.remaining} متاح</div>
                                    {slot.priority_left > 0 && (
                                        <div className="mt-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                                            منها {slot.priority_left} لحصة التلاميذ
                                        </div>
                                    )}
                                </button>
                            );
                        })}
                    </div>
                </section>
            )}
        </div>
    );
}

/* ---------- الخطوة 4 ---------- */

function SummaryBlock({ title, onEdit, children }) {
    return (
        <section className="rounded-lg border border-slate-200 p-4">
            <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-700">{title}</h3>
                <button type="button" onClick={onEdit} className="text-xs font-semibold text-emerald-700">
                    تعديل
                </button>
            </div>
            <div className="space-y-1 text-sm">{children}</div>
        </section>
    );
}

function Row({ label, children }) {
    return (
        <div className="flex items-start justify-between gap-3">
            <span className="text-slate-500">{label}</span>
            <span className="text-left font-medium">{children}</span>
        </div>
    );
}

function StepReview({ user, type, reason, isStudent, info, requirements, files, slot, onEdit }) {
    return (
        <div className="space-y-4">
            <p className="text-sm text-slate-600">
                راجع بياناتك جيدًا، فبعد التأكيد يُسجَّل موعدك ويُرسل ملفك.
            </p>

            <SummaryBlock title="الوثيقة" onEdit={() => onEdit(1)}>
                <Row label="النوع">{labelOf(DOCUMENT_TYPES, type)}</Row>
                <Row label="السبب">{labelOf(REASONS, reason)}</Row>
                {isStudent && (
                    <Row label="الأولوية">
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                            تلميذ مقبل على شهادة التعليم المتوسط
                        </span>
                    </Row>
                )}
            </SummaryBlock>

            <SummaryBlock title="المعلومات والوثائق" onEdit={() => onEdit(2)}>
                <Row label="تاريخ الميلاد">{formatDate(user.birth_date)}</Row>
                <Row label="مكان الميلاد">{user.birth_place}</Row>
                <Row label="العنوان">{info.address}</Row>
                {requirements.map((item) => (
                    <Row key={item.kind} label={item.label}>
                        <span dir="ltr" className="break-all">
                            {files[item.kind]?.name}
                        </span>
                    </Row>
                ))}
            </SummaryBlock>

            <SummaryBlock title="الموعد" onEdit={() => onEdit(3)}>
                {slot ? (
                    <>
                        <Row label="اليوم">{formatDate(slot.date)}</Row>
                        <Row label="الفترة">
                            <span dir="ltr">
                                {slot.start_time} - {slot.end_time}
                            </span>
                        </Row>
                    </>
                ) : (
                    <p className="text-red-600">هذه الفترة لم تعد متاحة. عُد واختر فترة أخرى.</p>
                )}
            </SummaryBlock>
        </div>
    );
}

/* ---------- شاشة النجاح ---------- */

function Success({ result }) {
    const [downloading, setDownloading] = useState(false);
    const [pdfError, setPdfError] = useState('');

    async function handleDownload() {
        setDownloading(true);
        setPdfError('');

        try {
            await downloadReceipt(result.id, result.dossier.receipt_number);
        } catch (err) {
            setPdfError(getErrorMessage(err));
        } finally {
            setDownloading(false);
        }
    }

    return (
        <div className="mx-auto max-w-lg space-y-5">
            <div className="overflow-hidden rounded-2xl border-2 border-emerald-800 bg-white shadow-md">
                {/* الترويسة الرسمية للوصل */}
                <div className="border-b-4 border-amber-500 bg-gradient-to-l from-[#17352B] via-[#0F6E4C] to-emerald-700 px-6 py-5 text-white">
                    <div className="flex items-center justify-between gap-4">
                        <div className="text-right">
                            <div className="text-xs font-medium tracking-wide text-emerald-200">
                                الجمهورية الجزائرية الديمقراطية الشعبية
                            </div>
                            <h1 className="mt-1 text-xl font-bold">منصة دورك — وصل موعد بيومتري</h1>
                            <p className="mt-0.5 text-xs text-emerald-100">
                                مصلحة الوثائق البيومترية بالبلدية · Dourek
                            </p>
                        </div>
                        <DourekIcon className="h-14 w-14" framed />
                    </div>
                </div>

                {/* شريط رقم الوصل والحالة */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-dashed border-emerald-200 bg-emerald-50/70 px-6 py-3.5">
                    <div>
                        <div className="text-xs font-medium text-emerald-800">رقم الوصل المرجعي</div>
                        <div dir="ltr" className="text-lg font-extrabold tracking-wider text-emerald-950">
                            {result.dossier.receipt_number}
                        </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-3.5 py-1 text-xs font-semibold text-white shadow-sm">
                        <span>✓</span>
                        <span>موعد مؤكّد</span>
                    </span>
                </div>

                {/* تفاصيل الوثيقة والموعد */}
                <div className="space-y-4 p-6">
                    <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-4 sm:grid-cols-2">
                        <div>
                            <div className="text-xs text-slate-500">نوع الوثيقة</div>
                            <div className="mt-0.5 font-bold text-slate-900">
                                {result.dossier.document_type?.label}
                            </div>
                        </div>
                        <div>
                            <div className="text-xs text-slate-500">سبب الطلب</div>
                            <div className="mt-0.5 font-semibold text-slate-800">
                                {result.dossier.reason?.label}
                            </div>
                        </div>
                        <div className="sm:col-span-2 border-t border-slate-200/80 pt-2.5">
                            <div className="text-xs text-slate-500">تاريخ وتوقيت الحضور</div>
                            <div className="mt-0.5 font-bold text-emerald-900">
                                {formatDate(result.date)}
                            </div>
                            <div dir="ltr" className="mt-0.5 inline-block rounded bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800">
                                {result.start_time} - {result.end_time}
                            </div>
                        </div>
                    </div>

                    {/* فاصل التذكرة */}
                    <div className="relative flex items-center py-1">
                        <div className="flex-grow border-t border-dashed border-slate-300" />
                        <span className="mx-3 text-xs font-medium text-slate-500">
                            رمز التحقق عند الشباك
                        </span>
                        <div className="flex-grow border-t border-dashed border-slate-300" />
                    </div>

                    {/* رمز الاستجابة السريعة QR */}
                    <div className="flex flex-col items-center text-center">
                        <div className="rounded-2xl border-2 border-emerald-700/20 bg-white p-3.5 shadow-sm ring-4 ring-emerald-50">
                            <QRCodeSVG value={result.qr_token} size={168} />
                        </div>
                        <p className="mt-2.5 text-xs text-slate-500">
                            قدّم رمز QR هذا للعون عند الشباك لتسجيل حضورك آليًا.
                        </p>
                    </div>

                    {/* تنبيهات هامة */}
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900">
                        <strong className="font-bold">توجيهات هامة: </strong>
                        أحضر هذا الوصل (مطبوعًا أو على هاتفك) مع الوثائق الأصلية المرفوعة. يمكنك إلغاء الموعد أو
                        تأجيله قبل 24 ساعة على الأقل من وقته، وإذا لم تحضر يُسجَّل ملفك «غائب».
                    </div>

                    {pdfError && <div className="alert-error">{pdfError}</div>}
                </div>
            </div>

            <div className="flex flex-wrap justify-center gap-3 print:hidden">
                <button
                    type="button"
                    className="btn-primary"
                    disabled={downloading}
                    onClick={handleDownload}
                >
                    {downloading ? 'جارٍ التحميل...' : 'تحميل وصل PDF'}
                </button>
                <button type="button" className="btn-secondary" onClick={() => window.print()}>
                    طباعة
                </button>
                <Link to="/citizen" className="btn-secondary">
                    العودة إلى فضائي
                </Link>
            </div>
        </div>
    );
}

/* ---------- المعالج الرئيسي ---------- */

export default function Book() {
    const [step, setStep] = useState(1);
    const stepRef = useRef(null);
    useStepSlide(stepRef, step);
    const [type, setType] = useState('');
    const [reason, setReason] = useState('');
    const [studentAnswer, setStudentAnswer] = useState(null); // true | false | null

    const isStudentEligible = type === 'identity_card' && reason === 'first_time';
    const isStudent = isStudentEligible && studentAnswer === true;
    const { user, updateUser, refreshUser } = useAuth();
    // العنوان يتغير فيبقى في كل حجز، لكنه يُملأ من آخر حجز تلقائيًا
    const [info, setInfo] = useState(() => ({ address: user?.last_address || '' }));
    const [infoErrors, setInfoErrors] = useState({});
    const [files, setFiles] = useState({});
    const [fileErrors, setFileErrors] = useState({});

    const [requirements, setRequirements] = useState([]);
    const [reqLoading, setReqLoading] = useState(false);
    const [reqError, setReqError] = useState('');

    const [activeTypes, setActiveTypes] = useState([]);

    const [slots, setSlots] = useState([]);
    const [slotsLoading, setSlotsLoading] = useState(false);
    const [slotsError, setSlotsError] = useState('');
    const [selectedDate, setSelectedDate] = useState('');
    const [slotId, setSlotId] = useState(null);

    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [result, setResult] = useState(null);

    // الوثائق ذات الموعد النشط (لتطبيق RG02 مبكرًا؛ والخادم يتحقق دائمًا)
    useEffect(() => {
        api
            .get('/citizen/dossiers')
            .then(({ data }) => {
                setActiveTypes(
                    data.data
                        .filter((dossier) => ACTIVE_STATUSES.includes(dossier.status.value))
                        .map((dossier) => dossier.document_type.value)
                );
            })
            .catch(() => { });
    }, []);

    // قائمة الوثائق المطلوبة تتغير حسب النوع والسبب (EF02)
    useEffect(() => {
        if (!type || !reason) {
            return undefined;
        }

        let active = true;

        Promise.resolve()
            .then(() => {
                if (!active) return null;
                setReqLoading(true);
                setReqError('');
                return api.get('/requirements', {
                    params: { document_type: type, reason, is_student: isStudent ? 1 : 0 },
                });
            })
            .then((res) => {
                if (!active || !res) return;
                const { data } = res;
                setRequirements(data.data);
                // نحتفظ فقط بملفات الوثائق التي ما زالت مطلوبة
                setFiles((previous) => {
                    const kept = {};
                    data.data.forEach((item) => {
                        if (previous[item.kind]) kept[item.kind] = previous[item.kind];
                    });
                    return kept;
                });
                setFileErrors({});
            })
            .catch((err) => {
                if (active) setReqError(getErrorMessage(err));
            })
            .finally(() => {
                if (active) setReqLoading(false);
            });

        return () => {
            active = false;
        };
    }, [type, reason, isStudent]);

    const loadSlots = useCallback(async () => {
        setSlotsLoading(true);
        setSlotsError('');

        try {
            const { data } = await api.get('/citizen/slots', {
                params: { student: isStudent ? 1 : 0 },
            });
            setSlots(data.data);
        } catch (err) {
            setSlotsError(getErrorMessage(err));
        } finally {
            setSlotsLoading(false);
        }
    }, [isStudent]);

    // نحمّل الفترات عند دخول الخطوة 3 (لتكون محدّثة دائمًا)
    useDeferredEffect(() => {
        if (step === 3) loadSlots();
    }, [step, loadSlots]);

    // نضبط الاختيار إذا تغيرت قائمة الفترات
    useDeferredEffect(() => {
        if (slots.length === 0) {
            setSelectedDate('');
            setSlotId(null);
            return;
        }
        setSelectedDate((current) =>
            slots.some((slot) => slot.date === current) ? current : slots[0].date
        );
        setSlotId((current) => (slots.some((slot) => slot.id === current) ? current : null));
    }, [slots]);

    useEffect(() => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }, [step]);

    const days = useMemo(() => {
        const map = new Map();
        slots.forEach((slot) => {
            if (!map.has(slot.date)) map.set(slot.date, []);
            map.get(slot.date).push(slot);
        });
        return Array.from(map, ([date, items]) => ({ date, items }));
    }, [slots]);

    const selectedSlot = slots.find((slot) => slot.id === slotId);

    function handleInfo(name, value) {
        setInfo((current) => ({ ...current, [name]: value }));
        setInfoErrors((current) => ({ ...current, [name]: undefined }));
    }

    function handleFile(kind, file) {
        const problem = validateFile(file);

        if (problem) {
            setFileErrors((current) => ({ ...current, [kind]: problem }));
            return;
        }

        setFiles((current) => ({ ...current, [kind]: file }));
        setFileErrors((current) => ({ ...current, [kind]: undefined }));
    }

    function validateStep2() {
        const infoProblems = {};
        const fileProblems = {};

        if (!user.birth_date) infoProblems.birth = 'احفظ بيانات الميلاد أولًا.';
        if (!info.address.trim()) infoProblems.address = 'العنوان مطلوب.';

        requirements.forEach((item) => {
            if (!files[item.kind]) fileProblems[item.kind] = 'هذه الوثيقة مطلوبة.';
        });

        setInfoErrors(infoProblems);
        setFileErrors(fileProblems);

        return Object.keys(infoProblems).length === 0 && Object.keys(fileProblems).length === 0;
    }

    function goNext() {
        setError('');

        if (step === 1) {
            if (!type || !reason) {
                setError('اختر نوع الوثيقة وسبب الطلب.');
                return;
            }
            if (activeTypes.includes(type)) {
                return;
            }
            if (isStudentEligible && studentAnswer === null) {
                setError('يرجى الإجابة على سؤال التلميذ المقبل على شهادة التعليم المتوسط.');
                return;
            }
        }

        if (step === 2) {
            if (reqLoading || reqError || !validateStep2()) {
                return;
            }
        }

        if (step === 3 && !slotId) {
            setError('اختر فترة للموعد.');
            return;
        }

        setStep((current) => current + 1);
    }

    function goBack() {
        setError('');
        setStep((current) => Math.max(1, current - 1));
    }

    function goToStep(target) {
        setError('');
        setStep(target);
    }

    // نعيد المستخدم إلى أول خطوة فيها خطأ أرجعه الخادم
    function handleServerError(err) {
        const fields = getFieldErrors(err);
        const keys = Object.keys(fields);

        setError(getErrorMessage(err));

        if (keys.length === 0) {
            return;
        }

        const stepOf = (key) => {
            if (key === 'document_type' || key === 'reason' || key === 'is_student') return 1;
            if (key === 'time_slot_id') return 3;
            return 2;
        };

        const newInfoErrors = {};
        const newFileErrors = {};

        keys.forEach((key) => {
            if (key.startsWith('documents.')) {
                newFileErrors[key.slice('documents.'.length)] = fields[key];
            } else if (key === 'address') {
                newInfoErrors.address = fields[key];
            } else if (key === 'profile' || key === 'birth_date' || key === 'birth_place') {
                newInfoErrors.birth = fields[key];
            }
        });

        setInfoErrors(newInfoErrors);
        setFileErrors(newFileErrors);

        const target = Math.min(...keys.map(stepOf));
        if (target === 3) {
            setSlotId(null);
        }
        setStep(target);
    }

    async function submit() {
        if (!selectedSlot) {
            setError('اختر فترة متاحة قبل التأكيد.');
            return;
        }

        setSubmitting(true);
        setError('');

        const formData = new FormData();
        formData.append('document_type', type);
        formData.append('reason', reason);
        formData.append('is_student', isStudent ? '1' : '0');
        formData.append('address', info.address.trim());
        formData.append('time_slot_id', String(selectedSlot.id));
        requirements.forEach((item) => {
            formData.append(`documents[${item.kind}]`, files[item.kind]);
        });

        try {
            const { data } = await api.post('/citizen/dossiers', formData);
            setResult(data.data);
            refreshUser().catch(() => {}); // أول حجز يقفل بيانات الميلاد على الحساب
        } catch (err) {
            handleServerError(err);
        } finally {
            setSubmitting(false);
        }
    }

    if (result) {
        return <Success result={result} />;
    }

    const nextDisabled =
        (step === 1 && (!type || !reason || activeTypes.includes(type) || (isStudentEligible && studentAnswer === null))) ||
        (step === 2 && (reqLoading || Boolean(reqError))) ||
        (step === 3 && !slotId);

    return (
        <div className="mx-auto max-w-2xl">
            <h1 className="mb-1 text-2xl font-bold">حجز موعد جديد</h1>
            <p className="mb-6 text-sm text-slate-500">أربع خطوات قصيرة لتسجيل ملفك وحجز موعدك.</p>

            <Stepper current={step} />

            <div ref={stepRef} className="card space-y-5">
                {error && <div className="alert-error">{error}</div>}

                {step === 1 && (
                    <StepType
                        type={type}
                        reason={reason}
                        studentAnswer={studentAnswer}
                        onType={(val) => {
                            setType(val);
                            if (val !== 'identity_card') setStudentAnswer(null);
                        }}
                        onReason={(val) => {
                            setReason(val);
                            if (val !== 'first_time') setStudentAnswer(null);
                        }}
                        onStudent={setStudentAnswer}
                        activeTypes={activeTypes}
                    />
                )}

                {step === 2 && (
                    <StepInfo
                        user={user}
                        onBirthSaved={(next) => {
                            updateUser(next);
                            setInfoErrors((current) => ({ ...current, birth: undefined }));
                        }}
                        info={info}
                        infoErrors={infoErrors}
                        onInfo={handleInfo}
                        requirements={requirements}
                        reqLoading={reqLoading}
                        reqError={reqError}
                        files={files}
                        fileErrors={fileErrors}
                        onFile={handleFile}
                    />
                )}

                {step === 3 && (
                    <StepSlot
                        days={days}
                        selectedDate={selectedDate}
                        onDate={setSelectedDate}
                        slotId={slotId}
                        onSlot={setSlotId}
                        loading={slotsLoading}
                        error={slotsError}
                        onRetry={loadSlots}
                    />
                )}

                {step === 4 && (
                    <StepReview
                        user={user}
                        type={type}
                        reason={reason}
                        isStudent={isStudent}
                        info={info}
                        requirements={requirements}
                        files={files}
                        slot={selectedSlot}
                        onEdit={goToStep}
                    />
                )}

                <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
                    {step > 1 ? (
                        <button type="button" className="btn-secondary" onClick={goBack} disabled={submitting}>
                            السابق
                        </button>
                    ) : (
                        <Link to="/citizen" className="btn-secondary">
                            إلغاء
                        </Link>
                    )}

                    {step < 4 ? (
                        <button type="button" className="btn-primary" onClick={goNext} disabled={nextDisabled}>
                            التالي
                        </button>
                    ) : (
                        <button
                            type="button"
                            className="btn-primary"
                            onClick={submit}
                            disabled={submitting || !selectedSlot}
                        >
                            {submitting ? 'جارٍ رفع الوثائق وتسجيل الموعد...' : 'تأكيد الحجز'}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}