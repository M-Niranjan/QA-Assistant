import React, { createContext, useContext, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { firebaseClient } from '@/services/firebaseClient';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  firebaseReady: boolean;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: false,
  firebaseReady: false,
  authModalOpen: false,
  setAuthModalOpen: () => undefined,
  logout: async () => undefined,
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(firebaseClient.isConfigured());
  const [authModalOpen, setAuthModalOpen] = useState(false);

  useEffect(() => {
    const unsub = firebaseClient.subscribeAuth((nextUser) => {
      setUser(nextUser);
      setLoading(false);
    });
    return unsub;
  }, []);

  const logout = async () => {
    await firebaseClient.logout();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        firebaseReady: firebaseClient.isConfigured(),
        authModalOpen,
        setAuthModalOpen,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
