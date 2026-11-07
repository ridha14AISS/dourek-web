import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { Observer } from 'gsap/Observer';
import { InertiaPlugin } from 'gsap/InertiaPlugin';
import { reducedMotion } from '../utils/motion';

gsap.registerPlugin(Observer, InertiaPlugin);

const GAP = 56; // المسافة بين خانات المواعيد
const RADIUS = 190; // نصف قطر تأثير المؤشر
const PUSH = 20; // أقصى إزاحة لخانة قرب المؤشر
const LINK = GAP * 1.6; // أقصى مسافة لرسم خيط بين خانتين مضاءتين
const DPR_MAX = 2;

const THEMES = {
    light: { dot: [15, 110, 76], lit: [16, 185, 129], link: [15, 110, 76], ripple: [15, 110, 76] },
    dark: { dot: [52, 211, 153], lit: [110, 231, 183], link: [52, 211, 153], ripple: [52, 211, 153] },
};

const rgba = ([r, g, b], a) => `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;

/**
 * خلفية «دورك» التفاعلية (Canvas + GSAP):
 * - حقل خانات مواعيد يتنفّس بموجة هادئة من المركز حين لا تتحرك الفأرة
 * - المؤشر يعمل كعدسة: الخانات القريبة تُزاح وتضيء وتتصل بخيوط (شبكة الأدوار)
 * - الإضاءة تتبع المؤشر بنعومة وتنزلق بقصور ذاتي (Inertia) بعد توقفه
 * - النقر/اللمس يطلق موجة دائرية تمرّ على الخانات فتضيئها
 * - حلقتان في الزوايا تنزاحان بمنظور خفيف (parallax) مع الفأرة
 * كل شيء يتوقف مع prefers-reduced-motion ويبقى حقل الخانات ساكنًا.
 */
export default function AmbientBackground() {
    const rootRef = useRef(null);
    const canvasRef = useRef(null);
    const glowRef = useRef(null);
    const ringsARef = useRef(null);
    const ringsBRef = useRef(null);

    useEffect(() => {
        const root = rootRef.current;
        const canvas = canvasRef.current;
        const glow = glowRef.current;
        if (!root || !canvas) return undefined;

        const ctx = canvas.getContext('2d');
        const still = reducedMotion();
        const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

        let theme = document.documentElement.classList.contains('dark') ? THEMES.dark : THEMES.light;
        let w = 0;
        let h = 0;
        let dpr = 1;
        let dots = [];
        let cols = 0;
        let rows = 0;

        // المؤشر: الهدف الخام والموضع الناعم الذي يتبعه (quickTo يمنع إنشاء tween عند كل حركة)
        const target = { x: -9999, y: -9999, active: false };
        const cur = { x: -9999, y: -9999 };
        const curX = gsap.quickTo(cur, 'x', { duration: 0.4, ease: 'power3.out' });
        const curY = gsap.quickTo(cur, 'y', { duration: 0.4, ease: 'power3.out' });
        InertiaPlugin.track(cur, 'x,y');

        const ripples = [];
        const trail = [];
        let glide = null; // tween القصور الذاتي بعد توقف الفأرة

        if (import.meta.env.DEV) window.__dourekBg = { cur, target, ripples, trail };

        /* ---------- بناء الشبكة ---------- */
        function build() {
            w = window.innerWidth;
            h = window.innerHeight;
            dpr = Math.min(window.devicePixelRatio || 1, DPR_MAX);
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(h * dpr);
            canvas.style.width = `${w}px`;
            canvas.style.height = `${h}px`;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

            cols = Math.ceil(w / GAP) + 1;
            rows = Math.ceil(h / GAP) + 1;
            const offX = (w - (cols - 1) * GAP) / 2;
            const offY = (h - (rows - 1) * GAP) / 2;
            const cx = w / 2;
            const cy = h / 2;

            dots = [];
            for (let r = 0; r < rows; r += 1) {
                for (let c = 0; c < cols; c += 1) {
                    const bx = offX + c * GAP;
                    const by = offY + r * GAP;
                    dots.push({ bx, by, ox: 0, oy: 0, dc: Math.hypot(bx - cx, by - cy), lit: 0 });
                }
            }

            if (still) drawStatic();
        }

        function drawStatic() {
            ctx.clearRect(0, 0, w, h);
            ctx.fillStyle = rgba(theme.dot, 0.22);
            for (const d of dots) {
                ctx.beginPath();
                ctx.arc(d.bx, d.by, 1.8, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        /* ---------- الرسم في كل إطار ---------- */
        function render(time, deltaMs) {
            const dt = Math.min(deltaMs, 50) / 1000;
            ctx.clearRect(0, 0, w, h);

            const px = cur.x;
            const py = cur.y;
            const near = [];

            for (const d of dots) {
                const dx = d.bx - px;
                const dy = d.by - py;
                const dist = Math.hypot(dx, dy);

                // تنفّس هادئ من المركز (0..1)
                const wave = 0.5 + 0.5 * Math.sin(time * 1.1 - d.dc * 0.011);

                // تأثير المؤشر كعدسة: إزاحة للخارج + إضاءة
                const inf = dist < RADIUS ? 1 - dist / RADIUS : 0;
                const eased = inf * inf * (3 - 2 * inf); // smoothstep
                const push = eased * PUSH;
                const tx = dist > 0.001 ? (dx / dist) * push : 0;
                const ty = dist > 0.001 ? (dy / dist) * push : 0;
                d.ox += (tx - d.ox) * Math.min(1, dt * 9);
                d.oy += (ty - d.oy) * Math.min(1, dt * 9);

                // الموجات الدائرية تمرّ على الخانات
                let rip = 0;
                for (const rp of ripples) {
                    const dr = Math.hypot(d.bx - rp.x, d.by - rp.y) - rp.r;
                    rip = Math.max(rip, Math.exp(-(dr * dr) / (2 * 30 * 30)) * rp.a);
                }

                const lit = Math.max(eased, rip);
                d.lit = lit;
                const x = d.bx + d.ox;
                const y = d.by + d.oy;
                const size = 1.5 + wave * 0.5 + lit * 2.6;
                const alpha = 0.16 + wave * 0.1 + lit * 0.75;

                ctx.beginPath();
                ctx.arc(x, y, size, 0, Math.PI * 2);
                ctx.fillStyle = rgba(lit > 0.4 ? theme.lit : theme.dot, Math.min(1, alpha));
                ctx.fill();

                if (eased > 0.12) near.push({ x, y, lit: eased });
            }

            // شبكة الأدوار: خيوط بين الخانات المضاءة قرب المؤشر
            ctx.lineWidth = 1;
            for (let i = 0; i < near.length; i += 1) {
                for (let j = i + 1; j < near.length; j += 1) {
                    const a = near[i];
                    const b = near[j];
                    const dd = Math.hypot(a.x - b.x, a.y - b.y);
                    if (dd > LINK) continue;
                    const alpha = Math.min(a.lit, b.lit) * (1 - dd / LINK) * 0.7;
                    if (alpha < 0.03) continue;
                    ctx.strokeStyle = rgba(theme.link, alpha);
                    ctx.beginPath();
                    ctx.moveTo(a.x, a.y);
                    ctx.lineTo(b.x, b.y);
                    ctx.stroke();
                }
            }

            // ذيل المؤشر (مذنّب يتلاشى)
            for (let i = trail.length - 1; i >= 0; i -= 1) {
                trail[i].life -= dt * 1.8;
                if (trail[i].life <= 0) trail.splice(i, 1);
            }
            if (trail.length > 1) {
                ctx.lineCap = 'round';
                for (let i = 1; i < trail.length; i += 1) {
                    const p0 = trail[i - 1];
                    const p1 = trail[i];
                    ctx.strokeStyle = rgba(theme.lit, p1.life * 0.35);
                    ctx.lineWidth = 1 + p1.life * 2.5;
                    ctx.beginPath();
                    ctx.moveTo(p0.x, p0.y);
                    ctx.lineTo(p1.x, p1.y);
                    ctx.stroke();
                }
                ctx.lineWidth = 1;
            }

            // حلقات الموجات نفسها
            for (const rp of ripples) {
                ctx.strokeStyle = rgba(theme.ripple, rp.a * 0.75);
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
                ctx.stroke();
            }
            ctx.lineWidth = 1;
        }

        /* ---------- التفاعل ---------- */
        function ripple(x, y) {
            const rp = { x, y, r: 0, a: 1 };
            ripples.push(rp);
            gsap.to(rp, {
                r: Math.max(w, h) * 0.6,
                a: 0,
                duration: 1.7,
                ease: 'power2.out',
                onComplete: () => ripples.splice(ripples.indexOf(rp), 1),
            });
        }

        let glowOn = false;
        const glowX = glow ? gsap.quickTo(glow, 'x', { duration: 0.6, ease: 'power3.out' }) : null;
        const glowY = glow ? gsap.quickTo(glow, 'y', { duration: 0.6, ease: 'power3.out' }) : null;
        const ringAX = ringsARef.current ? gsap.quickTo(ringsARef.current, 'x', { duration: 1.2, ease: 'power2.out' }) : null;
        const ringAY = ringsARef.current ? gsap.quickTo(ringsARef.current, 'y', { duration: 1.2, ease: 'power2.out' }) : null;
        const ringBX = ringsBRef.current ? gsap.quickTo(ringsBRef.current, 'x', { duration: 1.4, ease: 'power2.out' }) : null;
        const ringBY = ringsBRef.current ? gsap.quickTo(ringsBRef.current, 'y', { duration: 1.4, ease: 'power2.out' }) : null;

        function moveTo(x, y) {
            target.x = x;
            target.y = y;
            target.active = true;
            glide?.kill(); // أوقف أي انزلاق سابق دون المساس بـquickTo
            glide = null;
            curX(x);
            curY(y);

            if (fine) {
                trail.push({ x, y, life: 1 });
                if (trail.length > 28) trail.shift();
            }

            if (glow) {
                glowX?.(x);
                glowY?.(y);
                if (!glowOn) {
                    glowOn = true;
                    gsap.to(glow, { opacity: 1, duration: 0.5, overwrite: 'auto' });
                }
            }

            // منظور الحلقات: انزياح خفيف معاكس
            const nx = (x / w - 0.5) * 2;
            const ny = (y / h - 0.5) * 2;
            ringAX?.(nx * -14);
            ringAY?.(ny * -10);
            ringBX?.(nx * 18);
            ringBY?.(ny * 12);
        }

        function leave() {
            target.active = false;
            if (glow && glowOn) {
                glowOn = false;
                gsap.to(glow, { opacity: 0, duration: 0.8, overwrite: 'auto' });
            }
            // يبتعد المؤشر الناعم بعيدًا فتعود الخانات إلى مواضعها
            glide?.kill();
            glide = null;
            curX(-9999);
            curY(-9999);
        }

        let observer;
        if (!still) {
            gsap.set(glow, { xPercent: -50, yPercent: -50, x: w / 2, y: h / 3, opacity: 0 });

            observer = Observer.create({
                target: window,
                type: 'pointer,touch',
                onMove: (self) => moveTo(self.x, self.y),
                onPress: (self) => {
                    ripple(self.x, self.y);
                    if (!fine) moveTo(self.x, self.y);
                },
                // بعد توقف الفأرة تنزلق الإضاءة قليلًا بقصور ذاتي وفق سرعة الحركة
                onStop: () => {
                    if (!fine || !target.active) return;
                    glide = gsap.to(cur, {
                        inertia: { x: { velocity: 'auto' }, y: { velocity: 'auto' }, resistance: 900 },
                        onUpdate: () => {
                            glowX?.(cur.x);
                            glowY?.(cur.y);
                        },
                    });
                },
            });

            document.addEventListener('mouseleave', leave);
            gsap.ticker.add(render);
        }

        /* ---------- السمة والحجم ---------- */
        const themeWatcher = new MutationObserver(() => {
            theme = document.documentElement.classList.contains('dark') ? THEMES.dark : THEMES.light;
            if (still) drawStatic();
        });
        themeWatcher.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

        let timer;
        const onResize = () => {
            clearTimeout(timer);
            timer = setTimeout(build, 150);
        };
        window.addEventListener('resize', onResize);
        build();

        return () => {
            clearTimeout(timer);
            window.removeEventListener('resize', onResize);
            document.removeEventListener('mouseleave', leave);
            themeWatcher.disconnect();
            observer?.kill();
            gsap.ticker.remove(render);
            glide?.kill();
            gsap.killTweensOf(cur);
            InertiaPlugin.untrack(cur);
        };
    }, []);

    return (
        <div ref={rootRef} aria-hidden="true" className="ambient-bg pointer-events-none fixed inset-0 z-0 overflow-hidden print:hidden">
            <canvas ref={canvasRef} className="absolute inset-0" />

            <svg ref={ringsARef} className="ambient-rings absolute -top-40 -left-40 h-[34rem] w-[34rem] will-change-transform" viewBox="0 0 400 400" fill="none">
                <circle cx="200" cy="200" r="190" strokeWidth="1.2" strokeDasharray="2 10" />
                <circle cx="200" cy="200" r="140" strokeWidth="1.2" />
                <circle cx="200" cy="10" r="5" />
                <circle cx="340" cy="200" r="4" />
            </svg>

            <svg ref={ringsBRef} className="ambient-rings absolute -right-48 -bottom-48 h-[40rem] w-[40rem] will-change-transform" viewBox="0 0 400 400" fill="none">
                <circle cx="200" cy="200" r="190" strokeWidth="1.2" strokeDasharray="2 10" />
                <circle cx="200" cy="200" r="140" strokeWidth="1.2" />
                <circle cx="200" cy="10" r="5" />
                <circle cx="60" cy="200" r="4" />
            </svg>

            <div ref={glowRef} className="ambient-glow absolute top-0 left-0 h-[30rem] w-[30rem] rounded-full opacity-0 will-change-transform" />
        </div>
    );
}
