import { useCallback, useEffect, useState } from 'react';
import { useOnSync } from '../../utils/sync';
import api, { getErrorMessage, getFieldErrors } from '../../services/api';
import ConfirmDialog from '../../components/ConfirmDialog';
import FormField from '../../components/FormField';
import { SkeletonRows } from '../../components/Skeleton';
import Modal from '../../components/Modal';
import { onlyDigits } from '../../utils/format';

function generatePassword() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
    const bytes = crypto.getRandomValues(new Uint32Array(12));
    return `${Array.from(bytes, (b) => chars[b % chars.length]).join('')}@7`;
}

/* ---------- نافذة إضافة عون ---------- */

function AddAgentDialog({ onClose, onCreated }) {
    const [form, setForm] = useState({
        first_name: '',
        last_name: '',
        email: '',
        phone: '',
        password: '',
    });
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [fieldErrors, setFieldErrors] = useState({});

    function setField(name, value) {
        setForm((current) => ({ ...current, [name]: value }));
        setFieldErrors((current) => ({ ...current, [name]: undefined }));
    }

    async function submit(e) {
        e.preventDefault();
        setError('');

        const problems = {};
        if (!form.first_name.trim()) problems.first_name = 'الاسم مطلوب.';
        if (!form.last_name.trim()) problems.last_name = 'اللقب مطلوب.';
        if (!form.email.trim()) problems.email = 'البريد الإلكتروني مطلوب.';
        if (form.phone && !/^0[5-7][0-9]{8}$/.test(form.phone)) {
            problems.phone = 'رقم الهاتف غير صالح (مثال: 0661234567).';
        }
        if (form.password.length < 8) problems.password = 'كلمة المرور 8 أحرف على الأقل.';

        if (Object.keys(problems).length > 0) {
            setFieldErrors(problems);
            return;
        }

        setBusy(true);
        try {
            const { data } = await api.post('/admin/agents', {
                ...form,
                first_name: form.first_name.trim(),
                last_name: form.last_name.trim(),
                email: form.email.trim(),
                phone: form.phone || undefined,
            });
            onCreated(data.data, form.password);
        } catch (err) {
            const fields = getFieldErrors(err);
            setFieldErrors(fields);
            if (Object.keys(fields).length === 0) {
                setError(getErrorMessage(err));
            }
            setBusy(false);
        }
    }

    return (
        <Modal title="إضافة عون" onClose={busy ? () => { } : onClose}>
            <form onSubmit={submit} className="space-y-4">
                {error && <div className="alert-error">{error}</div>}

                <div className="grid gap-4 sm:grid-cols-2">
                    <FormField id="ag-first" label="الاسم" error={fieldErrors.first_name}>
                        <input
                            id="ag-first"
                            className="input"
                            value={form.first_name}
                            onChange={(e) => setField('first_name', e.target.value)}
                        />
                    </FormField>
                    <FormField id="ag-last" label="اللقب" error={fieldErrors.last_name}>
                        <input
                            id="ag-last"
                            className="input"
                            value={form.last_name}
                            onChange={(e) => setField('last_name', e.target.value)}
                        />
                    </FormField>
                </div>

                <FormField id="ag-email" label="البريد الإلكتروني (للدخول)" error={fieldErrors.email}>
                    <input
                        id="ag-email"
                        type="email"
                        dir="ltr"
                        className="input"
                        value={form.email}
                        onChange={(e) => setField('email', e.target.value)}
                    />
                </FormField>

                <FormField id="ag-phone" label="الهاتف (اختياري)" error={fieldErrors.phone}>
                    <input
                        id="ag-phone"
                        dir="ltr"
                        inputMode="numeric"
                        className="input"
                        maxLength={10}
                        value={form.phone}
                        onChange={(e) => setField('phone', onlyDigits(e.target.value).slice(0, 10))}
                    />
                </FormField>

                <FormField
                    id="ag-password"
                    label="كلمة المرور"
                    hint="ستسلّمها للعون، فاحتفظ بها قبل الإغلاق."
                    error={fieldErrors.password}
                >
                    <div className="flex gap-2">
                        <input
                            id="ag-password"
                            dir="ltr"
                            className="input"
                            value={form.password}
                            onChange={(e) => setField('password', e.target.value)}
                            autoComplete="off"
                        />
                        <button
                            type="button"
                            className="btn-secondary shrink-0"
                            onClick={() => setField('password', generatePassword())}
                        >
                            توليد
                        </button>
                    </div>
                </FormField>

                <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                    <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>
                        إلغاء
                    </button>
                    <button type="submit" className="btn-primary" disabled={busy}>
                        {busy ? 'جارٍ الإنشاء...' : 'إنشاء الحساب'}
                    </button>
                </div>
            </form>
        </Modal>
    );
}

/* ---------- التبويب ---------- */

export default function AgentsTab() {
    const [agents, setAgents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [notice, setNotice] = useState('');
    const [actionError, setActionError] = useState('');
    const [adding, setAdding] = useState(false);
    const [freezing, setFreezing] = useState(null);
    const [deleting, setDeleting] = useState(null);
    const [resetting, setResetting] = useState(null);
    const [busyId, setBusyId] = useState(null);

    const load = useCallback(async () => {
        try {
            const { data } = await api.get('/admin/agents');
            setAgents(data.data);
            setLoadError('');
        } catch (err) {
            setLoadError(getErrorMessage(err));
        } finally {
            setLoading(false);
        }
    }, []);

    useOnSync(load); // تغيير من جهاز أو حساب آخر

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

    async function freeze() {
        try {
            await api.patch(`/admin/agents/${freezing.id}`, { is_active: false });
        } catch (err) {
            throw new Error(getErrorMessage(err), { cause: err });
        }
        setFreezing(null);
        setNotice('تم تجميد الحساب، وأُخرج العون من أي جلسة مفتوحة.');
        load();
    }

    async function remove() {
        try {
            await api.delete(`/admin/agents/${deleting.id}`);
        } catch (err) {
            throw new Error(getErrorMessage(err), { cause: err });
        }
        setDeleting(null);
        setNotice('تم حذف حساب العون نهائيًا.');
        load();
    }

    // كلمات المرور مشفّرة ولا تُسترجع: نولّد كلمة جديدة ونعرضها للمدير مرة واحدة
    async function resetPassword() {
        const password = generatePassword();
        try {
            await api.post(`/admin/agents/${resetting.id}/password`, { password });
        } catch (err) {
            throw new Error(getErrorMessage(err), { cause: err });
        }
        const agent = resetting;
        setResetting(null);
        setNotice(
            `كلمة المرور الجديدة لـ ${agent.first_name} ${agent.last_name}: ${agent.email} / ${password} — تظهر هذه المرة فقط، سلّمها للعون.`
        );
    }

    async function activate(agent) {
        setBusyId(agent.id);
        setActionError('');
        setNotice('');

        try {
            await api.patch(`/admin/agents/${agent.id}`, { is_active: true });
            setNotice('تمت إعادة تفعيل الحساب.');
            await load();
        } catch (err) {
            setActionError(getErrorMessage(err));
        } finally {
            setBusyId(null);
        }
    }

    function handleCreated(agent, password) {
        setAdding(false);
        setNotice(
            `تم إنشاء حساب ${agent.first_name} ${agent.last_name}. بيانات تسجيل الدخول: ${agent.email} / ${password}`
        );
        load();
    }

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="font-semibold">أعوان الشباك</h2>
                    <p className="text-xs text-slate-500">
                        المجمَّد لا يستطيع تسجيل الدخول، ويُخرَج فورًا من أي جلسة مفتوحة.
                    </p>
                </div>
                <button type="button" className="btn-primary" onClick={() => setAdding(true)}>
                    إضافة عون
                </button>
            </div>

            {notice && (
                <div
                    dir="auto"
                    className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
                >
                    {notice}
                </div>
            )}
            {actionError && <div className="alert-error">{actionError}</div>}
            {loadError && <div className="alert-error">{loadError}</div>}
            {loading && <SkeletonRows rows={2} />}

            {!loading && !loadError && agents.length === 0 && (
                <div className="card text-center text-slate-500">لا يوجد أعوان بعد.</div>
            )}

            {agents.length > 0 && (
                <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    {agents.map((agent) => (
                        <li key={agent.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                            <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                    <span className="font-semibold">
                                        {agent.first_name} {agent.last_name}
                                    </span>
                                    <span
                                        className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${agent.is_active
                                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                            : 'border-slate-300 bg-slate-100 text-slate-600'
                                            }`}
                                    >
                                        {agent.is_active ? 'نشط' : 'مجمَّد'}
                                    </span>
                                </div>
                                <div dir="ltr" className="text-right text-xs text-slate-500">
                                    {agent.email}
                                    {agent.phone ? ` · ${agent.phone}` : ''}
                                </div>
                            </div>

                            {agent.is_active ? (
                                <div className="flex flex-wrap gap-2">
                                    <button type="button" className="btn-secondary" onClick={() => setResetting(agent)}>
                                        كلمة مرور جديدة
                                    </button>
                                    <button
                                        type="button"
                                        className="inline-flex items-center justify-center rounded-lg border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50"
                                        onClick={() => setFreezing(agent)}
                                    >
                                        تجميد
                                    </button>
                                </div>
                            ) : (
                                <div className="flex flex-wrap gap-2">
                                    <button type="button" className="btn-secondary" onClick={() => setResetting(agent)}>
                                        كلمة مرور جديدة
                                    </button>
                                    <button
                                        type="button"
                                        className="btn-secondary"
                                        onClick={() => activate(agent)}
                                        disabled={busyId === agent.id}
                                    >
                                        {busyId === agent.id ? '...' : 'إعادة التفعيل'}
                                    </button>
                                    <button
                                        type="button"
                                        className="inline-flex items-center justify-center rounded-lg border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50"
                                        onClick={() => setDeleting(agent)}
                                    >
                                        حذف الحساب
                                    </button>
                                </div>
                            )}
                        </li>
                    ))}
                </ul>
            )}

            {adding && <AddAgentDialog onClose={() => setAdding(false)} onCreated={handleCreated} />}

            {resetting && (
                <ConfirmDialog
                    title="تعيين كلمة مرور جديدة"
                    confirmLabel="توليد كلمة مرور"
                    onConfirm={resetPassword}
                    onClose={() => setResetting(null)}
                >
                    ستُولَّد كلمة مرور جديدة لحساب <strong>{resetting.first_name} {resetting.last_name}</strong> وتظهر
                    لك مرة واحدة فقط (كلمات المرور مشفّرة ولا يمكن عرض القديمة). سيُخرَج العون من جلساته المفتوحة.
                </ConfirmDialog>
            )}

            {freezing && (
                <ConfirmDialog
                    title="تجميد حساب عون"
                    confirmLabel="تجميد الحساب"
                    danger
                    onConfirm={freeze}
                    onClose={() => setFreezing(null)}
                >
                    سيُجمَّد حساب <strong>{freezing.first_name} {freezing.last_name}</strong>، وسيُخرَج من أي
                    جلسة مفتوحة فورًا ولن يستطيع تسجيل الدخول حتى تعيد تفعيله.
                </ConfirmDialog>
            )}

            {deleting && (
                <ConfirmDialog
                    title="حذف حساب عون نهائيًا"
                    confirmLabel="حذف نهائي"
                    danger
                    onConfirm={remove}
                    onClose={() => setDeleting(null)}
                >
                    سيُحذف حساب <strong>{deleting.first_name} {deleting.last_name}</strong> نهائيًا ولا يمكن
                    استرجاعه. يُرفض الحذف إن كان للعون أثر عمل في الملفات (استقبال أو مراجعة أو تغيير حالة)
                    حفاظًا على سجل التدقيق، وفي تلك الحالة اكتفِ بالتجميد.
                </ConfirmDialog>
            )}
        </div>
    );
}