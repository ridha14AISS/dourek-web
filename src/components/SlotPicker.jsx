import { useMemo, useState } from 'react';
import { formatDayChip } from '../utils/format';

export default function SlotPicker({ slots, value, onChange }) {
    const [pickedDate, setPickedDate] = useState('');

    const days = useMemo(() => {
        const map = new Map();
        slots.forEach((slot) => {
            if (!map.has(slot.date)) map.set(slot.date, []);
            map.get(slot.date).push(slot);
        });
        return Array.from(map, ([date, items]) => ({ date, items }));
    }, [slots]);

    if (days.length === 0) {
        return <div className="alert-error">لا توجد فترات متاحة حاليًا.</div>;
    }

    const activeDate = days.some((day) => day.date === pickedDate) ? pickedDate : days[0].date;
    const current = days.find((day) => day.date === activeDate);

    return (
        <div className="space-y-4">
            <div className="flex gap-2 overflow-x-auto pb-2">
                {days.map(({ date }) => {
                    const chip = formatDayChip(date);
                    const selected = date === activeDate;

                    return (
                        <button
                            key={date}
                            type="button"
                            onClick={() => setPickedDate(date)}
                            className={`shrink-0 rounded-xl border px-4 py-2 text-center text-sm transition ${selected
                                ? 'border-emerald-700 bg-emerald-700 text-white'
                                : 'border-slate-200 bg-white hover:border-slate-300'
                                }`}
                        >
                            <div className="text-xs opacity-80">{chip.weekday}</div>
                            <div className="font-semibold">{chip.label}</div>
                        </button>
                    );
                })}
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {current.items.map((slot) => {
                    const selected = slot.id === value;

                    return (
                        <button
                            key={slot.id}
                            type="button"
                            onClick={() => onChange(slot.id)}
                            aria-pressed={selected}
                            className={`rounded-lg border px-3 py-3 text-center text-sm transition ${selected
                                ? 'border-emerald-600 bg-emerald-50 ring-2 ring-emerald-100'
                                : 'border-slate-200 bg-white hover:border-slate-300'
                                }`}
                        >
                            <div dir="ltr" className="font-semibold">
                                {slot.start_time} - {slot.end_time}
                            </div>
                            <div className="text-xs text-slate-500">{slot.remaining} متاح</div>
                            {slot.priority_left > 0 && (
                                <div className="mt-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                                    منها {slot.priority_left} لحصة التلاميذ
                                </div>
                            )}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}