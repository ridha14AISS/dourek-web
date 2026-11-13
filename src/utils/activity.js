import { todayIso } from './format';

/** الفترة كمعاملات للـ API. null إذا كانت الفترة المخصصة ناقصة أو مقلوبة */
export function periodParams({ period, from, to }) {
    if (period !== 'custom') return { period };
    if (!from || !to || from > to) return null;
    return { period, from, to };
}

export function initialPeriod() {
    return { period: 'today', from: todayIso(), to: todayIso() };
}

/** «من الأحد 8 نوفمبر إلى السبت 14 نوفمبر» */
export function rangeLabel(range) {
    if (!range) return '';
    const fmt = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString('ar-DZ', { weekday: 'long', day: 'numeric', month: 'long' });
    return range.from === range.to ? fmt(range.from) : `من ${fmt(range.from)} إلى ${fmt(range.to)}`;
}
