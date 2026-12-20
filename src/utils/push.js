import api from '../services/api';

/**
 * إشعارات الهاتف (Web Push).
 * - supported: المتصفح يدعمها.
 * - ios-install: آيفون/آيباد خارج التطبيق المثبّت؛ Safari لا يسمح بها إلا بعد «إضافة إلى الشاشة الرئيسية».
 * - unsupported: متصفح قديم أو لا يدعمها.
 */
export function pushSupport() {
    if (typeof window === 'undefined') return 'unsupported';

    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent)
        || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const standalone = window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;

    if (ios && !standalone) return 'ios-install';
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported';

    return 'supported';
}

export function pushPermission() {
    return typeof Notification === 'undefined' ? 'default' : Notification.permission;
}

async function readyRegistration() {
    if (!(await navigator.serviceWorker.getRegistration())) {
        await navigator.serviceWorker.register('/sw.js');
    }
    return navigator.serviceWorker.ready;
}

/** اشتراك هذا الجهاز الحالي (أو null) */
export async function currentSubscription() {
    if (pushSupport() !== 'supported') return null;
    const registration = await navigator.serviceWorker.getRegistration();
    return registration ? registration.pushManager.getSubscription() : null;
}

function keyToBytes(base64url) {
    const padded = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
    return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

function sameKey(subscription, publicKey) {
    const current = subscription.options?.applicationServerKey;
    if (!current) return true; // متصفحات لا تكشف المفتاح: نفترض التطابق
    const a = new Uint8Array(current);
    const b = keyToBytes(publicKey);
    return a.length === b.length && a.every((byte, i) => byte === b[i]);
}

/** يرسل اشتراك الجهاز إلى الخادم (يُستعمل عند التفعيل وعند مزامنة اشتراك موجود) */
export async function saveSubscription(subscription) {
    const json = subscription.toJSON();
    const encodings = window.PushManager?.supportedContentEncodings || ['aes128gcm'];

    await api.post('/citizen/push/subscriptions', {
        endpoint: json.endpoint,
        keys: json.keys,
        contentEncoding: encodings.includes('aes128gcm') ? 'aes128gcm' : 'aesgcm',
    });
}

/**
 * يطلب الإذن ثم يشترك ويسجّل الجهاز. يُستدعى مباشرة من ضغطة زر
 * (Safari يرفض طلب الإذن خارج تفاعل المستخدم). يرمي Error('denied') عند الرفض.
 */
export async function enablePush(publicKey) {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
        throw new Error(permission === 'denied' ? 'denied' : 'dismissed');
    }

    const registration = await readyRegistration();
    let subscription = await registration.pushManager.getSubscription();

    // اشتراك قديم بمفتاح خادم مختلف لن تصله إشعاراتنا: نستبدله
    if (subscription && !sameKey(subscription, publicKey)) {
        await subscription.unsubscribe();
        subscription = null;
    }

    subscription ??= await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: keyToBytes(publicKey),
    });

    await saveSubscription(subscription);

    return subscription;
}

/** يوقف الإشعارات على هذا الجهاز (الخادم ثم المتصفح) */
export async function disablePush() {
    const subscription = await currentSubscription();
    if (!subscription) return;

    try {
        await api.delete('/citizen/push/subscriptions', { data: { endpoint: subscription.endpoint } });
    } finally {
        await subscription.unsubscribe().catch(() => {});
    }
}
