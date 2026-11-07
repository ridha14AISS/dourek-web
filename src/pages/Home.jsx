import { useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { gsap } from 'gsap';
import { reducedMotion } from '../utils/motion';
import { useAuth } from '../context/AuthContext';
import { homePathFor } from '../utils/roles';
import BrandLogo from '../components/BrandLogo';
import { ArrowLeft, CalendarCheck, Clock, FileSearch, QrCode, ShieldCheck, UserPlus } from 'lucide-react';

const STEPS = [
    {
        title: 'أنشئ حسابك',
        text: 'سجّل برقم التعريف الوطني الموجود في شهادة الميلاد S12 بكل أمان وسهولة.',
        icon: UserPlus,
    },
    {
        title: 'ارفع وثائقك واحجز',
        text: 'اختر نوع الوثيقة (جواز، بطاقة، رخصة)، ارفع الملفات، وحدد موعدك المناسب.',
        icon: CalendarCheck,
    },
    {
        title: 'احضر في موعدك',
        text: 'حمّل وصل الموعد وقدّم رمز QR عند الشباك دون أي انتظار.',
        icon: Clock,
    },
];

const FACTS = [
    { icon: ShieldCheck, label: 'بياناتك محمية', text: 'تسجيل آمن برقم التعريف الوطني' },
    { icon: QrCode, label: 'دخول سريع', text: 'رمز QR يُمسح عند الشباك' },
    { icon: FileSearch, label: 'تتبّع مباشر', text: 'تعرف حالة ملفك في أي لحظة' },
];

export default function Home() {
    const { user } = useAuth();
    const heroRef = useRef(null);

    // دخول الهيرو مرة واحدة عند التحميل (لا حركة مرتبطة بالتمرير)
    useLayoutEffect(() => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
        const ctx = gsap.context(() => {
            const tl = gsap.timeline({ defaults: { ease: 'power3.out' }, delay: 0.25 });
            tl.from('[data-enter]', { y: 26, opacity: 0, duration: 0.8, stagger: 0.09, clearProps: 'transform,opacity' })
                .from('[data-enter-card]', { y: 34, opacity: 0, scale: 0.97, duration: 0.9, clearProps: 'transform,opacity' }, 0.35)
                .from('[data-enter-fact]', { x: 18, opacity: 0, duration: 0.6, stagger: 0.1, clearProps: 'transform,opacity' }, 0.8);
        }, heroRef);
        return () => ctx.revert();
    }, []);

    // الزر الرئيسي ينجذب قليلاً نحو المؤشر (مؤشر فقط، لا تمرير)
    useLayoutEffect(() => {
        const btn = heroRef.current?.querySelector('.btn-primary');
        if (!btn || reducedMotion() || !window.matchMedia('(hover: hover)').matches) return undefined;
        const x = gsap.quickTo(btn, 'x', { duration: 0.4, ease: 'power3.out' });
        const y = gsap.quickTo(btn, 'y', { duration: 0.4, ease: 'power3.out' });
        const move = (e) => {
            const r = btn.getBoundingClientRect();
            x((e.clientX - (r.left + r.width / 2)) * 0.18);
            y((e.clientY - (r.top + r.height / 2)) * 0.25);
        };
        const leave = () => {
            x(0);
            y(0);
        };
        btn.addEventListener('pointermove', move);
        btn.addEventListener('pointerleave', leave);
        return () => {
            btn.removeEventListener('pointermove', move);
            btn.removeEventListener('pointerleave', leave);
            gsap.set(btn, { clearProps: 'transform' });
        };
    }, []);

    return (
        <div className="space-y-12 sm:space-y-16">
            {/* Hero */}
            <section ref={heroRef} className="grid items-center gap-8 md:grid-cols-[1.25fr_1fr]">
                <div>
                    <p data-enter className="mb-4 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3.5 py-1.5 text-sm font-semibold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
                        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                        المنصة الرقمية لحجز مواعيد الوثائق البيومترية
                    </p>

                    <h1 data-enter className="mb-4 text-[clamp(1.75rem,5.6vw+0.7rem,3.1rem)] font-extrabold leading-tight text-slate-900 dark:text-white">
                        احجز موعدك لاستخراج وثائقك
                        <span className="block text-emerald-700 dark:text-emerald-400">بلا طابور وبلا انتظار</span>
                    </h1>

                    <p data-enter className="mb-8 max-w-xl text-base leading-relaxed text-slate-700 sm:text-lg dark:text-slate-300">
                        بطاقة التعريف وجواز السفر ورخصة السياقة: سجّل ملفك مسبقاً عبر الإنترنت، واحضر في الوقت
                        المحدد مع رمز QR.
                    </p>

                    <div data-enter className="flex flex-wrap items-center gap-3">
                        <Link to={user ? homePathFor(user.role) : '/register'} className="btn-primary group px-7 py-3.5 text-base">
                            <span>{user ? 'انتقل إلى فضائي' : 'ابدأ الحجز الآن'}</span>
                            <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" aria-hidden="true" />
                        </Link>
                        <Link to="/track" className="btn-secondary px-6 py-3.5 text-base">
                            تتبع ملفك
                        </Link>
                    </div>
                </div>

                <div data-enter-card className="card flex flex-col items-center gap-6 !p-8 text-center">
                    <BrandLogo variant="hero" />
                    <ul className="w-full space-y-3 border-t border-slate-200 pt-5 text-right dark:border-white/10">
                        {FACTS.map(({ icon: Icon, label, text }) => (
                            <li key={label} data-enter-fact className="flex items-start gap-3">
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                                    <Icon className="h-5 w-5" aria-hidden="true" />
                                </span>
                                <span className="text-sm leading-snug">
                                    <span className="block font-bold text-slate-900 dark:text-white">{label}</span>
                                    <span className="text-slate-600 dark:text-slate-400">{text}</span>
                                </span>
                            </li>
                        ))}
                    </ul>
                </div>
            </section>

            {/* Steps */}
            <section aria-labelledby="steps-title" className="space-y-6">
                <div>
                    <h2 id="steps-title" className="text-2xl font-bold text-slate-900 dark:text-white">
                        كيف يعمل دورك؟
                    </h2>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">ثلاث خطوات فقط لتوفير وقتك وجهدك</p>
                </div>

                <ol className="grid gap-4 md:grid-cols-3">
                    {STEPS.map((step, index) => {
                        const Icon = step.icon;
                        return (
                            <li key={step.title} className="card !p-6">
                                <div className="mb-4 flex items-center justify-between">
                                    <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-700 text-white dark:bg-emerald-500 dark:text-emerald-950">
                                        <Icon className="h-6 w-6" aria-hidden="true" />
                                    </span>
                                    <span className="text-3xl font-black tabular-nums text-slate-300 dark:text-white/20" aria-hidden="true">
                                        {index + 1}
                                    </span>
                                </div>
                                <h3 className="mb-1.5 text-lg font-bold text-slate-900 dark:text-white">{step.title}</h3>
                                <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">{step.text}</p>
                            </li>
                        );
                    })}
                </ol>
            </section>
        </div>
    );
}
