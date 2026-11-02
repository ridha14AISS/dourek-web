const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

export function toLatinDigits(value = '') {
    return String(value)
        .replace(/[٠-٩]/g, (d) => ARABIC_DIGITS.indexOf(d))
        .replace(/[۰-۹]/g, (d) => PERSIAN_DIGITS.indexOf(d));
}

export function onlyDigits(value = '') {
    return toLatinDigits(value).replace(/\D/g, '');
}

export function formatDate(isoDate) {
    if (!isoDate) {
        return '';
    }

    return new Date(`${isoDate}T00:00:00`).toLocaleDateString('ar-DZ', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });
}
export function formatDayChip(isoDate) {
    const date = new Date(`${isoDate}T00:00:00`);

    return {
        weekday: date.toLocaleDateString('ar-DZ', { weekday: 'long' }),
        label: date.toLocaleDateString('ar-DZ', { day: 'numeric', month: 'short' }),
    };
}
export function timeAgo(isoDate) {
    const seconds = Math.round((new Date(isoDate).getTime() - Date.now()) / 1000);
    const abs = Math.abs(seconds);

    if (abs < 45) {
        return 'الآن';
    }

    const rtf = new Intl.RelativeTimeFormat('ar-DZ', { numeric: 'auto' });

    if (abs < 3600) {
        return rtf.format(Math.round(seconds / 60), 'minute');
    }
    if (abs < 86400) {
        return rtf.format(Math.round(seconds / 3600), 'hour');
    }
    if (abs < 30 * 86400) {
        return rtf.format(Math.round(seconds / 86400), 'day');
    }

    return new Date(isoDate).toLocaleDateString('ar-DZ', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });
}
function pad(n) {
    return String(n).padStart(2, '0');
}

export function todayIso() {
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function addDaysIso(iso, days) {
    const d = new Date(`${iso}T00:00:00`);
    d.setDate(d.getDate() + days);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function daysBetween(fromIso, toIso) {
    return Math.round(
        (new Date(`${toIso}T00:00:00`) - new Date(`${fromIso}T00:00:00`)) / 86400000
    );
}