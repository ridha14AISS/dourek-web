import { FilePenLine } from 'lucide-react';

/**
 * شارة للعون: المواطن صحّح وثائق ملفه بعد أن أُخطر بنقصه.
 * correction = { note, corrected_at, documents: [{ id, kind, label }] } أو null
 */
export default function CorrectionBadge({ correction }) {
    if (!correction?.documents?.length) return null;

    const count = correction.documents.length;

    return (
        <span
            title={`تم تصحيح: ${correction.documents.map((d) => d.label).join('، ')}`}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-sky-300 bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-800"
        >
            <FilePenLine className="h-3.5 w-3.5" aria-hidden="true" />
            صُحّح {count === 1 ? 'وثيقة' : `${count} وثائق`}
        </span>
    );
}
