import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';

/**
 * Rotas restritas a um papel da API (ex.: 'orgao', 'admin').
 * A API também valida o papel; isto só evita mostrar telas que dariam 403.
 */
export default function RoleRoute({ roles }) {
  const { isAuthenticated, isLoading, role } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <div className="page-loading">Carregando...</div>;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (!roles.includes(role)) {
    return (
      <div className="page">
        <div className="empty-state card">
          <span aria-hidden="true">🔒</span>
          <p>Esta área é restrita. Sua conta não tem permissão para acessá-la.</p>
          <Link to="/" className="btn">
            Voltar ao mapa
          </Link>
        </div>
      </div>
    );
  }

  return <Outlet />;
}
