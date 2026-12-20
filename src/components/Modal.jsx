import { useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { gsap } from 'gsap';
import { reducedMotion } from '../utils/motion';

const SIZES = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-3xl' };
const stack = [];
const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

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
        const dialog = dialogRef.current;
        const opener = document.activeElement; // نعيد التركيز إليه عند الإغلاق
        stack.push(token);
        document.body.style.overflow = 'hidden';

        const focusables = () =>
            [...dialog.querySelectorAll(FOCUSABLE)].filter((el) => !el.hasAttribute('hidden') && el.getClientRects().length > 0);

        // يدخل التركيز النافذة: أول عنصر قابل للتركيز، وإلا النافذة نفسها
        (focusables()[0] ?? dialog).focus({ preventScroll: true });

        function handleKey(e) {
            if (stack[stack.length - 1] !== token) return;

            if (e.key === 'Escape') {
                closeRef.current();
                return;
            }

            if (e.key !== 'Tab') return;

            // حبس Tab داخل النافذة (WCAG 2.4.3)
            const items = focusables();
            if (items.length === 0) {
                e.preventDefault();
                dialog.focus();
                return;
            }
            const first = items[0];
            const last = items[items.length - 1];
            const active = document.activeElement;

            if (!dialog.contains(active)) {
                e.preventDefault();
                first.focus();
            } else if (e.shiftKey && (active === first || active === dialog)) {
                e.preventDefault();
                last.focus();
            } else if (!e.shiftKey && active === last) {
                e.preventDefault();
                first.focus();
            }
        }

        document.addEventListener('keydown', handleKey);

        return () => {
            document.removeEventListener('keydown', handleKey);
            stack.splice(stack.indexOf(token), 1);
            if (stack.length === 0) {
                document.body.style.overflow = '';
            }
            if (opener && opener.isConnected && typeof opener.focus === 'function') {
                opener.focus({ preventScroll: true });
            }
        };
    }, []);

    // portal إلى body: خارج سياق تكديس <main> (z-10) فيعلو النافبار (z-40) والتذييل
    return createPortal(
        <div
            ref={overlayRef}
            className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-900/70 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:items-center sm:p-4"
            onClick={() => closeRef.current()}
        >
            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                tabIndex={-1}
                aria-label={title}
                className={`max-h-[90vh] max-h-[90dvh] w-full ${SIZES[size] || SIZES.md} overflow-y-auto overscroll-contain rounded-2xl outline-none border border-slate-200 bg-white p-5 shadow-xl sm:p-6 dark:border-white/10 dark:bg-[#131f1a] dark:text-slate-100`}
                onClick={(e) => e.stopPropagation()}
            >
                <h2 className="mb-4 text-lg font-bold text-slate-800 dark:text-white">{title}</h2>
                {children}
            </div>
        </div>,
        document.body,
    );
}