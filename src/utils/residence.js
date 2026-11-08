import wilayas from '../data/dz/wilayas.json';

/** «البلدية، ولاية X» من بيانات الحساب */
export function describeResidence(user) {
    if (!user?.commune_name) return '';
    return `${user.commune_name}، ولاية ${user.wilaya_name}`;
}

/** اسم الولاية من رمزها (متزامن، الملف صغير) */
export function wilayaName(code) {
    return wilayas.find((w) => w.code === String(code).padStart(2, '0'))?.ar || '';
}

let communesCache = null;
/** اسم البلدية من معرّفها (يحمّل قائمة البلديات عند الحاجة مرة واحدة) */
export async function communeName(id) {
    if (!communesCache) {
        const mod = await import('../data/dz/communes.json');
        communesCache = mod.default ?? mod;
    }
    return communesCache.find((c) => c.id === Number(id))?.ar || '';
}
