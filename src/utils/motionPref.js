const KEY = 'dourek-motion';
const EVENT = 'dourek-motion';

/** هل أوقف المستخدم الحركات يدويًا؟ (WCAG 2.2.2: زر إيقاف للحركة التلقائية) */
export function motionPaused() {
    try {
        return localStorage.getItem(KEY) === 'off';
    } catch {
        return false;
    }
}

/** يعكس التفضيل على <html data-motion> ليوقف CSS الحركات الدائمة (مثل ping) */
export function applyMotionPref() {
    document.documentElement.setAttribute('data-motion', motionPaused() ? 'off' : 'on');
}

export function setMotionPaused(off) {
    try {
        localStorage.setItem(KEY, off ? 'off' : 'on');
    } catch {
        // التخزين غير متاح: يبقى التفضيل لهذه الجلسة فقط عبر الحدث
    }
    document.documentElement.setAttribute('data-motion', off ? 'off' : 'on');
    window.dispatchEvent(new Event(EVENT));
}

export const MOTION_EVENT = EVENT;
