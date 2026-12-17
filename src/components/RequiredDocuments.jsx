import { FileText } from 'lucide-react';

/**
 * الوثائق التي يُحضرها المواطن يوم موعد الإيداع. لا تُرفع على المنصة:
 * المواطن يطّلع على القائمة، والعون يفحص الأصول عند الشباك.
 *
 * items: [{ kind, label }]
 * compact: قائمة مختصرة داخل بطاقة (بلا العنوان والشرح)
 */
export default function RequiredDocuments({ items = [], compact = false, title = 'الوثائق التي تُحضرها يوم الموعد' }) {
    if (items.length === 0) {
        return null;
    }

    const list = (
        <ul className="space-y-1.5">
            {items.map((item) => (
                <li key={item.kind} className="flex items-start gap-2 text-sm">
                    <FileText className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                    <span>{item.label}</span>
                </li>
            ))}
        </ul>
    );

    if (compact) {
        return list;
    }

    return (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 dark:border-emerald-500/30 dark:bg-emerald-500/10">
            <h3 className="font-semibold text-emerald-900 dark:text-emerald-200">{title}</h3>
            <p className="mb-3 mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                لا حاجة لرفع أي ملف: أحضر الأصل مع نسخة من كل وثيقة، ويفحصها العون عند الشباك.
            </p>
            {list}
        </div>
    );
}
