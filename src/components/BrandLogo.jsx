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
            <div className={`inline-flex flex-col items-center ${className}`}>
                <img
                    src="/dourek-logo.svg"
                    alt="دورك — Dourek | Rendez-vous biométrique · Commune"
                    className="h-24 w-auto sm:h-28"
                />
            </div>
        );
    }

    if (variant === 'card') {
        return (
            <div className={`mb-4 flex items-center gap-3 border-b border-slate-100 pb-3.5 ${className}`}>
                <DourekIcon className="h-11 w-11 shadow-sm" />
                <div>
                    <div className="flex items-baseline gap-2">
                        <span className="text-lg font-extrabold text-[#17352B]">دورك</span>
                        <span dir="ltr" className="text-xs font-bold tracking-wider text-emerald-700">
                            Dourek
                        </span>
                    </div>
                    <div className="text-[11px] text-slate-500">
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
                <span className="font-bold text-[#17352B]">دورك</span>
                <span className="text-slate-300">|</span>
                <span>مصلحة الوثائق البيومترية بالبلدية</span>
                <span dir="ltr" className="hidden text-slate-400 sm:inline">
                    · Rendez-vous biométrique
                </span>
            </div>
        );
    }

    if (variant === 'nav') {
        return (
            <div className={`inline-flex items-center gap-2.5 ${className}`}>
                <DourekIcon className="h-9 w-9 shrink-0 transition-transform group-hover:scale-105" />
                <div className="leading-tight text-start">
                    <div className="text-base font-extrabold text-white">دورك</div>
                    <div dir="ltr" className="text-[11px] font-bold tracking-wide text-emerald-400">
                        Dourek
                    </div>
                </div>
            </div>
        );
    }

    // الوضع الافتراضي: الشريط العلوي (header)
    return (
        <div className={`inline-flex items-center gap-2.5 ${className}`}>
            <DourekIcon className="h-10 w-10 transition-transform group-hover:scale-105" />
            <div className="leading-tight">
                <div className="flex items-baseline gap-1.5">
                    <span className="text-xl font-extrabold text-[#17352B]">دورك</span>
                    <span
                        dir="ltr"
                        className="text-xs font-bold tracking-wider text-[#0F6E4C]"
                    >
                        Dourek
                    </span>
                </div>
                <div className="text-[10px] font-medium text-slate-500">
                    مواعيد الوثائق البيومترية
                </div>
            </div>
        </div>
    );
}

