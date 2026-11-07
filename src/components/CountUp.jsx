import { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { reducedMotion } from '../utils/motion';

/** رقم يعدّ من 0 إلى قيمته عند الظهور أو التغيّر. */
export default function CountUp({ value, suffix = '', className = '' }) {
    const ref = useRef(null);
    const target = Number(value) || 0;

    useLayoutEffect(() => {
        const el = ref.current;
        if (!el || reducedMotion()) return undefined;

        const state = { n: 0 };
        const tween = gsap.to(state, {
            n: target,
            duration: 1.1,
            ease: 'power2.out',
            onUpdate: () => {
                el.textContent = `${Math.round(state.n)}${suffix}`;
            },
        });

        return () => {
            tween.kill();
            el.textContent = `${target}${suffix}`;
        };
    }, [target, suffix]);

    return (
        <span ref={ref} className={`tabular-nums ${className}`}>
            {target}
            {suffix}
        </span>
    );
}
