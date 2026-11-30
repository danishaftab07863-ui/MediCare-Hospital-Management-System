
import { Navigate, Route, Routes } from "react-router-dom";
import { Activity } from "lucide-react";

import { useAuth } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import DashboardLayout from "./layouts/DashboardLayout";

import Login from "./pages/Login";
import Register from "./pages/Register";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";

import Dashboard from "./pages/Dashboard";
import Doctors from "./pages/Doctors";
import Appointments from "./pages/Appointments";
import Patients from "./pages/Patients";
import Bills from "./pages/Bills";
import UsersPage from "./pages/Users";
import Prescriptions from "./pages/Prescriptions";
import Reports from "./pages/Reports";
import MedicalRecords from "./pages/MedicalRecords";

function HomeRedirect() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Activity
          className="animate-pulse text-blue-600"
          size={35}
        />
      </div>
    );
  }

  return (
    <Navigate
      to={user ? "/dashboard" : "/login"}
      replace
    />
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />

      {/* Public Routes */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route
        path="/forgot-password"
        element={<ForgotPassword />}
      />

      <Route
        path="/reset-password/:token"
        element={<ResetPassword />}
      />

      {/* Protected Routes */}
      <Route element={<ProtectedRoute />}>
        <Route element={<DashboardLayout />}>

          <Route
            path="/dashboard"
            element={<Dashboard />}
          />

          {/* Admin, Doctor and Patient */}
          <Route
            element={
              <ProtectedRoute
                allowedRoles={[
                  "admin",
                  "doctor",
                  "patient"
                ]}
              />
            }
          >
            <Route
              path="/doctors"
              element={<Doctors />}
            />

            <Route
              path="/appointments"
              element={<Appointments />}
            />

            <Route
              path="/prescriptions"
              element={<Prescriptions />}
            />
          </Route>

          {/* Admin Only */}
          <Route
            element={
              <ProtectedRoute
                allowedRoles={["admin"]}
              />
            }
          >
            <Route
              path="/patients"
              element={<Patients />}
            />

            <Route
              path="/users"
              element={<UsersPage />}
            />

            <Route
              path="/reports"
              element={<Reports />}
            />
          </Route>

          {/* Admin and Patient */}
          <Route
            element={
              <ProtectedRoute
                allowedRoles={["admin", "patient"]}
              />
            }
          >
            <Route
              path="/bills"
              element={<Bills />}
            />

            <Route
              path="/medical-records"
              element={<MedicalRecords />}
            />
          </Route>

        </Route>
      </Route>

      <Route
        path="*"
        element={<HomeRedirect />}
      />
    </Routes>
  );
}
