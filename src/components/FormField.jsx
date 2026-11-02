export default function FormField({ id, label, error, hint, children }) {
    return (
        <div>
            <label htmlFor={id} className="label">
                {label}
            </label>
            {children}
            {hint && !error && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
            {error && <p className="field-error">{error}</p>}
        </div>
    );
}