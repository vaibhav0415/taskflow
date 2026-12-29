import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./context/auth.js";
import AuthPage from "./pages/AuthPage.jsx";
import Workspace from "./pages/Workspace.jsx";

export default function App() {
  const { user, loading } = useAuth();
  if (loading) return <p className="p-10 text-center text-slate-500">Loading…</p>;

  const guest = (page) => (user ? <Navigate to="/" replace /> : page);
  return (
    <Routes>
      <Route path="/" element={user ? <Workspace /> : <Navigate to="/login" replace />} />
      <Route path="/login" element={guest(<AuthPage key="login" mode="login" />)} />
      <Route path="/signup" element={guest(<AuthPage key="signup" mode="signup" />)} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
