import { useState } from 'react';
import { Download, EllipsisVertical, MonitorDown, Share, Smartphone, SquarePlus } from 'lucide-react';
import { DourekIcon } from './BrandLogo';
import Modal from './Modal';
import { useInstallApp } from '../utils/install';

/** خطوات التثبيت اليدوي حين لا يتيح المتصفح نافذة تثبيت */
const GUIDES = {
    ios: {
        title: 'على iPhone أو iPad (Safari)',
        steps: [
            { icon: Share, text: 'اضغط زر «مشاركة» أسفل الشاشة (المربع الذي يخرج منه سهم).' },
            { icon: SquarePlus, text: 'اختر «إضافة إلى الشاشة الرئيسية».' },
            { icon: Smartphone, text: 'اضغط «إضافة» في الأعلى، فيظهر «دورك» بين تطبيقاتك.' },
        ],
    },
    android: {
        title: 'على Android (Chrome أو Samsung Internet)',
        steps: [
            { icon: EllipsisVertical, text: 'افتح قائمة المتصفح (النقاط الثلاث في الأعلى).' },
            { icon: Download, text: 'اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».' },
            { icon: Smartphone, text: 'أكّد التثبيت، فيظهر «دورك» بين تطبيقاتك.' },
        ],
    },
    desktop: {
        title: 'على الحاسوب (Chrome أو Edge)',
        steps: [
            { icon: MonitorDown, text: 'اضغط أيقونة التثبيت في طرف شريط العنوان، أو افتح قائمة المتصفح.' },
            { icon: Download, text: 'اختر «تثبيت دورك».' },
            { icon: Smartphone, text: 'يُفتح التطبيق في نافذته الخاصة ويُضاف إلى سطح المكتب وقائمة ابدأ.' },
        ],
    },
};

const BENEFITS = ['يفتح بنقرة واحدة من الشاشة الرئيسية', 'بلا شريط عنوان، كأنه تطبيق أصلي', 'لا يستهلك مساحة تُذكر ولا يحتاج متجرًا'];

/** نافذة «ثبّت دورك»: زر تثبيت مباشر إن أتاحه المتصفح، وإلا دليل مصوّر حسب الجهاز */
export function InstallGuideModal({ onClose }) {
    const { status, platform, promptInstall } = useInstallApp();
    const [busy, setBusy] = useState(false);
    const guide = GUIDES[platform] || GUIDES.desktop;

    async function install() {
        setBusy(true);
        const outcome = await promptInstall();
        setBusy(false);
        if (outcome === 'accepted') onClose();
    }

    return (
        <Modal title="ثبّت دورك كتطبيق" onClose={onClose}>
            <div className="space-y-5">
                <div className="flex items-center gap-4 rounded-2xl bg-gradient-to-l from-emerald-50 to-white p-4 dark:from-emerald-500/10 dark:to-transparent">
                    <DourekIcon className="h-16 w-16" framed />
                    <div>
                        <div className="text-lg font-black text-[#17352B] dark:text-white">دورك</div>
                        <ul className="mt-1 space-y-0.5 text-sm text-slate-600 dark:text-slate-400">
                            {BENEFITS.map((b) => (
                                <li key={b} className="flex items-start gap-1.5">
                                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600 dark:bg-emerald-400" aria-hidden="true" />
                                    {b}
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>

                {status === 'prompt' ? (
                    <button type="button" className="btn-primary w-full !py-3.5 text-base" onClick={install} disabled={busy}>
                        <Download className="h-5 w-5" aria-hidden="true" />
                        {busy ? 'جارٍ التثبيت...' : 'تثبيت الآن'}
                    </button>
                ) : (
                    <div>
                        <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">{guide.title}</h3>
                        <ol className="space-y-3">
                            {guide.steps.map(({ icon: Icon, text }, i) => (
                                <li key={text} className="flex items-start gap-3">
                                    <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                                        <Icon className="h-5 w-5" aria-hidden="true" />
                                        <span
                                            className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-700 text-[11px] font-bold text-white dark:bg-emerald-400 dark:text-emerald-950"
                                            aria-hidden="true"
                                        >
                                            {i + 1}
                                        </span>
                                    </span>
                                    <span className="pt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">{text}</span>
                                </li>
                            ))}
                        </ol>
                    </div>
                )}

                <div className="flex justify-end">
                    <button type="button" className="btn-secondary" onClick={onClose}>
                        إغلاق
                    </button>
                </div>
            </div>
        </Modal>
    );
}

/**
 * زر «ثبّت التطبيق» بثلاثة أشكال:
 *  - nav: أيقونة صغيرة في الشريط العلوي (سطح المكتب)
 *  - menu: صف في قائمة الهاتف
 *  - card: بطاقة دعوة في الصفحة الرئيسية
 * يختفي كله حين يعمل الموقع كتطبيق مثبَّت.
 */
export default function InstallAppButton({ variant = 'nav', className = '' }) {
    const { status } = useInstallApp();
    const [open, setOpen] = useState(false);

    if (status === 'installed') return null;

    const dialog = open && <InstallGuideModal onClose={() => setOpen(false)} />;

    if (variant === 'menu') {
        return (
            <>
                <button
                    type="button"
                    onClick={() => setOpen(true)}
                    className={`flex min-h-14 w-full items-center justify-between border-b border-slate-200 py-3 text-2xl font-extrabold text-slate-900 dark:border-white/10 dark:text-white ${className}`}
                >
                    <span className="flex items-center gap-3">
                        <Download className="h-6 w-6 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                        ثبّت التطبيق
                    </span>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                        مجاني
                    </span>
                </button>
                {dialog}
            </>
        );
    }

    if (variant === 'card') {
        return (
            <>
                <div
                    className={`relative overflow-hidden rounded-2xl border border-emerald-200 bg-gradient-to-l from-emerald-50 via-white to-white p-5 dark:border-emerald-400/20 dark:from-emerald-500/10 dark:via-transparent dark:to-transparent ${className}`}
                >
                    <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                        <DourekIcon className="h-14 w-14" framed />
                        <div className="flex-1">
                            <h2 className="text-lg font-bold text-slate-900 dark:text-white">ثبّت دورك على هاتفك أو حاسوبك</h2>
                            <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
                                اختصار على الشاشة الرئيسية يفتح الموقع كتطبيق، بلا متجر ولا تنزيل.
                            </p>
                        </div>
                        <button type="button" className="btn-primary shrink-0" onClick={() => setOpen(true)}>
                            <Download className="h-4 w-4" aria-hidden="true" />
                            ثبّت التطبيق
                        </button>
                    </div>
                </div>
                {dialog}
            </>
        );
    }

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                aria-label="تثبيت دورك كتطبيق"
                title="ثبّت التطبيق"
                className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold text-emerald-800 transition-colors hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-500/15 ${className}`}
            >
                <Download className="h-5 w-5" aria-hidden="true" />
                <span className="hidden lg:inline">ثبّت التطبيق</span>
            </button>
            {dialog}
        </>
    );
}
