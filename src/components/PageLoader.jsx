import { DourekIcon } from './BrandLogo';

/**
 * شاشة تحميل كاملة الشاشة يقفز فيها شعار «دورك» في مكانه حتى انتهاء التحميل
 */
export default function PageLoader({ message = 'جارٍ التحميل...' }) {
    return (
        <div
            className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-slate-50/95 backdrop-blur-sm print:hidden"
            role="status"
            aria-live="polite"
        >
            <div className="flex flex-col items-center">
                {/* الأيقونة تقفز في مكانها */}
                <div className="animate-dourek-jump">
                    <DourekIcon className="h-24 w-24 drop-shadow-md" />
                </div>

                {/* الظل الأرضي المتزامن مع القفزة */}
                <div className="animate-dourek-shadow mt-2.5 h-2.5 w-14 rounded-full bg-[#0F6E4C]" />

                {/* اسم المنصة ورسالة التحميل */}
                <div className="mt-5 text-center">
                    <div className="flex items-baseline justify-center gap-1.5">
                        <span className="text-2xl font-extrabold text-[#17352B]">دورك</span>
                        <span dir="ltr" className="text-sm font-bold tracking-wider text-[#0F6E4C]">
                            Dourek
                        </span>
                    </div>
                    {message && (
                        <p className="mt-1 text-xs font-medium text-slate-500">{message}</p>
                    )}
                </div>
            </div>
        </div>
    );
}

