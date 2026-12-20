import { useEffect, useRef } from 'react';

/** تغيّر شيء في الحساب (من جهاز آخر، أو من العون، أو من المجدول): الصفحات المفتوحة تعيد التحميل */
export const SYNC_EVENT = 'dourek:sync';

/** نجح طلب يغيّر بيانات من هذا التبويب: نُعلم بقية التبويبات وندقق البصمة فورًا */
export const MUTATED_EVENT = 'dourek:mutated';

/** يستدعي callback (تحميل صامت لبيانات الصفحة) كلما تغيّر الحساب على جهاز أو تبويب آخر */
export function useOnSync(callback) {
    const ref = useRef(callback);

    useEffect(() => {
        ref.current = callback;
    });

    useEffect(() => {
        const handler = () => ref.current?.();
        window.addEventListener(SYNC_EVENT, handler);
        return () => window.removeEventListener(SYNC_EVENT, handler);
    }, []);
}
