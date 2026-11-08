/** «البلدية، ولاية X» من بيانات الحساب */
export function describeResidence(user) {
    if (!user?.commune_name) return '';
    return `${user.commune_name}، ولاية ${user.wilaya_name}`;
}
