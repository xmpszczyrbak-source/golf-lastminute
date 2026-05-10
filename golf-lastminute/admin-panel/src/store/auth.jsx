import { createContext, useContext, useState, useEffect } from 'react';
import { authApi } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [club, setClub] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem('adminData');
    if (stored) {
      try {
        const { admin, club } = JSON.parse(stored);
        setAdmin(admin);
        setClub(club);
      } catch { localStorage.clear(); }
    }
    setLoading(false);
  }, []);

  const login = async (email, password) => {
    const { data } = await authApi.login(email, password);
    const { admin, accessToken, refreshToken } = data.data;
    localStorage.setItem('accessToken', accessToken);
    localStorage.setItem('refreshToken', refreshToken);
    localStorage.setItem('adminData', JSON.stringify({ admin, club: admin.club }));
    setAdmin(admin);
    setClub(admin.club);
    return admin;
  };

  const logout = async () => {
    const refreshToken = localStorage.getItem('refreshToken');
    await authApi.logout(refreshToken).catch(() => {});
    localStorage.clear();
    setAdmin(null);
    setClub(null);
  };

  const updateClub = (updated) => {
    setClub(updated);
    const stored = localStorage.getItem('adminData');
    if (stored) {
      const data = JSON.parse(stored);
      localStorage.setItem('adminData', JSON.stringify({ ...data, club: updated }));
    }
  };

  return (
    <AuthContext.Provider value={{ admin, club, loading, login, logout, updateClub }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
