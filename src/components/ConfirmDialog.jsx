import { useState } from 'react';
import Modal from './Modal';

export default function ConfirmDialog({
    title,
    children,
    confirmLabel = 'تأكيد',
    danger = false,
    onConfirm,
    onClose,
}) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    async function handleConfirm() {
        setBusy(true);
        setError('');

        try {
            await onConfirm();
        } catch (err) {
            setError(err.message || 'حدث خطأ غير متوقع.');
            setBusy(false);
        }
    }

    return (
        <Modal title={title} onClose={busy ? () => { } : onClose}>
            <div className="space-y-4">
                {error && <div className="alert-error">{error}</div>}

                <div className="text-sm text-slate-600 dark:text-slate-300">{children}</div>

                <div className="flex justify-end gap-2">
                    <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>
                        تراجع
                    </button>
                    <button
                        type="button"
                        onClick={handleConfirm}
                        disabled={busy}
                        className={
                            danger
                                ? 'inline-flex items-center justify-center rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-60'
                                : 'btn-primary'
                        }
                    >
                        {busy ? 'جارٍ التنفيذ...' : confirmLabel}
                    </button>
                </div>
            </div>
        </Modal>
    );
}