import { useLayoutEffect, useState } from 'react';

const MARGIN = 8; // مسافة أمان من حافة الشاشة

/** أقرب أصل يقصّ محتواه بالتمرير (مثل جسم نافذة منبثقة)، أو null */
function clippingAncestor(el) {
    for (let node = el.parentElement; node && node !== document.body; node = node.parentElement) {
        const { overflowY } = getComputedStyle(node);
        if (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'hidden') return node;
    }
    return null;
}

/**
 * المساحة المرئية فعلًا: الشاشة بعد لوحة المفاتيح (visualViewport)، تحت الشريط العلوي اللاصق،
 * وداخل حاوية التمرير التي يقع فيها الحقل (نافذة منبثقة مثلًا).
 */
function visibleArea(anchor) {
    const vv = window.visualViewport;
    let top = vv ? vv.offsetTop : 0;
    let bottom = top + (vv ? vv.height : window.innerHeight);
    const left = vv ? vv.offsetLeft : 0;
    const right = left + (vv ? vv.width : window.innerWidth);

    const header = document.querySelector('header');
    if (header && !anchor.closest('[role="dialog"]')) {
        top = Math.max(top, header.getBoundingClientRect().bottom);
    }

    const clip = clippingAncestor(anchor);
    if (clip) {
        const r = clip.getBoundingClientRect();
        top = Math.max(top, r.top);
        bottom = Math.min(bottom, r.bottom);
    }

    return { top, bottom, left, right };
}

/**
 * موضع لوحة منبثقة (قائمة اختيار، تقويم، قائمة إجراءات) حتى لا تخرج من الشاشة على الهاتف:
 * - side: تُفتح تحت الحقل، أو فوقه إن كانت المساحة فوقه أكبر ولا تتسع تحته.
 * - maxHeight: أقصى ارتفاع يتسع في الجهة المختارة (تتمرر اللوحة داخله).
 * - align: 'right' أو 'left' للوحة أعرض من الحقل، حتى لا تتجاوز حافة الشاشة.
 * scrollIntoView: يرفع الحقل إلى أعلى الشاشة قبل الفتح إن لم تتسع اللوحة (مفيد قبل ظهور لوحة المفاتيح).
 */
export function usePopover(anchorRef, panelRef, open, { preferred = 320, gap = 8, scrollIntoView = false } = {}) {
    const [pos, setPos] = useState({ side: 'bottom', maxHeight: preferred, align: 'right' });

    useLayoutEffect(() => {
        if (!open) return undefined;
        const anchor = anchorRef.current;
        if (!anchor) return undefined;

        if (scrollIntoView && !anchor.closest('[role="dialog"]')) {
            const area = visibleArea(anchor);
            const r = anchor.getBoundingClientRect();
            if (area.bottom - r.bottom - gap - MARGIN < preferred) {
                window.scrollBy({ top: r.top - area.top - 12, behavior: 'auto' });
            }
        }

        let frame = 0;
        const compute = () => {
            frame = 0;
            const area = visibleArea(anchor);
            const r = anchor.getBoundingClientRect();
            const below = area.bottom - r.bottom - gap - MARGIN;
            const above = r.top - area.top - gap - MARGIN;
            const side = below >= preferred || below >= above ? 'bottom' : 'top';
            const space = side === 'bottom' ? below : above;
            const maxHeight = Math.round(Math.max(140, Math.min(preferred, space)));

            // اللوحة مثبّتة يمين الحقل (RTL)؛ إن تجاوزت الحافة اليسرى نثبّتها يساره
            const width = panelRef.current?.offsetWidth || 0;
            const align = width && r.right - width < area.left + MARGIN && r.left + width <= area.right - MARGIN ? 'left' : 'right';

            setPos((prev) => (prev.side === side && prev.maxHeight === maxHeight && prev.align === align ? prev : { side, maxHeight, align }));
        };
        const schedule = () => {
            if (!frame) frame = requestAnimationFrame(compute);
        };

        compute();
        const vv = window.visualViewport;
        vv?.addEventListener('resize', schedule);
        vv?.addEventListener('scroll', schedule);
        window.addEventListener('resize', schedule);
        window.addEventListener('scroll', schedule, true);

        return () => {
            cancelAnimationFrame(frame);
            vv?.removeEventListener('resize', schedule);
            vv?.removeEventListener('scroll', schedule);
            window.removeEventListener('resize', schedule);
            window.removeEventListener('scroll', schedule, true);
        };
    }, [open, anchorRef, panelRef, preferred, gap, scrollIntoView]);

    return pos;
}
