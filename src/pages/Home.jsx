import { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { reducedMotion } from '../utils/motion';
import { useAuth } from '../context/useAuth';
import { homePathFor } from '../utils/roles';
import api from '../services/api';
import CountUp from '../components/CountUp';
import { Bone } from '../components/Skeleton';
import InstallAppButton from '../components/InstallApp';
import { formatDate } from '../utils/format';
import { useDeferredEffect } from '../utils/hooks';
import { ArrowLeft, CalendarCheck, CalendarDays, Clock, FileSearch, QrCode, ShieldCheck, UserPlus, Users } from 'lucide-react';

gsap.registerPlugin(ScrollTrigger, SplitText);

// خط التظليل تحت «بلا طابور وبلا انتظار»: يُرسم كاملًا افتراضيًا (تقليل الحركة)، والحركة تمسحه من اليمين
const HIGHLIGHT_STYLE = {
    backgroundImage: 'linear-gradient(rgb(16 185 129 / 0.28), rgb(16 185 129 / 0.28))',
    backgroundRepeat: 'no-repeat',
    backgroundPosition: '100% 88%',
    backgroundSize: '100% 0.3em',
    WebkitBoxDecorationBreak: 'clone',
    boxDecorationBreak: 'clone',
};

const STEPS = [
    {
        title: 'أنشئ حسابك',
        text: 'سجّل باسمك ورقم هاتفك فقط، وادخل به في كل مرة.',
        icon: UserPlus,
    },
    {
        title: 'احجز موعدك',
        text: 'اختر نوع الوثيقة (جواز، بطاقة، رخصة)، اطّلع على الوثائق المطلوبة، وحدد موعدك المناسب.',
        icon: CalendarCheck,
    },
    {
        title: 'احضر ثم استلم',
        text: 'قدّم رمز QR والوثائق الأصلية عند الشباك، وحين تجهز وثيقتك احجز موعدًا لاستلامها.',
        icon: Clock,
    },
];

const FACTS = [
    { icon: ShieldCheck, label: 'بياناتك محمية', text: 'حساب آمن برقم هاتفك وكلمة مرور' },
    { icon: QrCode, label: 'دخول سريع', text: 'رمز QR يُمسح عند الشباك' },
    { icon: FileSearch, label: 'تتبّع مباشر', text: 'تعرف حالة ملفك في أي لحظة' },
];

export default function Home() {
    const { user } = useAuth();
    const heroRef = useRef(null);
    const stepsRef = useRef(null);
    const [stats, setStats] = useState(null);
    const [statsFailed, setStatsFailed] = useState(false);

    // أرقام حيّة من الخادم (بلا بيانات شخصية)
    useDeferredEffect(() => {
        api.get('/public/stats')
            .then(({ data }) => setStats(data.data))
            .catch(() => setStatsFailed(true));
    }, []);

    // دخول الهيرو مرة واحدة عند التحميل: العنوان والوصف يظهران كلمةً كلمة.
    // التقسيم بالكلمات لا بالحروف: تقسيم العربية إلى حروف يكسر اتصالها.
    useLayoutEffect(() => {
        if (reducedMotion()) return undefined;
        const ctx = gsap.context(() => {
            const title = SplitText.create('[data-split-title]', { type: 'words' });
            const lead = SplitText.create('[data-split-lead]', { type: 'words' });

            const tl = gsap.timeline({ defaults: { ease: 'power3.out' }, delay: 0.25 });
            tl.from('[data-enter-badge]', { y: 18, opacity: 0, duration: 0.7, clearProps: 'transform,opacity' })
                .from(title.words, {
                    y: 26,
                    opacity: 0,
                    filter: 'blur(8px)',
                    duration: 0.75,
                    stagger: 0.07,
                    clearProps: 'transform,opacity,filter',
                }, 0.1)
                .fromTo('[data-highlight]', { backgroundSize: '0% 0.3em' }, { backgroundSize: '100% 0.3em', duration: 0.9, ease: 'power2.inOut' }, '-=0.25')
                .from(lead.words, { y: 10, opacity: 0, duration: 0.5, stagger: 0.025, clearProps: 'transform,opacity' }, 0.55)
                .from('[data-enter-actions]', { y: 18, opacity: 0, duration: 0.7, clearProps: 'transform,opacity' }, '-=0.35')
                .from('[data-enter-card]', { y: 34, opacity: 0, scale: 0.97, duration: 0.9, clearProps: 'transform,opacity' }, 0.35)
                .from('[data-enter-fact]', { x: 18, opacity: 0, duration: 0.6, stagger: 0.1, clearProps: 'transform,opacity' }, 0.8);
        }, heroRef);
        return () => ctx.revert();
    }, []);

    // «كيف يعمل دورك؟»: العنوان ثم نص كل خطوة يظهر كلمةً كلمة حين يصل إليه التمرير (مرة واحدة)
    useLayoutEffect(() => {
        const root = stepsRef.current;
        if (!root || reducedMotion()) return undefined;
        const ctx = gsap.context(() => {
            const head = SplitText.create(root.querySelectorAll('[data-split-head]'), { type: 'words' });
            gsap.from(head.words, {
                y: 18,
                opacity: 0,
                duration: 0.6,
                stagger: 0.05,
                ease: 'power3.out',
                clearProps: 'transform,opacity',
                scrollTrigger: { trigger: root, start: 'top 85%', once: true },
            });

            root.querySelectorAll('[data-step]').forEach((card, i) => {
                const titleWords = SplitText.create(card.querySelector('h3'), { type: 'words' }).words;
                const textWords = SplitText.create(card.querySelector('p'), { type: 'words' }).words;
                gsap.timeline({
                    defaults: { ease: 'power3.out', clearProps: 'transform,opacity' },
                    delay: i * 0.12,
                    scrollTrigger: { trigger: card, start: 'top 88%', once: true },
                })
                    .from(titleWords, { y: 14, opacity: 0, duration: 0.55, stagger: 0.06 })
                    .from(textWords, { y: 8, opacity: 0, duration: 0.4, stagger: 0.018 }, '-=0.25');
            });
        }, root);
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
                    <p data-enter data-enter-badge className="mb-4 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3.5 py-1.5 text-sm font-semibold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
                        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                        المنصة الرقمية لحجز مواعيد الوثائق البيومترية
                    </p>

                    <h1 data-split-title className="mb-4 text-[clamp(1.75rem,5.6vw+0.7rem,3.1rem)] font-extrabold leading-tight text-slate-900 dark:text-white">
                        احجز موعدك لاستخراج وثائقك{' '}
                        <span className="block text-emerald-700 dark:text-emerald-400">
                            <span data-highlight style={HIGHLIGHT_STYLE}>بلا طابور وبلا انتظار</span>
                        </span>
                    </h1>

                    <p data-split-lead className="mb-8 max-w-xl text-base leading-relaxed text-slate-700 sm:text-lg dark:text-slate-300">
                        بطاقة التعريف وجواز السفر ورخصة السياقة: سجّل ملفك مسبقاً عبر الإنترنت، واحضر في الوقت
                        المحدد مع رمز QR.
                    </p>

                    <div data-enter data-enter-actions className="flex flex-wrap items-center gap-3">
                        <Link to={user ? homePathFor(user.role) : '/register'} className="btn-primary group px-7 py-3.5 text-base">
                            <span>{user ? 'انتقل إلى فضائي' : 'ابدأ الحجز الآن'}</span>
                            <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" aria-hidden="true" />
                        </Link>
                        {user?.role === 'citizen' && (
                            <Link to="/track" className="btn-secondary px-6 py-3.5 text-base">
                                تتبع ملفك
                            </Link>
                        )}
                    </div>
                </div>

                <div data-enter-card className="card space-y-5 !p-6">
                    <div>
                        <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                            <span className="relative flex h-2 w-2">
                                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60 motion-reduce:hidden" />
                                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-600" />
                            </span>
                            الآن في دورك
                        </div>

                        {statsFailed ? (
                            <p className="text-sm text-slate-600 dark:text-slate-400">تعذّر جلب الأرقام الحيّة الآن.</p>
                        ) : (
                            <dl className="grid grid-cols-2 gap-3">
                                <div className="rounded-xl bg-emerald-50 p-3 dark:bg-emerald-500/10">
                                    <dt className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                                        <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                                        مقعد متاح هذا الأسبوع
                                    </dt>
                                    <dd className="mt-1 text-3xl font-black text-emerald-900 dark:text-emerald-200">
                                        {stats ? <CountUp value={stats.seats_this_week} /> : <Bone className="h-8 w-16" />}
                                    </dd>
                                </div>
                                <div className="rounded-xl bg-slate-50 p-3 dark:bg-white/5">
                                    <dt className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                                        <Users className="h-3.5 w-3.5" aria-hidden="true" />
                                        مواطن خُدم خلال 30 يومًا
                                    </dt>
                                    <dd className="mt-1 text-3xl font-black text-slate-900 dark:text-white">
                                        {stats ? <CountUp value={stats.served_30d} /> : <Bone className="h-8 w-16" />}
                                    </dd>
                                </div>
                                <div className="col-span-2 flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3 py-2.5 text-sm dark:border-white/10">
                                    <span className="text-slate-600 dark:text-slate-400">أقرب موعد متاح</span>
                                    {stats ? (
                                        <span className="font-bold text-slate-900 dark:text-white">
                                            {stats.next_slot ? `${formatDate(stats.next_slot.date)} · ${stats.next_slot.start_time}` : 'لا مواعيد متاحة حاليًا'}
                                        </span>
                                    ) : (
                                        <Bone className="h-4 w-40" />
                                    )}
                                </div>
                            </dl>
                        )}
                    </div>

                    <ul className="space-y-3 border-t border-slate-200 pt-4 dark:border-white/10">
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
            <section ref={stepsRef} aria-labelledby="steps-title" className="space-y-6">
                <div>
                    <h2 id="steps-title" data-split-head className="text-2xl font-bold text-slate-900 dark:text-white">
                        كيف يعمل دورك؟
                    </h2>
                    <p data-split-head className="mt-1 text-sm text-slate-600 dark:text-slate-400">ثلاث خطوات فقط لتوفير وقتك وجهدك</p>
                </div>

                <ol className="grid gap-4 md:grid-cols-3">
                    {STEPS.map((step, index) => {
                        const Icon = step.icon;
                        return (
                            <li key={step.title} data-step className="card !p-6">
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

            <InstallAppButton variant="card" />
        </div>
    );
}
