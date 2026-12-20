import axios from 'axios';

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api',
    headers: { Accept: 'application/json' },
});

// إرسال التوكن مع كل طلب
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// انتهاء صلاحية التوكن: نمسح الجلسة ونعيد المستخدم لصفحة الدخول
api.interceptors.response.use(
    (response) => {
        // طلب يغيّر بيانات نجح: المزامنة تُعلم التبويبات الأخرى وتدقق البصمة فورًا
        const method = (response.config?.method || 'get').toLowerCase();
        if (method !== 'get' && !String(response.config?.url || '').endsWith('/sync')) {
            window.dispatchEvent(new Event('dourek:mutated'));
        }
        return response;
    },
    (error) => {
        if (error.response?.status === 401 && localStorage.getItem('token')) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            window.location.href = '/login';
        }
        return Promise.reject(error);
    }
);

/** أول رسالة خطأ مفهومة من استجابة الخادم */
export function getErrorMessage(error, fallback = 'حدث خطأ غير متوقع، حاول مرة أخرى.') {
    if (!error.response) {
        return 'تعذّر الاتصال بالخدمة. تحقق من اتصالك بالإنترنت ثم أعد المحاولة.';
    }

    const { status, data } = error.response;

    if (status === 429) {
        const wait = Number(error.response.headers?.['retry-after']);
        return wait > 0
            ? `محاولات كثيرة. أعد المحاولة بعد ${wait} ثانية.`
            : 'محاولات كثيرة، انتظر دقيقة ثم أعد المحاولة.';
    }

    // أخطاء الخادم الداخلية لا تُعرض للمستخدم (قد تكشف تفاصيل تقنية)
    if (status >= 500) {
        return fallback;
    }

    if (data?.errors) {
        const first = Object.values(data.errors)[0];
        if (Array.isArray(first) && first[0]) {
            return first[0];
        }
    }

    return data?.message || fallback;
}

/** أخطاء الحقول بصيغة { اسم_الحقل: 'الرسالة' } */
export function getFieldErrors(error) {
    const errors = error.response?.data?.errors;
    if (!errors) {
        return {};
    }

    return Object.fromEntries(
        Object.entries(errors).map(([field, messages]) => [field, messages[0]])
    );
}

/** تحميل وصل الموعد بصيغة PDF عبر المسار المحمي /citizen/appointments/{appointment}/receipt */
export async function downloadReceipt(appointmentId, receiptNumber) {
    try {
        const response = await api.get(`/citizen/appointments/${appointmentId}/receipt`, {
            responseType: 'blob',
        });

        const blob = new Blob([response.data], { type: 'application/pdf' });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `receipt-${receiptNumber || appointmentId}.pdf`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
    } catch (error) {
        if (error.response?.data instanceof Blob) {
            try {
                const text = await error.response.data.text();
                error.response.data = JSON.parse(text);
            } catch {
                // إذا لم تكن الاستجابة JSON نتركها كما هي
            }
        }
        throw error;
    }
}

/** تحميل ملف محمي (مثل تصدير CSV) عبر طلب موثَّق ثم حفظه باسم معيّن */
export async function downloadFile(path, params, filename) {
    try {
        const response = await api.get(path, { params, responseType: 'blob' });
        const url = window.URL.createObjectURL(response.data);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
    } catch (error) {
        if (error.response?.data instanceof Blob) {
            try {
                error.response.data = JSON.parse(await error.response.data.text());
            } catch {
                // ليست JSON: نتركها كما هي
            }
        }
        throw error;
    }
}

export default api;
