import { useEffect } from 'react';

/**
 * يشغّل `fn` بعد التركيب (وعند تغيّر deps) مؤجَّلًا إلى microtask:
 * لا setState متزامن داخل الـeffect، ويُلغى الاستدعاء عند التنظيف
 * (فلا جلب مزدوج في StrictMode ولا تحديث بعد إلغاء الاشتراك).
 */
export function useDeferredEffect(fn, deps) {
    useEffect(() => {
        let active = true;
        Promise.resolve().then(() => {
            if (active) fn();
        });
        return () => {
            active = false;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, deps);
}
