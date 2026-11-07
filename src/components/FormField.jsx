export default function FormField({ id, label, error, hint, className = '', children }) {
    return (
        <div className={`min-w-0 ${className}`}>
            <label htmlFor={id} className="label">
                {label}
            </label>
            {children}
            {hint && !error && <p className="mt-1 text-xs leading-relaxed text-slate-600">{hint}</p>}
            {error && <p className="field-error">{error}</p>}
        </div>
    );
}