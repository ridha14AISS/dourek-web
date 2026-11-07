/** أيقونة شعار «دورك» المتجهية (Vector SVG) بدقة عالية */
export function DourekIcon({ className = 'h-10 w-10', framed = false }) {
    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 160 160"
            className={`${className} shrink-0 ${framed ? 'rounded-xl ring-2 ring-white/30 shadow-sm' : ''}`}
            aria-hidden="true"
        >
            <rect width="160" height="160" rx="36" fill="#0F6E4C" />
            <path
                d="M64 84A16 16 0 0 1 96 84M48 84A32 32 0 0 1 112 84M32 84A48 48 0 0 1 128 84"
                fill="none"
                stroke="#FFF"
                strokeWidth="6"
                strokeLinecap="round"
            />
            <circle cx="80" cy="84" r="6" fill="#E5383B" />
            <line
                x1="24"
                y1="106"
                x2="136"
                y2="106"
                stroke="#FFF"
                strokeOpacity=".55"
                strokeWidth="2.5"
                strokeDasharray="4 6"
            />
            <path
                d="M58 124L72 137L102 113"
                fill="none"
                stroke="#FFF"
                strokeWidth="6"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </svg>
    );
}

/** شعار «دورك» الكامل بعدة أوضاع (الشريط العلوي، الرئيسية، البطاقات، التذييل) */
export default function BrandLogo({ variant = 'header', className = '' }) {
    if (variant === 'hero') {
        return (
            <div className={`inline-flex flex-col items-center gap-3 ${className}`}>
                <DourekIcon className="h-20 w-20 sm:h-24 sm:w-24" />
                <div className="text-center">
                    <div className="flex items-baseline justify-center gap-2">
                        <span className="text-3xl font-black text-[#17352B] dark:text-white sm:text-4xl">دورك</span>
                        <span dir="ltr" className="text-sm font-bold tracking-wider text-emerald-700 dark:text-emerald-400 sm:text-base">
                            Dourek
                        </span>
                    </div>
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-300">
                        مصلحة الوثائق البيومترية بالبلدية · Rendez-vous biométrique
                    </div>
                </div>
            </div>
        );
    }

    if (variant === 'card') {
        return (
            <div className={`mb-4 flex items-center gap-3 border-b border-slate-100 pb-3.5 dark:border-white/10 ${className}`}>
                <DourekIcon className="h-11 w-11" />
                <div>
                    <div className="flex items-baseline gap-2">
                        <span className="text-lg font-extrabold text-[#17352B] dark:text-slate-100">دورك</span>
                        <span dir="ltr" className="text-xs font-bold tracking-wider text-emerald-700 dark:text-emerald-400">
                            Dourek
                        </span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        مصلحة الوثائق البيومترية بالبلدية
                    </div>
                </div>
            </div>
        );
    }

    if (variant === 'footer') {
        return (
            <div className={`inline-flex items-center justify-center gap-2.5 ${className}`}>
                <DourekIcon className="h-6 w-6" />
                <span className="font-bold text-[#17352B] dark:text-slate-200">دورك</span>
                <span className="text-slate-300 dark:text-slate-600">|</span>
                <span className="dark:text-slate-300">مصلحة الوثائق البيومترية بالبلدية</span>
                <span dir="ltr" className="hidden text-slate-400 sm:inline dark:text-slate-500">
                    · Rendez-vous biométrique
                </span>
            </div>
        );
    }

    // الوضع الافتراضي: الشريط العلوي
    return (
        <div className={`inline-flex items-center gap-2.5 ${className}`}>
            <DourekIcon className="h-10 w-10 max-[380px]:h-9 max-[380px]:w-9" />
            <div className="leading-tight">
                <div className="flex items-baseline gap-1.5">
                    <span className="text-xl font-extrabold text-[#17352B] dark:text-white">دورك</span>
                    <span dir="ltr" className="text-xs font-bold tracking-wider text-emerald-700 dark:text-emerald-400">
                        Dourek
                    </span>
                </div>
                <div className="text-[11px] font-medium text-slate-600 max-[380px]:hidden dark:text-slate-400">
                    مواعيد الوثائق البيومترية
                </div>
            </div>
        </div>
    );
}
