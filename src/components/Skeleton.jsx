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
