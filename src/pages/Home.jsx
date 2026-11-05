import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { homePathFor } from '../utils/roles';
import BrandLogo from '../components/BrandLogo';

const STEPS = [
    { title: 'أنشئ حسابك', text: 'سجّل برقم التعريف الوطني الموجود في شهادة الميلاد S12.' },
    { title: 'ارفع وثائقك واحجز', text: 'اختر نوع الوثيقة، وارفع ملفاتك، ثم اختر فترة تناسبك.' },
    { title: 'احضر في موعدك', text: 'حمّل وصل الموعد وقدّم رمز QR عند الشباك بلا طابور.' },
];

export default function Home() {
    const { user } = useAuth();

    return (
        <div className="space-y-10">
            <section className="card text-center">
                <div className="mb-4 flex justify-center">
                    <BrandLogo variant="hero" />
                </div>
                <h1 className="mb-3 text-3xl font-bold text-emerald-900">
                    احجز موعدك لاستخراج وثائقك البيومترية
                </h1>
                <p className="mx-auto mb-6 max-w-xl text-slate-600">
                    بطاقة التعريف وجواز السفر ورخصة السياقة: سجّل ملفك مسبقًا واحضر في الوقت
                    المحدد دون انتظار طويل.
                </p>
                <div className="flex flex-wrap justify-center gap-3">
                    <Link to={user ? homePathFor(user.role) : '/register'} className="btn-primary">
                        {user ? 'انتقل إلى فضائي' : 'ابدأ الحجز'}
                    </Link>
                    <Link to="/track" className="btn-secondary">
                        تتبع ملفك
                    </Link>
                </div>
            </section>

            <section className="grid gap-4 md:grid-cols-3">
                {STEPS.map((step, index) => (
                    <div key={step.title} className="card">
                        <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-full bg-emerald-100 font-bold text-emerald-800">
                            {index + 1}
                        </div>
                        <h2 className="mb-1 font-semibold">{step.title}</h2>
                        <p className="text-sm text-slate-600">{step.text}</p>
                    </div>
                ))}
            </section>
        </div>
    );
}
