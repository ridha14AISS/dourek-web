import { useEffect, useRef } from 'react';

const SIZES = { md: 'max-w-lg', lg: 'max-w-3xl' };
const stack = [];

export default function Modal({ title, onClose, size = 'md', children }) {
    const closeRef = useRef(onClose);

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
            className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-4 sm:items-center"
            onClick={() => closeRef.current()}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label={title}
                className={`max-h-[90vh] w-full ${SIZES[size] || SIZES.md} overflow-y-auto rounded-2xl bg-white p-6 shadow-xl`}
                onClick={(e) => e.stopPropagation()}
            >
                <h2 className="mb-4 text-lg font-bold">{title}</h2>
                {children}
            </div>
        </div>
    );
}