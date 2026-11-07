import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { reducedMotion } from '../utils/motion';

const GAP = 56; // المسافة بين النقاط (خانات المواعيد)
const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * خلفية «دورك»: شبكة خانات مواعيد تنبض فيها موجة تنتشر من المركز،
 * حلقتان رفيعتان تدوران ببطء، وإضاءة ناعمة تتبع المؤشر. كلها بـGSAP.
 */
export default function AmbientBackground() {
    const rootRef = useRef(null);
    const gridRef = useRef(null);
    const glowRef = useRef(null);

    useEffect(() => {
        const root = rootRef.current;
        const grid = gridRef.current;
        if (!root || !grid) return undefined;

        const still = reducedMotion();
        let ctx;
        let timer;

        function build() {
            ctx?.revert();
            grid.replaceChildren();

            const w = window.innerWidth;
            const h = window.innerHeight;
            const cols = Math.ceil(w / GAP) + 1;
            const rows = Math.ceil(h / GAP) + 1;
            const offX = (w - (cols - 1) * GAP) / 2;
            const offY = (h - (rows - 1) * GAP) / 2;

            grid.setAttribute('viewBox', `0 0 ${w} ${h}`);

            const dots = [];
            for (let r = 0; r < rows; r += 1) {
                for (let c = 0; c < cols; c += 1) {
                    const dot = document.createElementNS(SVG_NS, 'circle');
                    dot.setAttribute('cx', String(offX + c * GAP));
                    dot.setAttribute('cy', String(offY + r * GAP));
                    dot.setAttribute('r', '2');
                    grid.appendChild(dot);
                    dots.push(dot);
                }
            }

            gsap.set(dots, { opacity: 0.22, transformOrigin: '50% 50%' });
            if (still) return;

            ctx = gsap.context(() => {
                // موجة من المركز: النقطة تكبر وتضيء ثم ترجع
                gsap.to(dots, {
                    scale: 1.9,
                    opacity: 0.5,
                    fill: '#10b981',
                    duration: 1.1,
                    ease: 'sine.inOut',
                    yoyo: true,
                    repeat: -1,
                    repeatDelay: 3.2,
                    stagger: { grid: [cols, rows], from: 'center', amount: 3.4 },
                });

                // حلقتان تدوران ببطء
                gsap.to('[data-ring="a"]', { rotation: 360, duration: 90, ease: 'none', repeat: -1, transformOrigin: '50% 50%' });
                gsap.to('[data-ring="b"]', { rotation: -360, duration: 140, ease: 'none', repeat: -1, transformOrigin: '50% 50%' });
            }, root);
        }

        build();

        const onResize = () => {
            clearTimeout(timer);
            timer = setTimeout(build, 200);
        };
        window.addEventListener('resize', onResize);

        // إضاءة تتبع المؤشر (للأجهزة التي تدعم hover فقط)
        let move;
        const glow = glowRef.current;
        if (!still && glow && window.matchMedia('(hover: hover)').matches) {
            gsap.set(glow, { xPercent: -50, yPercent: -50, x: window.innerWidth / 2, y: window.innerHeight / 3, opacity: 0 });
            const qx = gsap.quickTo(glow, 'x', { duration: 0.9, ease: 'power3.out' });
            const qy = gsap.quickTo(glow, 'y', { duration: 0.9, ease: 'power3.out' });
            move = (e) => {
                qx(e.clientX);
                qy(e.clientY);
                gsap.to(glow, { opacity: 1, duration: 0.6, overwrite: 'auto' });
            };
            window.addEventListener('pointermove', move, { passive: true });
        }

        return () => {
            clearTimeout(timer);
            window.removeEventListener('resize', onResize);
            if (move) window.removeEventListener('pointermove', move);
            ctx?.revert();
        };
    }, []);

    return (
        <div ref={rootRef} aria-hidden="true" className="ambient-bg pointer-events-none fixed inset-0 z-0 overflow-hidden print:hidden">
            <svg ref={gridRef} className="ambient-grid absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice" />

            <svg className="ambient-rings absolute -top-40 -left-40 h-[34rem] w-[34rem]" viewBox="0 0 400 400" fill="none">
                <g data-ring="a">
                    <circle cx="200" cy="200" r="190" strokeWidth="1.2" strokeDasharray="2 10" />
                    <circle cx="200" cy="10" r="5" />
                </g>
                <g data-ring="b">
                    <circle cx="200" cy="200" r="140" strokeWidth="1.2" />
                    <circle cx="340" cy="200" r="4" />
                </g>
            </svg>

            <svg className="ambient-rings absolute -right-48 -bottom-48 h-[40rem] w-[40rem]" viewBox="0 0 400 400" fill="none">
                <g data-ring="b">
                    <circle cx="200" cy="200" r="190" strokeWidth="1.2" strokeDasharray="2 10" />
                    <circle cx="200" cy="10" r="5" />
                </g>
                <g data-ring="a">
                    <circle cx="200" cy="200" r="140" strokeWidth="1.2" />
                    <circle cx="60" cy="200" r="4" />
                </g>
            </svg>

            <div ref={glowRef} className="ambient-glow absolute top-0 left-0 h-[30rem] w-[30rem] rounded-full opacity-0" />
        </div>
    );
}
