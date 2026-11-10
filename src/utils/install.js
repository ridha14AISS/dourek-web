import { useEffect, useState } from 'react';

/**
 * تثبيت «دورك» كتطبيق على الهاتف أو الحاسوب (PWA).
 *
 * المتصفحات المبنية على Chromium ترسل حدث beforeinstallprompt قبل أن تُركَّب React غالبًا،
 * لذا يُلتقط مبكرًا في main.jsx عبر captureInstallPrompt() ويُحفظ هنا.
 * Safari على iPhone/iPad لا يدعم الحدث، فيُعرض للمستخدم دليل «أضف إلى الشاشة الرئيسية».
 */

const EVENT = 'dourek:install-changed';
let deferredPrompt = null;

export function captureInstallPrompt() {
    if (typeof window === 'undefined') return;

    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault(); // نعرض زرنا بدل الشريط الافتراضي
        deferredPrompt = e;
        window.dispatchEvent(new Event(EVENT));
    });

    window.addEventListener('appinstalled', () => {
        deferredPrompt = null;
        window.dispatchEvent(new Event(EVENT));
    });
}

export function isStandalone() {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

/** 'ios' | 'android' | 'desktop' */
export function detectPlatform() {
    if (typeof navigator === 'undefined') return 'desktop';
    const ua = navigator.userAgent;
    // iPadOS يقدّم نفسه كـ Mac لكنه يدعم اللمس
    const iPadOS = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
    if (/iPhone|iPad|iPod/.test(ua) || iPadOS) return 'ios';
    if (/Android/.test(ua)) return 'android';
    return 'desktop';
}

function computeStatus() {
    if (isStandalone()) return 'installed';
    if (deferredPrompt) return 'prompt';
    return 'manual';
}

/**
 * status:
 *  - 'installed': يعمل كتطبيق الآن، لا داعي لإظهار شيء
 *  - 'prompt': المتصفح يتيح التثبيت بنقرة واحدة
 *  - 'manual': نعرض خطوات التثبيت اليدوي (Safari، Firefox…)
 */
export function useInstallApp() {
    const [status, setStatus] = useState(computeStatus);

    useEffect(() => {
        const update = () => setStatus(computeStatus());
        window.addEventListener(EVENT, update);
        const mq = window.matchMedia?.('(display-mode: standalone)');
        mq?.addEventListener?.('change', update);
        return () => {
            window.removeEventListener(EVENT, update);
            mq?.removeEventListener?.('change', update);
        };
    }, []);

    async function promptInstall() {
        if (!deferredPrompt) return 'unavailable';
        const ev = deferredPrompt;
        deferredPrompt = null;
        ev.prompt();
        const { outcome } = await ev.userChoice; // 'accepted' | 'dismissed'
        if (outcome !== 'accepted') {
            // أعاد الرفض: يمكن إعادة المحاولة لاحقًا بالحدث نفسه في بعض المتصفحات
            deferredPrompt = ev;
        }
        window.dispatchEvent(new Event(EVENT));
        return outcome;
    }

    return { status, platform: detectPlatform(), promptInstall };
}
