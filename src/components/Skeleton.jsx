/** هياكل تحميل موحّدة: تحجز مكان المحتوى فلا تقفز الصفحة عند وصول البيانات */

const bone = 'animate-pulse rounded-lg bg-slate-200 dark:bg-white/10';

export function Bone({ className = '' }) {
    return <div className={`${bone} ${className}`} aria-hidden="true" />;
}

/** صفوف قائمة (مواعيد، أعوان، أيام) */
export function SkeletonRows({ rows = 4, className = '' }) {
    return (
        <div
            role="status"
            aria-label="جارٍ التحميل"
            className={`divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white ${className}`}
        >
            {Array.from({ length: rows }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 px-4 py-3">
                    <Bone className="h-8 w-24 shrink-0" />
                    <div className="flex-1 space-y-2">
                        <Bone className="h-3.5 w-1/3" />
                        <Bone className="h-3 w-2/3" />
                    </div>
                    <Bone className="h-6 w-20 shrink-0 rounded-full" />
                </div>
            ))}
            <span className="sr-only">جارٍ التحميل...</span>
        </div>
    );
}

/** بطاقات (ملفات المواطن) */
export function SkeletonCards({ count = 2, className = '' }) {
    return (
        <div role="status" aria-label="جارٍ التحميل" className={`grid gap-4 md:grid-cols-2 ${className}`}>
            {Array.from({ length: count }).map((_, i) => (
                <div key={i} className="card space-y-4">
                    <div className="flex items-start justify-between gap-3">
                        <div className="space-y-2">
                            <Bone className="h-4 w-32" />
                            <Bone className="h-3 w-20" />
                        </div>
                        <Bone className="h-6 w-20 rounded-full" />
                    </div>
                    <Bone className="h-2 w-full" />
                    <div className="flex gap-3">
                        <Bone className="h-24 w-24 shrink-0 rounded-xl" />
                        <div className="flex-1 space-y-2 pt-1">
                            <Bone className="h-3.5 w-3/4" />
                            <Bone className="h-3 w-1/2" />
                            <Bone className="h-3 w-2/5" />
                        </div>
                    </div>
                    <div className="flex gap-2">
                        <Bone className="h-11 flex-1" />
                        <Bone className="h-11 w-11" />
                    </div>
                </div>
            ))}
            <span className="sr-only">جارٍ التحميل...</span>
        </div>
    );
}

/** بطاقات أرقام (الإحصائيات) */
export function SkeletonStats({ count = 4 }) {
    return (
        <div role="status" aria-label="جارٍ التحميل" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {Array.from({ length: count }).map((_, i) => (
                <div key={i} className="card space-y-3">
                    <Bone className="h-3 w-24" />
                    <Bone className="h-8 w-16" />
                </div>
            ))}
            <span className="sr-only">جارٍ التحميل...</span>
        </div>
    );
}

/** فترات المواعيد: شريط الأيام ثم شبكة الفترات */
export function SkeletonSlots() {
    return (
        <div role="status" aria-label="جارٍ تحميل الفترات المتاحة" className="space-y-5">
            <div className="space-y-3">
                <Bone className="h-4 w-24" />
                <div className="flex gap-2 overflow-hidden">
                    {Array.from({ length: 5 }).map((_, i) => (
                        <Bone key={i} className="h-14 w-20 shrink-0 rounded-xl" />
                    ))}
                </div>
            </div>
            <div className="space-y-3">
                <Bone className="h-4 w-24" />
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                    {Array.from({ length: 8 }).map((_, i) => (
                        <Bone key={i} className="h-16 w-full" />
                    ))}
                </div>
            </div>
            <span className="sr-only">جارٍ التحميل...</span>
        </div>
    );
}

/** قائمة قصيرة (الوثائق المطلوبة، اختيارات) */
export function SkeletonList({ rows = 3, className = '' }) {
    return (
        <div role="status" aria-label="جارٍ التحميل" className={`space-y-2.5 ${className}`}>
            {Array.from({ length: rows }).map((_, i) => (
                <div key={i} className="flex items-center gap-2.5">
                    <Bone className="h-5 w-5 shrink-0 rounded-md" />
                    <Bone className={`h-3.5 ${['w-2/3', 'w-1/2', 'w-3/5', 'w-2/5'][i % 4]}`} />
                </div>
            ))}
            <span className="sr-only">جارٍ التحميل...</span>
        </div>
    );
}

/** تفاصيل ملف: أقسام بعناوين وأسطر «حقل: قيمة» */
export function SkeletonDetails({ sections = 2 }) {
    return (
        <div role="status" aria-label="جارٍ تحميل الملف" className="space-y-4">
            {Array.from({ length: sections }).map((_, s) => (
                <div key={s} className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-white/10">
                    <Bone className="h-4 w-28" />
                    {Array.from({ length: 4 }).map((__, i) => (
                        <div key={i} className="flex items-center justify-between gap-4">
                            <Bone className="h-3.5 w-24" />
                            <Bone className="h-3.5 w-36" />
                        </div>
                    ))}
                </div>
            ))}
            <span className="sr-only">جارٍ التحميل...</span>
        </div>
    );
}
