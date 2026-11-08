import { useLayoutEffect } from 'react';
import { gsap } from 'gsap';
import { motionPaused } from './motionPref';

/** هل يفضّل المستخدم تقليل الحركة؟ (إعداد النظام أو زر الإيقاف اليدوي) */
export const reducedMotion = () =>
    typeof window !== 'undefined' &&
    (Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) || motionPaused());

/**
 * دخول متتابع لعناصر داخل حاوية، يعمل عند تغيّر `deps` (تحميل بيانات، تغيير تبويب...).
 * ليس مرتبطاً بالتمرير؛ ويرجع كل شيء لحالته عند التنظيف.
 */
export function useStagger(ref, selector, deps, options = {}) {
    useLayoutEffect(() => {
        const root = ref.current;
        if (!root || reducedMotion()) return undefined;

        const ctx = gsap.context(() => {
            const targets = root.querySelectorAll(selector);
            if (!targets.length) return;
            gsap.from(targets, {
                y: 16,
                opacity: 0,
                duration: 0.55,
                ease: 'power3.out',
                stagger: 0.06,
                clearProps: 'transform,opacity',
                ...options,
            });
        }, root);

        return () => ctx.revert();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, deps);
}

/** انتقال أفقي لمحتوى خطوة جديدة (RTL: التقدّم يدخل من اليسار). */
export function useStepSlide(ref, step) {
    useLayoutEffect(() => {
        const root = ref.current;
        if (!root || reducedMotion()) return undefined;

        const ctx = gsap.context(() => {
            gsap.from(root.children, {
                x: -28,
                opacity: 0,
                duration: 0.45,
                ease: 'power3.out',
                stagger: 0.05,
                clearProps: 'transform,opacity',
            });
        }, root);

        return () => ctx.revert();
    }, [ref, step]);
}
