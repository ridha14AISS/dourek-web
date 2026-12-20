import { useCallback, useEffect, useMemo, useState } from 'react';
import { currentSubscription } from '../utils/push';
import api from '../services/api';
import { AuthContext } from './useAuth';

function readStoredUser() {
    try {
        return JSON.parse(localStorage.getItem('user')) || null;
    } catch {
        return null;
    }
}

function saveSession({ token, user }) {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
}

function storeUser(user) {
    localStorage.setItem('user', JSON.stringify(user));
}

function clearSession() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
}

export function AuthProvider({ children }) {
    const [user, setUser] = useState(readStoredUser);

    // تبويب آخر في المتصفح نفسه سجّل الخروج أو الدخول أو حدّث الحساب: نتبعه فورًا
    useEffect(() => {
        const onStorage = (e) => {
            if (e.key === 'token' && !e.newValue) setUser(null);
            else if (e.key === 'user' || e.key === 'token') setUser(readStoredUser());
        };
        window.addEventListener('storage', onStorage);
        return () => window.removeEventListener('storage', onStorage);
    }, []);

    const login = useCallback(async (loginValue, password) => {
        const { data } = await api.post('/login', { login: loginValue, password });
        saveSession(data);
        setUser(data.user);
        return data.user;
    }, []);

    const register = useCallback(async (payload) => {
        const { data } = await api.post('/register', payload);
        saveSession(data);
        setUser(data.user);
        return data.user;
    }, []);

    /** تحديث بيانات المستخدم محليًا (مثلًا بعد حفظ بيانات الميلاد) */
    const updateUser = useCallback((next) => {
        storeUser(next);
        setUser(next);
    }, []);

    /** إعادة تحميل المستخدم من الخادم (مثلًا بعد حجز يقفل بيانات الميلاد) */
    const refreshUser = useCallback(async () => {
        const { data } = await api.get('/me');
        const next = data.data ?? data;
        storeUser(next);
        setUser(next);
        return next;
    }, []);

    const logout = useCallback(async () => {
        // هذا الجهاز يتوقف عن استقبال إشعارات الحساب (قد يدخل منه شخص آخر بعد الخروج)
        const subscription = await currentSubscription().catch(() => null);
        try {
            await api.post('/logout', subscription ? { push_endpoint: subscription.endpoint } : {});
        } catch {
            // حتى لو فشل الطلب نُنهي الجلسة محليًا
        }
        await subscription?.unsubscribe().catch(() => {});
        clearSession();
        setUser(null);
    }, []);

    const value = useMemo(
        () => ({ user, login, register, logout, updateUser, refreshUser }),
        [user, login, register, logout, updateUser, refreshUser]
    );

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
