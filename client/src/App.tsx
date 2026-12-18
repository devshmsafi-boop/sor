import { Navigate, Route, Routes } from "react-router-dom";
import { RequireAuth } from "./auth/RequireAuth";
import LoginPage from "./auth/LoginPage";
import Formulaire6Page from "./public/Formulaire6Page";
import FormChoicePage from "./public/FormChoicePage";
import SorSubmissionPage from "./public/SorSubmissionPage";
import SorDashboard from "./pages/SorDashboard";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<FormChoicePage />} />
      <Route path="/formulaire-n6" element={<Formulaire6Page />} />
      <Route path="/sor" element={<SorSubmissionPage />} />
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
