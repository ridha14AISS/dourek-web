import { Link } from 'react-router-dom';
import { ArrowLeft, FileUp, QrCode, ShieldCheck, Sparkles, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { homePathFor } from '../utils/roles';
import BrandLogo from '../components/BrandLogo';

const STEPS = [
    {
        title: 'أنشئ حسابك',
        text: 'سجّل برقم التعريف الوطني الموجود في شهادة الميلاد S12.',
        Icon: UserPlus,
    },
    {
        title: 'ارفع وثائقك واحجز',
        text: 'اختر نوع الوثيقة، وارفع ملفاتك، ثم اختر فترة تناسبك.',
        Icon: FileUp,
    },
    {
        title: 'احضر في موعدك',
        text: 'حمّل وصل الموعد وقدّم رمز QR عند الشباك بلا طابور.',
        Icon: QrCode,
    },
];

const DOCS = ['بطاقة التعريف الوطنية', 'جواز السفر', 'رخصة السياقة'];

export default function Home() {
    const { user } = useAuth();

    return (
        <div className="space-y-10">
            <section className="card rise-in relative overflow-hidden px-6 py-10 text-center sm:py-14" style={{ '--i': 0 }}>
                {/* هالة ضوئية خلف الشعار */}
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-24 start-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-emerald-400/30 blur-3xl rtl:translate-x-1/2"
                />

                <div className="relative">
                    <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-700/20 bg-white/70 px-4 py-1.5 text-xs font-bold text-emerald-900 backdrop-blur">
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        حجز رقمي لمواعيد الوثائق البيومترية
                    </span>

                    <div className="mb-5 flex justify-center">
                        <BrandLogo variant="hero" />
                    </div>

                    <h1 className="mx-auto mb-4 max-w-2xl text-3xl font-extrabold leading-snug text-emerald-950 sm:text-4xl">
                        احجز موعدك لاستخراج وثائقك{' '}
                        <span className="bg-gradient-to-l from-emerald-700 to-blue-800 bg-clip-text text-transparent">
                            بلا طابور
                        </span>
                    </h1>

                    <p className="mx-auto mb-7 max-w-xl leading-relaxed text-slate-700">
                        سجّل ملفك مسبقًا واحضر في الوقت المحدد دون انتظار طويل.
                    </p>

                    <div className="mb-8 flex flex-wrap justify-center gap-2">
                        {DOCS.map((doc) => (
                            <span
                                key={doc}
                                className="inline-flex items-center gap-1.5 rounded-full border border-white bg-white/60 px-3.5 py-1.5 text-sm font-medium text-slate-800 backdrop-blur"
                            >
                                <ShieldCheck className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                                {doc}
                            </span>
                        ))}
                    </div>

                    <div className="flex flex-wrap justify-center gap-3">
                        <Link to={user ? homePathFor(user.role) : '/register'} className="btn-primary px-7">
                            {user ? 'انتقل إلى فضائي' : 'ابدأ الحجز'}
                            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                        </Link>
                        <Link to="/track" className="btn-secondary px-7">
                            تتبع ملفك
                        </Link>
                    </div>
                </div>
            </section>

            <section aria-labelledby="steps-title">
                <h2 id="steps-title" className="mb-5 text-center text-xl font-bold text-slate-900">
                    ثلاث خطوات فقط
                </h2>
                <div className="grid gap-5 md:grid-cols-3">
                    {STEPS.map(({ title, text, Icon }, index) => (
                        <div
                            key={title}
                            className="card card-lift rise-in"
                            style={{ '--i': index + 1 }}
                        >
                            <div className="mb-4 flex items-center justify-between">
                                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-600 to-emerald-800 text-white shadow-lg shadow-emerald-800/30">
                                    <Icon className="h-6 w-6" aria-hidden="true" />
                                </div>
                                <span className="text-4xl font-black text-emerald-900/10" aria-hidden="true">
                                    {index + 1}
                                </span>
                            </div>
                            <h3 className="mb-1.5 text-lg font-bold text-slate-900">{title}</h3>
                            <p className="text-sm leading-relaxed text-slate-700">{text}</p>
                        </div>
                    ))}
                </div>
            </section>
        </div>
    );
}
