
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
} from "react-router-dom";

import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";

import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";

import "./App.css";
import Clients from "./pages/Clients";
import Employees from "./pages/Employees";
import Documents from "./pages/Documents";
function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />

          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          <Route element={<ProtectedRoute />}>
  <Route path="/dashboard" element={<Dashboard />} />
  <Route path="/clients" element={<Clients />} />
  <Route path="/employees" element={<Employees />} />
</Route>

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
          <Route path="/documents" element={<Documents />} />

        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
