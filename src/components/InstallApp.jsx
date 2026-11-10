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

/** رسم شاشة هاتف عليها أيقونة «دورك» بين التطبيقات: يفهمه الجميع دون شرح */
function PhoneMockup() {
    return (
        <div className="flex justify-center rounded-2xl bg-gradient-to-b from-emerald-50 to-white px-6 pt-6 dark:from-emerald-500/10 dark:to-transparent" aria-hidden="true">
            <div className="relative w-44 rounded-[1.75rem] border-[6px] border-b-0 border-slate-800 bg-white px-3 pt-5 pb-2 shadow-xl dark:border-slate-600 dark:bg-slate-900">
                {/* النوتش */}
                <span className="absolute left-1/2 top-1.5 h-1.5 w-12 -translate-x-1/2 rounded-full bg-slate-800 dark:bg-slate-600" />
                {/* شبكة تطبيقات */}
                <div className="grid grid-cols-4 gap-2.5">
                    {Array.from({ length: 7 }).map((_, i) => (
                        <span key={i} className="aspect-square rounded-lg bg-slate-200 dark:bg-white/10" />
                    ))}
                    <span className="relative">
                        <DourekIcon className="h-full w-full rounded-lg shadow-md" />
                        <span className="absolute -top-1.5 -left-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#E5383B] text-[10px] font-black leading-none text-white ring-2 ring-white dark:ring-slate-900">
                            +
                        </span>
                    </span>
                    {Array.from({ length: 4 }).map((_, i) => (
                        <span key={`b${i}`} className="aspect-square rounded-lg bg-slate-200 dark:bg-white/10" />
                    ))}
                </div>
                <div className="mt-1 grid grid-cols-4 gap-2.5 text-center text-[9px] font-bold text-slate-400">
                    <span /><span /><span /><span className="text-slate-900 dark:text-white">دورك</span>
                </div>
            </div>
        </div>
    );
}

/** نافذة «ثبّت دورك»: زر تثبيت مباشر إن أتاحه المتصفح، وإلا دليل مصوّر حسب الجهاز */
export function InstallGuideModal({ onClose }) {
    const { status, platform, promptInstall } = useInstallApp();
    const [busy, setBusy] = useState(false);
    const [confirmClose, setConfirmClose] = useState(false); // «هل تغلق دون تثبيت؟»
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
                <PhoneMockup />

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

                {confirmClose ? (
                    <div role="alertdialog" aria-label="تأكيد الإغلاق" className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-4 dark:border-red-500/30 dark:bg-red-500/10">
                        <p className="text-sm font-semibold text-red-900 dark:text-red-200">تغلق دون تثبيت التطبيق؟</p>
                        <p className="text-xs text-red-800/80 dark:text-red-200/80">يمكنك التثبيت لاحقًا من زر «ثبّت التطبيق» في الأعلى.</p>
                        <div className="grid grid-cols-2 gap-2">
                            <button type="button" className="btn-secondary" onClick={() => setConfirmClose(false)} autoFocus>
                                رجوع
                            </button>
                            <button
                                type="button"
                                onClick={onClose}
                                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#E5383B] px-5 text-sm font-bold text-white transition-colors hover:bg-red-700"
                            >
                                نعم، أغلق
                            </button>
                        </div>
                    </div>
                ) : (
                    <button
                        type="button"
                        onClick={() => setConfirmClose(true)}
                        className="btn-secondary w-full !py-3.5 text-base transition-all hover:!border-red-400 hover:!text-red-700 hover:shadow-[0_0_0_4px_rgba(229,56,59,0.18),0_0_18px_rgba(229,56,59,0.35)] dark:hover:!text-red-300"
                    >
                        إغلاق
                    </button>
                )}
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
