import { useEffect, useRef } from 'react';
import api from '../services/api';
import { useAuth } from '../context/useAuth';
import { MUTATED_EVENT, SYNC_EVENT } from '../utils/sync';

const INTERVAL_MS = 8000;

/**
 * مزامنة الحساب بين الأجهزة (هاتف، حاسوب، تبويبات) بلا خادم إضافي:
 * - يسأل الخادم عن «بصمة» الحساب كل بضع ثوانٍ والصفحة ظاهرة، وعند العودة إليها أو عودة الإنترنت؛
 * - إذا تغيرت البصمة: يحدّث بيانات المستخدم ويطلق SYNC_EVENT فتعيد الصفحات المفتوحة تحميل بياناتها بصمت؛
 * - بين تبويبات الجهاز نفسه: كل تغيير ناجح يُبلَّغ فورًا عبر BroadcastChannel.
 */
export default function LiveSync() {
    const { user, refreshUser } = useAuth();
    const userId = user?.id ?? null;
    const stampRef = useRef(null);
    const busyRef = useRef(false);

    useEffect(() => {
        stampRef.current = null;
        if (!userId) return undefined;

        let alive = true;
        const channel = 'BroadcastChannel' in window ? new BroadcastChannel('dourek-sync') : null;

        async function check() {
            if (busyRef.current || document.visibilityState !== 'visible') return;
            busyRef.current = true;
            try {
                const { data } = await api.get('/sync');
                if (!alive) return;
                if (stampRef.current && data.stamp !== stampRef.current) {
                    refreshUser().catch(() => {});
                    window.dispatchEvent(new Event(SYNC_EVENT));
                }
                stampRef.current = data.stamp;
            } catch {
                // انقطاع مؤقت: نعيد المحاولة في الدورة القادمة
            } finally {
                busyRef.current = false;
            }
        }

        const onVisible = () => {
            if (document.visibilityState === 'visible') check();
        };
        const onMutated = () => {
            channel?.postMessage('changed');
            setTimeout(check, 300);
        };
        const onMessage = () => check();

        check();
        const timer = setInterval(check, INTERVAL_MS);
        document.addEventListener('visibilitychange', onVisible);
        window.addEventListener('focus', onVisible);
        window.addEventListener('online', onVisible);
        window.addEventListener(MUTATED_EVENT, onMutated);
        channel?.addEventListener('message', onMessage);

        return () => {
            alive = false;
            clearInterval(timer);
            document.removeEventListener('visibilitychange', onVisible);
            window.removeEventListener('focus', onVisible);
            window.removeEventListener('online', onVisible);
            window.removeEventListener(MUTATED_EVENT, onMutated);
            channel?.close();
        };
    }, [userId, refreshUser]);

    return null;
}
