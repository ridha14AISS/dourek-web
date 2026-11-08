import { useEffect, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { MOTION_EVENT, motionPaused, setMotionPaused } from '../utils/motionPref';

/** زر إيقاف/تشغيل الحركات التلقائية (الخلفية المتحركة وغيرها) */
export default function MotionToggle({ className = '', showLabel = false }) {
    const [off, setOff] = useState(motionPaused);

    useEffect(() => {
        const sync = () => setOff(motionPaused());
        window.addEventListener(MOTION_EVENT, sync);
        return () => window.removeEventListener(MOTION_EVENT, sync);
    }, []);

    const label = off ? 'تشغيل الحركات' : 'إيقاف الحركات';

    return (
        <button
            type="button"
            aria-pressed={off}
            aria-label={label}
            title={label}
            onClick={() => setMotionPaused(!off)}
            className={`inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10 ${
                showLabel ? 'px-4 text-sm font-semibold' : 'w-10'
            } ${className}`}
        >
            {off ? <Play className="h-5 w-5" aria-hidden="true" /> : <Pause className="h-5 w-5" aria-hidden="true" />}
            {showLabel && <span>{label}</span>}
        </button>
    );
}
