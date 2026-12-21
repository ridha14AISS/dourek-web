import { useEffect, useState } from 'react';
import api from '../services/api';
import { DourekIcon } from './BrandLogo';
import { Bone } from './Skeleton';

/* الألوان من أنماط الموقع نفسها (خلفية body و.nav-pill و.card في الوضعين)، والوضع الليلي
 * يُطبَّق في index.html قبل الرسم، فيظهر الهيكل بنفس وضع الموقع. */

const RETRY_MS = 3000;
const REQUEST_TIMEOUT_MS = 70000; // استيقاظ الخادم المجاني (Render) قد يستغرق نحو دقيقة
const SLOW_AFTER_MS = 4000; // بعدها نشرح للزائر سبب الانتظار

/** يسأل الخادم عن حالته (/up) حتى يجيب؛ fetch مباشر بلا اعتراضات axios */
async function serverIsUp(signal) {
    const base = String(api.defaults.baseURL || '').replace(/\/$/, '');
    const res = await fetch(`${base}/up`, { headers: { Accept: 'application/json' }, cache: 'no-store', signal });
    return res.ok;
}

/** هيكل الموقع: شريط علوي وعنوان وبطاقات رمادية تنبض مكان المحتوى */
function SkeletonPage({ slow }) {
    return (
        <div className="min-h-dvh" role="status" aria-busy="true" aria-live="polite">
            {/* الشريط العلوي */}
            <div className="px-3 pt-3">
                <div className="nav-pill mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2.5">
                    <div className="flex items-center gap-2">
                        <DourekIcon className="h-9 w-9" />
                        <Bone className="hidden h-4 w-24 sm:block" />
                    </div>
                    <Bone className="hidden h-9 w-44 rounded-full md:block" />
                    <div className="flex items-center gap-2">
                        <Bone className="h-9 w-9 rounded-full" />
                        <Bone className="h-9 w-9 rounded-full" />
                        <Bone className="hidden h-9 w-24 rounded-full sm:block" />
                    </div>
                </div>
            </div>

            <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:py-10">
                {/* أعلى الصفحة حتى يُرى على الهاتف دون تمرير */}
                <p className={`text-center text-sm font-medium text-slate-600 transition-opacity duration-500 dark:text-slate-300 ${slow ? 'opacity-100' : 'opacity-0'}`}>
                    جارٍ تشغيل الخادم… قد يستغرق ذلك دقيقة في أول زيارة.
                </p>

                {/* العنوان */}
                <div className="flex flex-wrap items-end justify-between gap-4">
                    <div className="space-y-2.5">
                        <Bone className="h-7 w-56 sm:w-72" />
                        <Bone className="h-4 w-40" />
                    </div>
                    <Bone className="h-11 w-32 rounded-xl" />
                </div>

                {/* بطاقة عريضة */}
                <div className="card space-y-4">
                    <Bone className="h-5 w-28" />
                    <Bone className="h-12 w-full rounded-xl" />
                    <div className="grid gap-3 sm:grid-cols-2">
                        <Bone className="h-10 w-full" />
                        <Bone className="h-10 w-full" />
                    </div>
                </div>

                {/* بطاقتان */}
                <div className="grid gap-4 md:grid-cols-2">
                    {[0, 1].map((i) => (
                        <div key={i} className="card space-y-4">
                            <div className="flex items-start justify-between gap-3">
                                <div className="space-y-2">
                                    <Bone className="h-4 w-32" />
                                    <Bone className="h-3 w-20" />
                                </div>
                                <Bone className="h-6 w-20 rounded-full" />
                            </div>
                            <Bone className="h-2 w-full" />
                            <div className="flex gap-3">
                                <Bone className="h-20 w-20 shrink-0 rounded-xl" />
                                <div className="flex-1 space-y-2 pt-1">
                                    <Bone className="h-3.5 w-3/4" />
                                    <Bone className="h-3 w-1/2" />
                                    <Bone className="h-3 w-2/5" />
                                </div>
                            </div>
                        </div>
                    ))}
                </div>

                <span className="sr-only">جارٍ تحميل دورك...</span>
            </main>
        </div>
    );
}

/**
 * يُبقي الموقع كاملًا على هيكل التحميل حتى يجيب الخادم (يستيقظ الخادم المجاني بعد خموله)،
 * ثم يعرض الموقع. يعيد المحاولة كل بضع ثوانٍ، ولا يعرض صفحات تفشل طلباتها لأن الخادم نائم.
 */
export default function ServerGate({ children }) {
    const [ready, setReady] = useState(false);
    const [slow, setSlow] = useState(false);

    useEffect(() => {
        let alive = true;
        let retry = 0;
        let controller = null;
        const slowTimer = setTimeout(() => alive && setSlow(true), SLOW_AFTER_MS);

        async function attempt() {
            controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
            try {
                if (await serverIsUp(controller.signal)) {
                    if (alive) setReady(true);
                    return;
                }
            } catch {
                // الخادم لم يجب بعد (نائم أو يستيقظ أو انقطاع): نعيد المحاولة
            } finally {
                clearTimeout(timeout);
            }
            if (alive) retry = setTimeout(attempt, RETRY_MS);
        }

        attempt();

        return () => {
            alive = false;
            clearTimeout(slowTimer);
            clearTimeout(retry);
            controller?.abort();
        };
    }, []);

    return ready ? children : <SkeletonPage slow={slow} />;
}
