import { Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthProvider";
import { RequireAuth } from "./auth/RequireAuth";
import LoginPage from "./auth/LoginPage";
import Formulaire6Page from "./public/Formulaire6Page";
import { AppProvider } from "./hooks/useApp";
import { AppShell } from "./components/layout/AppShell";
import Overview from "./pages/Overview";
import EmployeePerformance from "./pages/EmployeePerformance";
import EmployeeProfile from "./pages/EmployeeProfile";
import Employees from "./pages/Employees";
import Supervisors from "./pages/Supervisors";
import Teams from "./pages/Teams";
import TeamDetail from "./pages/TeamDetail";
import Behavioral from "./pages/Behavioral";
import Hse from "./pages/Hse";
import Actions from "./pages/Actions";
import Training from "./pages/Training";
import Reports from "./pages/Reports";
import Settings from "./pages/Settings";

/**
 * Deux zones distinctes :
 *
 * 1. Publique — `/` et `/formulaire-n6` : aucune authentification, aucun
 *    AppProvider (pas besoin du dataset admin complet pour saisir et
 *    imprimer le Formulaire n°6).
 * 2. Admin — tout ce qui était avant sur `/` vit maintenant sous `/admin/*`,
 *    protégé par `RequireAuth` (session Supabase), puis par l'AppShell /
 *    AppProvider existants, inchangés.
 *
 * `/admin/login` est en dehors de `RequireAuth` (sinon boucle de redirection).
 */
export default function App() {
  return (
    <AuthProvider>
      <Routes>
        {/* --- Zone publique --- */}
        <Route path="/" element={<Formulaire6Page />} />
        <Route path="/formulaire-n6" element={<Formulaire6Page />} />

        {/* --- Connexion admin --- */}
        <Route path="/admin/login" element={<LoginPage />} />

        {/* --- Zone admin protégée --- */}
        <Route
          path="/admin/*"
          element={
            <RequireAuth>
              <AppProvider>
                <AdminRoutes />
              </AppProvider>
            </RequireAuth>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}

/**
 * Routes admin, montées telles quelles (mêmes pages, mêmes composants) sous
 * le préfixe `/admin`. Seul le montage change — le contenu des pages n'est
 * pas modifié.
 */
function AdminRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Overview />} />
        <Route path="performance" element={<EmployeePerformance />} />
        <Route path="performance/employees/:id" element={<EmployeeProfile />} />
        <Route path="employees" element={<Employees />} />
        <Route path="employees/:id" element={<EmployeeProfile />} />
        <Route path="supervisors" element={<Supervisors />} />
        <Route path="teams" element={<Teams />} />
        <Route path="teams/:id" element={<TeamDetail />} />
        <Route path="behavioral" element={<Behavioral />} />
        <Route path="hse" element={<Hse />} />
        <Route path="actions" element={<Actions />} />
        <Route path="training" element={<Training />} />
        <Route path="reports" element={<Reports />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>
    </Routes>
  );
}
