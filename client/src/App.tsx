import { Navigate, Route, Routes } from "react-router-dom";
import { RequireAuth } from "./auth/RequireAuth";
import LoginPage from "./auth/LoginPage";
import Formulaire6Page from "./public/Formulaire6Page";
import SorDashboard from "./pages/SorDashboard";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Formulaire6Page />} />
      <Route path="/formulaire-n6" element={<Formulaire6Page />} />
      <Route path="/admin/login" element={<LoginPage />} />
      <Route path="/dashboard" element={<Navigate to="/admin" replace />} />
      <Route
        path="/admin/*"
        element={
          <RequireAuth>
            <SorDashboard />
          </RequireAuth>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
