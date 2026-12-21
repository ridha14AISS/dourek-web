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
    // k = معامل الظهور، s = زيادة حجم الخانات: الوضع النهاري أقوى لأن الخلفية الفاتحة تمتص الشفافية
    light: { dot: [8, 96, 66], lit: [5, 150, 105], link: [8, 96, 66], ripple: [5, 150, 105], k: 2.1, s: 0.6 },
    dark: { dot: [52, 211, 153], lit: [110, 231, 183], link: [52, 211, 153], ripple: [52, 211, 153], k: 1, s: 0 },
};

const rgba = ([r, g, b], a) => `rgba(${r}, ${g}, ${b}, ${Math.min(1, a).toFixed(3)})`;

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
        const ringA = ringsARef.current;
        const ringB = ringsBRef.current;
        let still = reducedMotion();
        const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
        // أجهزة اللمس والشاشات الصغيرة أو الضعيفة: كثافة بكسل 1، و30 إطارًا في الثانية، وتوقف أثناء التمرير
        const lite = !fine || window.innerWidth < 768 || (navigator.hardwareConcurrency || 8) <= 4;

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

        // حياة خاملة: عوّامات تنجرف، تيارات تجري على الشبكة، وموجات عفوية
        const floaters = [];
        const runners = [];
        const idleTimers = [];
        let glide = null; // tween القصور الذاتي بعد توقف الفأرة

        if (import.meta.env.DEV) window.__dourekBg = { cur, target, ripples, trail, floaters, runners };

        /* ---------- بناء الشبكة ---------- */
        function build() {
            w = window.innerWidth;
            h = window.innerHeight;
            dpr = lite ? 1 : Math.min(window.devicePixelRatio || 1, DPR_MAX);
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

            floaters.length = 0;
            const n = Math.round((w * h) / (lite ? 140000 : 90000)); // نحو 12 على شاشة 1440×900
            for (let i = 0; i < n; i += 1) {
                floaters.push({
                    x: Math.random() * w,
                    y: Math.random() * h,
                    vx: (Math.random() - 0.5) * 14,
                    vy: -8 - Math.random() * 14, // تصعد ببطء كأنها أدوار تتقدم
                    r: 1.2 + Math.random() * 1.8,
                    phase: Math.random() * Math.PI * 2,
                });
            }

            if (still) drawStatic();
        }

        function drawStatic() {
            ctx.clearRect(0, 0, w, h);
            ctx.fillStyle = rgba(theme.dot, 0.22 * theme.k);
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

                // تيار يجري على صف أو عمود
                let run = 0;
                for (const rn of runners) {
                    if (rn.axis === 'row' && Math.abs(d.by - rn.line) < 1) {
                        const dd = Math.abs(d.bx - rn.pos);
                        run = Math.max(run, Math.exp(-(dd * dd) / (2 * 70 * 70)) * rn.a);
                    } else if (rn.axis === 'col' && Math.abs(d.bx - rn.line) < 1) {
                        const dd = Math.abs(d.by - rn.pos);
                        run = Math.max(run, Math.exp(-(dd * dd) / (2 * 70 * 70)) * rn.a);
                    }
                }

                const lit = Math.max(eased, rip, run);
                d.lit = lit;
                const x = d.bx + d.ox;
                const y = d.by + d.oy;
                const size = 1.5 + theme.s + wave * 0.5 + lit * 2.6;
                const alpha = (0.16 + wave * 0.1) * theme.k + lit * 0.75;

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
                    const alpha = Math.min(a.lit, b.lit) * (1 - dd / LINK) * 0.7 * theme.k;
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
                    ctx.strokeStyle = rgba(theme.lit, p1.life * 0.35 * theme.k);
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
                ctx.strokeStyle = rgba(theme.ripple, rp.a * 0.75 * theme.k);
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
                ctx.stroke();
            }
            ctx.lineWidth = 1;

            // رأس التيار: نقطة ساطعة تسبق الوهج
            for (const rn of runners) {
                const x = rn.axis === 'row' ? rn.pos : rn.line;
                const y = rn.axis === 'row' ? rn.line : rn.pos;
                ctx.beginPath();
                ctx.arc(x, y, 2.6, 0, Math.PI * 2);
                ctx.fillStyle = rgba(theme.lit, rn.a);
                ctx.fill();
            }

            // عوّامات تنجرف وتتنفس
            for (const f of floaters) {
                // قرب المؤشر: تدور العوّامات حوله كدوامة خفيفة وتضيء
                const fdx = cur.x - f.x;
                const fdy = cur.y - f.y;
                const fd = Math.hypot(fdx, fdy);
                let glowBoost = 0;
                if (fd < RADIUS * 1.5 && fd > 0.001) {
                    const k = 1 - fd / (RADIUS * 1.5);
                    glowBoost = k;
                    const ax = (fdx / fd) * 90 * k; // جذب نحو المؤشر
                    const ay = (fdy / fd) * 90 * k;
                    const tx = (-fdy / fd) * 140 * k; // دوران مماسي
                    const ty = (fdx / fd) * 140 * k;
                    f.x += (ax + tx) * dt;
                    f.y += (ay + ty) * dt;
                }
                f.x += f.vx * dt;
                f.y += f.vy * dt;
                if (f.y < -20) { f.y = h + 20; f.x = Math.random() * w; }
                if (f.x < -20) f.x = w + 20;
                if (f.x > w + 20) f.x = -20;
                const breathe = Math.min(1, 0.55 + 0.45 * Math.sin(time * 1.3 + f.phase) + glowBoost * 0.6);
                const r = (f.r + theme.s) * (0.8 + 0.4 * breathe);
                ctx.beginPath();
                ctx.arc(f.x, f.y, r * 3.2, 0, Math.PI * 2);
                ctx.fillStyle = rgba(theme.lit, 0.1 * breathe * theme.k);
                ctx.fill();
                ctx.beginPath();
                ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
                ctx.fillStyle = rgba(theme.lit, (0.45 + 0.4 * breathe) * Math.min(1.3, theme.k));
                ctx.fill();
            }
        }

        /* ---------- الحياة الخاملة ---------- */
        function runFrom(axis, line, start, forward) {
            const length = axis === 'row' ? w : h;
            const rn = { axis, line, pos: start, a: 0 };
            runners.push(rn);
            gsap.timeline({ onComplete: () => runners.splice(runners.indexOf(rn), 1) })
                .to(rn, { a: 0.85, duration: 0.25 }, 0)
                .to(rn, { pos: forward ? length + 40 : -40, duration: 1.6, ease: 'power2.out' }, 0)
                .to(rn, { a: 0, duration: 0.5 }, '-=0.5');
        }

        let lastRow = -1;
        let lastCol = -1;
        let lastRunAt = 0;
        function cursorCurrents(x, y, vx, vy) {
            if (!dots.length) return;
            const offX = dots[0].bx;
            const offY = dots[0].by;
            const col = Math.round((x - offX) / GAP);
            const row = Math.round((y - offY) / GAP);
            const now = performance.now();
            if (now - lastRunAt < 420) {
                lastRow = row;
                lastCol = col;
                return;
            }
            // عبور خط أفقي → تيار على ذلك الصف باتجاه حركة الفأرة الأفقية (والعكس للعمود)
            if (lastRow !== -1 && row !== lastRow && Math.abs(vx) > 20) {
                runFrom('row', offY + row * GAP, x, vx > 0);
                lastRunAt = now;
            } else if (lastCol !== -1 && col !== lastCol && Math.abs(vy) > 20) {
                runFrom('col', offX + col * GAP, y, vy > 0);
                lastRunAt = now;
            }
            lastRow = row;
            lastCol = col;
        }

        function spawnRunner() {
            if (!dots.length) return;
            const row = Math.random() < 0.5;
            const idx = Math.floor(Math.random() * (row ? rows : cols));
            const line = (row ? dots[idx * cols] : dots[idx]) ? (row ? dots[idx * cols].by : dots[idx].bx) : 0;
            const length = row ? w : h;
            const forward = Math.random() < 0.5;
            const rn = { axis: row ? 'row' : 'col', line, pos: forward ? -40 : length + 40, a: 0 };
            runners.push(rn);
            gsap.timeline({ onComplete: () => runners.splice(runners.indexOf(rn), 1) })
                .to(rn, { a: 0.9, duration: 0.4 }, 0)
                .to(rn, { pos: forward ? length + 40 : -40, duration: 2.4 + Math.random() * 1.2, ease: 'power1.inOut' }, 0)
                .to(rn, { a: 0, duration: 0.5 }, '-=0.5');
        }

        function spawnIdleRipple() {
            if (!dots.length) return;
            const d = dots[Math.floor(Math.random() * dots.length)];
            const rp = { x: d.bx, y: d.by, r: 0, a: 0.8 };
            ripples.push(rp);
            gsap.to(rp, { r: 160, a: 0, duration: 2.2, ease: 'power2.out', onComplete: () => ripples.splice(ripples.indexOf(rp), 1) });
        }

        function scheduleIdle() {
            const loop = (fn, min, max) => {
                const call = () => {
                    fn();
                    idleTimers.push(gsap.delayedCall(min + Math.random() * (max - min), call));
                };
                idleTimers.push(gsap.delayedCall(min + Math.random() * (max - min), call));
            };
            loop(spawnRunner, 2.2, 4.5);
            loop(spawnIdleRipple, 3.5, 7);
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

        let ringTweenA = null;
        let ringTweenB = null;
        let ringSpeed = null;
        function spinRings(speed) {
            // سرعة الفأرة تسرّع دوران الحلقات مؤقتًا (1x حتى 6x)
            const scale = 1 + Math.min(5, speed / 400);
            ringSpeed?.kill();
            ringSpeed = gsap.to([ringTweenA, ringTweenB].filter(Boolean), { timeScale: scale, duration: 0.3, overwrite: true });
        }
        function calmRings() {
            ringSpeed?.kill();
            ringSpeed = gsap.to([ringTweenA, ringTweenB].filter(Boolean), { timeScale: 1, duration: 1.6, ease: 'power2.out', overwrite: true });
        }

        function moveTo(x, y, vx = 0, vy = 0) {
            cursorCurrents(x, y, vx, vy);
            spinRings(Math.hypot(vx, vy));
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
            calmRings();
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
                onMove: (self) => moveTo(self.x, self.y, self.velocityX, self.velocityY),
                onPress: (self) => {
                    ripple(self.x, self.y);
                    if (!fine) moveTo(self.x, self.y);
                },
                // بعد توقف الفأرة تنزلق الإضاءة قليلًا بقصور ذاتي وفق سرعة الحركة
                onStop: (self) => {
                    calmRings();
                    if (!fine || !target.active) return;
                    // نبضة استقرار صغيرة حيث توقف المؤشر
                    const rp = { x: self.x, y: self.y, r: 0, a: 0.6 };
                    ripples.push(rp);
                    gsap.to(rp, { r: 110, a: 0, duration: 1.4, ease: 'power2.out', onComplete: () => ripples.splice(ripples.indexOf(rp), 1) });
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
            gsap.ticker.add(frame);
            window.addEventListener('scroll', onScroll, { passive: true });
            scheduleIdle();

            // الحلقات تدور ببطء شديد (المنظور بالفأرة يُركَّب فوق الدوران)
            if (ringA) ringTweenA = gsap.to(ringA, { rotation: 360, duration: 140, ease: 'none', repeat: -1 });
            if (ringB) ringTweenB = gsap.to(ringB, { rotation: -360, duration: 200, ease: 'none', repeat: -1 });
        }

        /* ---------- إيقاع الرسم: سلاسة على كل الأجهزة ---------- */
        const STEP_MS = lite ? 1000 / 30 : 0; // الأجهزة الخفيفة: 30 إطارًا ثابتة بدل 60 متقطعة
        let acc = 0;
        let scrolling = false;
        let scrollTimer;
        let slowFrames = 0;
        let sampled = 0;

        // أثناء التمرير على الأجهزة الخفيفة نوقف الرسم: التمرير أولًا، والخلفية تكمل بعده
        function onScroll() {
            if (!lite) return;
            scrolling = true;
            clearTimeout(scrollTimer);
            scrollTimer = setTimeout(() => {
                scrolling = false;
            }, 160);
        }

        // جهاز لا يحتمل الحركة (إطارات بطيئة متتالية): الخلفية تصير شبكة ساكنة ولا تُثقل الصفحة
        function degradeToStatic() {
            still = true;
            gsap.ticker.remove(frame);
            observer?.kill();
            idleTimers.forEach((t) => t.kill());
            if (ringA) gsap.killTweensOf(ringA);
            if (ringB) gsap.killTweensOf(ringB);
            if (glow) gsap.set(glow, { opacity: 0 });
            drawStatic();
        }

        function frame(time, deltaMs) {
            // متوقفة: أثناء التمرير، والتبويب مخفي، وحين تغطيها نافذة منبثقة (Modal يقفل تمرير body)
            if (scrolling || document.hidden || document.body.style.overflow === 'hidden') return;

            // نراقب أول ~3 ثوانٍ من الرسم الفعلي: إن كان أغلبها بطيئًا نتحول إلى الشبكة الساكنة
            if (sampled < 180) {
                sampled += 1;
                if (deltaMs > 40) slowFrames += 1;
                if (sampled === 180 && slowFrames > 90) {
                    degradeToStatic();
                    return;
                }
            }

            acc += deltaMs;
            if (acc < STEP_MS) return;
            render(time, acc);
            acc = 0;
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
            clearTimeout(scrollTimer);
            window.removeEventListener('scroll', onScroll);
            window.removeEventListener('resize', onResize);
            document.removeEventListener('mouseleave', leave);
            themeWatcher.disconnect();
            observer?.kill();
            gsap.ticker.remove(frame);
            idleTimers.forEach((t) => t.kill());
            runners.forEach((r) => gsap.killTweensOf(r));
            ripples.forEach((r) => gsap.killTweensOf(r));
            if (ringA) gsap.killTweensOf(ringA);
            if (ringB) gsap.killTweensOf(ringB);
            glide?.kill();
            ringSpeed?.kill();
            if (glow) gsap.set(glow, { opacity: 0 });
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
