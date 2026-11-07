import { useCallback, useMemo, useState } from 'react';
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

function clearSession() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
}

export function AuthProvider({ children }) {
    const [user, setUser] = useState(readStoredUser);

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

    const logout = useCallback(async () => {
        try {
            await api.post('/logout');
        } catch {
            // حتى لو فشل الطلب نُنهي الجلسة محليًا
        }
        clearSession();
        setUser(null);
    }, []);

    const value = useMemo(
        () => ({ user, login, register, logout }),
        [user, login, register, logout]
    );

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
