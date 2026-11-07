import api, { getErrorMessage } from '../services/api';

/** يجلب ملفًا يحتاج توكنًا (مثل الوصل PDF) ويحفظه في جهاز المستخدم */
export async function downloadFile(url, filename) {
    try {
        const response = await api.get(url, {
            responseType: 'blob',
            headers: { Accept: 'application/pdf, application/json' },
        });

        const blobUrl = URL.createObjectURL(response.data);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
    } catch (error) {
        // عند الخطأ يصل الرد كملف، فنحوّله إلى JSON لنقرأ رسالة الخادم
        const data = error.response?.data;
        if (data instanceof Blob) {
            try {
                error.response.data = JSON.parse(await data.text());
            } catch {
                // نتركه كما هو فتظهر الرسالة العامة
            }
        }
        throw new Error(getErrorMessage(error), { cause: error });
    }
}
/** يجلب ملفًا محميًا (وثيقة مرفوعة) ويعيده Blob للمعاينة */
export async function fetchBlob(url) {
    try {
        const response = await api.get(url, { responseType: 'blob' });
        return response.data;
    } catch (error) {
        const data = error.response?.data;
        if (data instanceof Blob) {
            try {
                error.response.data = JSON.parse(await data.text());
            } catch {
                // نتركه كما هو فتظهر الرسالة العامة
            }
        }
        throw new Error(getErrorMessage(error), { cause: error });
    }
}