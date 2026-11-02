export default function Placeholder({ title, message = 'هذه الصفحة قيد الإنشاء.' }) {
    return (
        <div className="card text-center">
            <h1 className="mb-2 text-xl font-bold">{title}</h1>
            <p className="text-slate-500">{message}</p>
        </div>
    );
}