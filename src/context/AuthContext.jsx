import { onAuthStateChanged } from 'firebase/auth';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { auth } from '@/config/firebase';
import { ROLES } from '@/constants/agencies.constants';
import * as authService from '@/services/auth.service';
import { getMyAccess } from '@/services/agencyAccess.service';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  // Papel na API (user, orgao, admin) e pedido de acesso de órgão
  const [access, setAccess] = useState(null);

  const refreshAccess = useCallback(async () => {
    if (!auth.currentUser) {
      setAccess(null);
      return null;
    }
    try {
      const data = await getMyAccess();
      setAccess(data);
      return data;
    } catch {
      // Sem perfil na API ainda (cadastro incompleto) ou API fora do ar
      const fallback = { role: ROLES.USER, agencyId: null, agency: null, request: null };
      setAccess(fallback);
      return fallback;
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setEmailVerified(Boolean(firebaseUser?.emailVerified));
      if (firebaseUser) await refreshAccess();
      else setAccess(null);
      setIsLoading(false);
    });

    return unsubscribe;
  }, [refreshAccess]);

  // O Firebase não avisa quando o email é verificado em outra aba,
  // então a tela chama isso quando o usuário clica em "já verifiquei"
  const refreshUser = useCallback(async () => {
    const refreshed = await authService.reloadCurrentUser();
    setEmailVerified(Boolean(refreshed?.emailVerified));
    return refreshed;
  }, []);

  const value = {
    user,
    isLoading,
    isAuthenticated: Boolean(user),
    emailVerified,
    refreshUser,
    access,
    role: access?.role ?? null,
    isAgency: access?.role === ROLES.AGENCY,
    isAdmin: access?.role === ROLES.ADMIN,
    refreshAccess,
    login: authService.login,
    logout: authService.logout,
    register: authService.register,
    resetPassword: authService.resetPassword,
    resendVerificationEmail: authService.resendVerificationEmail,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth deve ser usado dentro de AuthProvider');
  }
  return context;
}
