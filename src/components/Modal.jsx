import { useEffect, useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { reducedMotion } from '../utils/motion';

const SIZES = { md: 'max-w-lg', lg: 'max-w-3xl' };
const stack = [];

export default function Modal({ title, onClose, size = 'md', children }) {
    const closeRef = useRef(onClose);
    const overlayRef = useRef(null);
    const dialogRef = useRef(null);

    useLayoutEffect(() => {
        if (reducedMotion()) return undefined;
        const ctx = gsap.context(() => {
            gsap.from(overlayRef.current, { opacity: 0, duration: 0.2, ease: 'none' });
            gsap.from(dialogRef.current, { y: 28, scale: 0.97, opacity: 0, duration: 0.4, ease: 'power3.out', clearProps: 'transform,opacity' });
        });
        return () => ctx.revert();
    }, []);

    useEffect(() => {
        closeRef.current = onClose;
    }, [onClose]);

    useEffect(() => {
        const token = {};
        stack.push(token);
        document.body.style.overflow = 'hidden';

        function handleKey(e) {
            if (e.key === 'Escape' && stack[stack.length - 1] === token) {
                closeRef.current();
            }
        }

        document.addEventListener('keydown', handleKey);

        return () => {
            document.removeEventListener('keydown', handleKey);
            stack.splice(stack.indexOf(token), 1);
            if (stack.length === 0) {
                document.body.style.overflow = '';
            }
        };
    }, []);

    return (
        <div
            ref={overlayRef}
            className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/70 p-4 sm:items-center"
            onClick={() => closeRef.current()}
        >
            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-label={title}
                className={`max-h-[90vh] w-full ${SIZES[size] || SIZES.md} overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-white/10 dark:bg-[#131f1a] dark:text-slate-100`}
                onClick={(e) => e.stopPropagation()}
            >
                <h2 className="mb-4 text-lg font-bold text-slate-800 dark:text-white">{title}</h2>
                {children}
            </div>
        </div>
    );
}