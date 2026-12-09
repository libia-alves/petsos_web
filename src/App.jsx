import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';
import ProtectedRoute from '@/components/ProtectedRoute';
import RoleRoute from '@/components/RoleRoute';
import { ROLES } from '@/constants/agencies.constants';
import AppLayout from '@/layouts/AppLayout';
import AdminAgencyRequestsPage from '@/pages/AdminAgencyRequestsPage';
import AgencyAccessRequestPage from '@/pages/AgencyAccessRequestPage';
import AgencyCasePage from '@/pages/AgencyCasePage';
import AgencyDossierPage from '@/pages/AgencyDossierPage';
import AgencyInboxPage from '@/pages/AgencyInboxPage';
import ComplaintDetailPage from '@/pages/ComplaintDetailPage';
import ComplaintsPage from '@/pages/ComplaintsPage';
import CreateComplaintPage from '@/pages/CreateComplaintPage';
import ForgotPasswordPage from '@/pages/ForgotPasswordPage';
import LoginPage from '@/pages/LoginPage';
import MapPage from '@/pages/MapPage';
import NotFoundPage from '@/pages/NotFoundPage';
import RegisterPage from '@/pages/RegisterPage';
import QuickComplaintPage from '@/pages/QuickComplaintPage';
import TrackProtocolPage from '@/pages/TrackProtocolPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/cadastro" element={<RegisterPage />} />
          <Route path="/recuperar-senha" element={<ForgotPasswordPage />} />

          <Route element={<AppLayout />}>
            {/* Visitantes podem ver o mapa e as denúncias públicas, como no app */}
            <Route path="/" element={<MapPage />} />
            <Route path="/denuncias" element={<ComplaintsPage />} />
            <Route path="/denuncias/:id" element={<ComplaintDetailPage />} />
            <Route path="/acompanhar" element={<TrackProtocolPage />} />
            {/* Denúncia em 60 segundos: aberta, sem login */}
            <Route path="/denunciar" element={<QuickComplaintPage />} />

            <Route element={<ProtectedRoute />}>
              <Route path="/denuncias/nova" element={<CreateComplaintPage />} />
              <Route path="/orgaos/solicitar-acesso" element={<AgencyAccessRequestPage />} />
            </Route>

            {/* Caixa institucional: só contas de órgão aprovadas */}
            <Route element={<RoleRoute roles={[ROLES.AGENCY]} />}>
              <Route path="/orgao" element={<AgencyInboxPage />} />
              <Route path="/orgao/casos/:id" element={<AgencyCasePage />} />
              <Route path="/orgao/casos/:id/dossie" element={<AgencyDossierPage />} />
            </Route>

            <Route element={<RoleRoute roles={[ROLES.ADMIN]} />}>
              <Route path="/admin/orgaos" element={<AdminAgencyRequestsPage />} />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
