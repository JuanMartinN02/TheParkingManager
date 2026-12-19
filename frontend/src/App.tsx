import { Navigate, Route, Routes } from 'react-router-dom';
import { RequireRole, RequireSession } from './auth/guards';
import { homeFor } from './auth/home';
import { useSession } from './auth/SessionContext';
import { AppShell } from './components/AppShell';
import { ApartmentsPage } from './pages/admin/ApartmentsPage';
import { ChangePasswordPage } from './pages/auth/ChangePasswordPage';
import { LoginPage } from './pages/auth/LoginPage';
import { LookupPage } from './pages/operator/LookupPage';
import { MapPage } from './pages/operator/MapPage';
import { ResidentHomePage } from './pages/resident/ResidentHomePage';
import { PropertyProvider } from './auth/PropertyContext';
import { SpotsPage } from './pages/admin/SpotsPage';
import { ActivityPage } from './pages/admin/ActivityPage';
import { PropertiesPage } from './pages/admin/PropertiesPage';
import { UsersPage } from './pages/admin/UsersPage';

// Any unknown address sends the user to their own home screen
function HomeRedirect() {
  const { me, loading } = useSession();
  if (loading) return null;
  return <Navigate to={me ? homeFor(me) : '/login'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/change-password" element={<RequireSession allowPasswordChange><ChangePasswordPage /></RequireSession>} />

      <Route element={<RequireSession><PropertyProvider><AppShell /></PropertyProvider></RequireSession>}>
        <Route path="/lookup" element={<RequireRole roles={['SUPER_ADMIN', 'PROPERTY_ADMIN', 'TOWING_OPERATOR']}><LookupPage /></RequireRole>} />
        <Route path="/map" element={<RequireRole roles={['SUPER_ADMIN', 'PROPERTY_ADMIN', 'TOWING_OPERATOR']}><MapPage /></RequireRole>} />
        <Route path="/map" element={<RequireRole roles={['SUPER_ADMIN', 'PROPERTY_ADMIN', 'TOWING_OPERATOR', 'RESIDENT']}><MapPage /></RequireRole>} />
        <Route path="/admin/apartments" element={<RequireRole roles={['SUPER_ADMIN', 'PROPERTY_ADMIN']}><ApartmentsPage /></RequireRole>} />
        <Route path="/admin/spots" element={<RequireRole roles={['SUPER_ADMIN', 'PROPERTY_ADMIN']}><SpotsPage /></RequireRole>} />
        <Route path="/admin/properties" element={<RequireRole roles={['SUPER_ADMIN']}><PropertiesPage /></RequireRole>} />
        <Route path="/admin/users" element={<RequireRole roles={['SUPER_ADMIN']}><UsersPage /></RequireRole>} />
        <Route path="/admin/activity" element={<RequireRole roles={['SUPER_ADMIN']}><ActivityPage /></RequireRole>} />
        <Route path="/me" element={<RequireRole roles={['RESIDENT']}><ResidentHomePage /></RequireRole>} />
      </Route>

      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
}