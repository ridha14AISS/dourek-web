import { useEffect, useState } from 'react';
import { BellRing, BellOff, Smartphone } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { currentSubscription, disablePush, enablePush, pushPermission, pushSupport, saveSubscription } from '../utils/push';

/**
 * بطاقة «إشعارات الهاتف» في فضاء المواطن: تفعيل/إيقاف الإشعارات على هذا الجهاز وإرسال إشعار تجريبي.
 * لا تظهر إن لم تُضبط مفاتيح الإشعارات على الخادم.
 */
export default function PushCard() {
    const [server, setServer] = useState(null); // {enabled, public_key}
    const [subscribed, setSubscribed] = useState(false);
    const [permission, setPermission] = useState(pushPermission());
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const support = pushSupport();

    useEffect(() => {
        let active = true;

        (async () => {
            try {
                const { data } = await api.get('/citizen/push');
                if (!active) return;
                setServer(data);

                const subscription = await currentSubscription();
                if (!active) return;
                setSubscribed(Boolean(subscription));

                // اشتراك موجود في المتصفح: نعيد تسجيله بصمت (بعد دخول جديد من نفس الجهاز مثلًا)
                if (subscription && data.enabled && pushPermission() === 'granted') {
                    saveSubscription(subscription).catch(() => {});
                }
            } catch {
                if (active) setServer({ enabled: false });
            }
        })();

        return () => {
            active = false;
        };
    }, []);

    if (!server?.enabled) {
        return null;
    }

    async function turnOn() {
        setBusy(true);
        setError('');
        setMessage('');
        try {
            await enablePush(server.public_key);
            setSubscribed(true);
            setMessage('تم تفعيل الإشعارات على هذا الجهاز ✓');
        } catch (err) {
            if (err?.message === 'denied') {
                setError('رفضتَ إذن الإشعارات. فعّله من إعدادات المتصفح لهذا الموقع ثم أعد المحاولة.');
            } else if (err?.message === 'dismissed') {
                setError('لم تُمنح الموافقة. اضغط الزر مرة أخرى واختر «سماح».');
            } else if (err?.isAxiosError) {
                setError(getErrorMessage(err));
            } else {
                // خطأ من المتصفح نفسه (تصفح خاص، أو خدمة الإشعارات غير متاحة فيه)
                setError('تعذّر تفعيل الإشعارات في هذا المتصفح. إن كنت في التصفح الخاص فافتح الموقع في نافذة عادية، أو جرّب Chrome.');
            }
        } finally {
            setPermission(pushPermission());
            setBusy(false);
        }
    }

    async function turnOff() {
        setBusy(true);
        setError('');
        setMessage('');
        try {
            await disablePush();
            setSubscribed(false);
            setMessage('أُوقفت الإشعارات على هذا الجهاز.');
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setBusy(false);
        }
    }

    async function sendTest() {
        setBusy(true);
        setError('');
        setMessage('');
        try {
            await api.post('/citizen/push/test');
            setMessage('أُرسل إشعار تجريبي، يفترض أن يظهر على جهازك خلال ثوانٍ.');
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setBusy(false);
        }
    }

    return (
        <section className="card space-y-3" aria-labelledby="push-title">
            <h2 id="push-title" className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                <Smartphone className="h-5 w-5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                إشعارات الهاتف
            </h2>

            {support === 'ios-install' && (
                <p className="text-sm text-slate-600 dark:text-slate-400">
                    على الآيفون تصل الإشعارات بعد تثبيت التطبيق: اضغط زر المشاركة في Safari ثم «إضافة إلى الشاشة
                    الرئيسية»، وافتح «دورك» من الشاشة الرئيسية وفعّل الإشعارات من هنا.
                </p>
            )}

            {support === 'unsupported' && (
                <p className="text-sm text-slate-600 dark:text-slate-400">
                    هذا المتصفح لا يدعم إشعارات الهاتف. جرّب Chrome على أندرويد، أو ثبّت التطبيق على الآيفون. ستجد
                    إشعاراتك دائمًا في الجرس أعلى الصفحة.
                </p>
            )}

            {support === 'supported' && (
                <>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                        {subscribed
                            ? 'الإشعارات مفعّلة على هذا الجهاز: تصلك تذكيرات مواعيدك وخبر جهوزية وثيقتك حتى والتطبيق مغلق.'
                            : 'فعّلها ليصلك على هاتفك تذكير موعدك وخبر جهوزية وثيقتك، حتى والتطبيق مغلق.'}
                    </p>

                    {permission === 'denied' && !subscribed && (
                        <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
                            إذن الإشعارات مرفوض لهذا الموقع. افتح إعدادات الموقع في المتصفح (رمز القفل بجانب العنوان)
                            واسمح بالإشعارات، ثم أعد تحميل الصفحة.
                        </div>
                    )}

                    {message && <div className="rounded-xl bg-emerald-50 px-3 py-2.5 text-sm text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-200">{message}</div>}
                    {error && <div className="alert-error">{error}</div>}

                    <div className="flex flex-wrap gap-2">
                        {subscribed ? (
                            <>
                                <button type="button" className="btn-secondary" onClick={sendTest} disabled={busy}>
                                    <BellRing className="h-4 w-4" aria-hidden="true" />
                                    إرسال إشعار تجريبي
                                </button>
                                <button type="button" className="btn-secondary" onClick={turnOff} disabled={busy}>
                                    <BellOff className="h-4 w-4" aria-hidden="true" />
                                    إيقاف على هذا الجهاز
                                </button>
                            </>
                        ) : (
                            <button type="button" className="btn-primary" onClick={turnOn} disabled={busy || permission === 'denied'}>
                                <BellRing className="h-4 w-4" aria-hidden="true" />
                                {busy ? 'جارٍ التفعيل...' : 'تفعيل الإشعارات على هذا الجهاز'}
                            </button>
                        )}
                    </div>
                </>
            )}
        </section>
    );
}
