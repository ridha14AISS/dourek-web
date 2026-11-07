import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function cameraMessage(err) {
    const text = String(err?.message || err);

    if (/NotAllowed|Permission/i.test(text)) {
        return 'تم رفض إذن الكاميرا. اسمح للموقع باستعمالها من أيقونة القفل بجانب العنوان ثم أعد المحاولة.';
    }
    if (/NotFound|device not found/i.test(text)) {
        return 'لم يتم العثور على كاميرا في هذا الجهاز.';
    }
    if (/NotReadable|Could not start video/i.test(text)) {
        return 'الكاميرا مستعملة من تطبيق آخر. أغلقه ثم أعد المحاولة.';
    }
    return 'تعذّر تشغيل الكاميرا. استعمل إدخال الرمز يدويًا.';
}

const NO_CAMERA_MESSAGE =
    'الكاميرا غير متاحة على هذا الاتصال. تعمل الكاميرا على localhost أو على موقع https فقط. استعمل إدخال الرمز يدويًا.';

export default function QrScanner({ onScan }) {
    const hostRef = useRef(null);
    const lockedRef = useRef(false);
    const lastHintAt = useRef(0);
    const onScanRef = useRef(onScan);

    const cameraMissing = typeof navigator !== 'undefined' && !navigator.mediaDevices?.getUserMedia;
    const [status, setStatus] = useState(cameraMissing ? 'error' : 'starting'); // starting | running | error
    const [error, setError] = useState(cameraMissing ? NO_CAMERA_MESSAGE : '');
    const [hint, setHint] = useState('');

    useEffect(() => {
        onScanRef.current = onScan;
    }, [onScan]);

    useEffect(() => {
        if (!navigator.mediaDevices?.getUserMedia) {
            return undefined;
        }

        const host = hostRef.current;
        const element = document.createElement('div');
        element.id = `qr-reader-${Math.random().toString(36).slice(2)}`;
        host.appendChild(element);

        const scanner = new Html5Qrcode(element.id, { verbose: false });
        let cancelled = false;

        const starting = scanner
            .start(
                { facingMode: 'environment' },
                {
                    fps: 10,
                    qrbox: (width, height) => {
                        const side = Math.floor(Math.min(width, height) * 0.7);
                        return { width: side, height: side };
                    },
                },
                (decodedText) => {
                    if (lockedRef.current) {
                        return;
                    }

                    const token = decodedText.trim().toLowerCase();

                    if (!UUID_RE.test(token)) {
                        const now = Date.now();
                        if (now - lastHintAt.current > 1500) {
                            lastHintAt.current = now;
                            setHint('هذا الرمز ليس رمز موعد من «دورك». جرّب الوصل الصحيح.');
                        }
                        return;
                    }

                    lockedRef.current = true;
                    if (navigator.vibrate) {
                        navigator.vibrate(120);
                    }
                    onScanRef.current(token);
                },
                () => { }
            )
            .then(() => {
                if (!cancelled) setStatus('running');
            })
            .catch((err) => {
                if (!cancelled) {
                    setStatus('error');
                    setError(cameraMessage(err));
                }
            });

        return () => {
            cancelled = true;
            starting
                .then(() => scanner.stop())
                .then(() => scanner.clear())
                .catch(() => { })
                .finally(() => element.remove());
        };
    }, []);

    return (
        <div className="space-y-3">
            <div className="relative overflow-hidden rounded-xl bg-slate-900">
                <div ref={hostRef} className="min-h-[16rem] w-full" />
                {status === 'starting' && (
                    <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-white/80">
                        جارٍ تشغيل الكاميرا...
                    </p>
                )}
            </div>

            {status === 'error' && <div className="alert-error">{error}</div>}

            {hint && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                    {hint}
                </div>
            )}

            {status === 'running' && (
                <p className="text-center text-xs text-slate-500">وجّه الكاميرا نحو رمز QR في الوصل.</p>
            )}
        </div>
    );
}