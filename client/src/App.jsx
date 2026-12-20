import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import { SettingsProvider } from "./context/SettingsContext";
import MainLayout from "./components/layout/MainLayout";
import ProtectedRoute from "./components/layout/ProtectedRoute";
import LoginPage from "./pages/auth/LoginPage";
import RegisterPage from "./pages/auth/RegisterPage";
import NotFoundPage from "./pages/auth/NotFoundPage";
import GuestPortal from "./pages/GuestPortal";
import LandlordContacts from "./pages/LandlordContacts";
import ContractsPage from "./pages/landlord/ContractsPage";
import MyRoomPage from "./pages/tenant/MyRoomPage";
import InvoicePage from "./pages/InvoicePage";
import DashboardPage from "./pages/landlord/DashboardPage";
import LandlordMaintenancePage from "./pages/landlord/LandlordMaintenancePage";
import TenantMaintenancePage from "./pages/tenant/TenantMaintenancePage";
import RoomsManagementPage from "./pages/landlord/RoomsManagementPage";
import ProfilePage from "./pages/ProfilePage";

const getCurrentUser = (contextUser) => {
  if (contextUser?.user || contextUser?.role) {
    return contextUser?.user || contextUser;
  }
  try {
    const raw = JSON.parse(
      localStorage.getItem("userInfo") || localStorage.getItem("user") || "null"
    );
    return raw?.user || raw || null;
  } catch {
    return null;
  }
};

const HomeEntry = () => {
  const { user } = useAuth();
  const currentUser = getCurrentUser(user);
  if (currentUser?.role === "landlord") {
    return <Navigate to="/landlord/dashboard" replace />;
  }
  if (currentUser?.role === "tenant") {
    return <Navigate to="/tenant/my-room" replace />;
  }
  return <GuestPortal />;
};

const MaintenanceEntry = () => {
  const { user } = useAuth();
  const currentUser = getCurrentUser(user) || {};
  return currentUser.role === "landlord" ? (
    <LandlordMaintenancePage />
  ) : (
    <TenantMaintenancePage />
  );
};

const App = () => {
  return (
    <ThemeProvider>
      <SettingsProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<MainLayout />}>
                <Route path="/" element={<HomeEntry />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />

                {/* Khu vực Chủ trọ */}
                <Route element={<ProtectedRoute allowedRoles={["landlord"]} />}>
                  <Route path="/landlord/dashboard" element={<DashboardPage />} />
                  <Route path="/landlord/rooms" element={<RoomsManagementPage />} />
                  <Route path="/landlord/contracts" element={<ContractsPage />} />
                  <Route path="/landlord/contracts/:id" element={<ContractsPage />} />
                  <Route path="/landlord/invoices" element={<InvoicePage />} />
                  <Route path="/landlord/contacts" element={<LandlordContacts />} />
                </Route>

                {/* Khu vực Người thuê */}
                <Route element={<ProtectedRoute allowedRoles={["tenant"]} />}>
                  <Route path="/tenant/my-room" element={<MyRoomPage />} />
                  <Route path="/tenant/rooms" element={<GuestPortal />} />
                  <Route path="/tenant/invoices" element={<InvoicePage />} />
                </Route>

                {/* Khu vực chung Chủ trọ & Người thuê */}
                <Route element={<ProtectedRoute allowedRoles={["landlord", "tenant"]} />}>
                  <Route path="/maintenances" element={<MaintenanceEntry />} />
                  <Route path="/profile" element={<ProfilePage />} />
                </Route>

                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </SettingsProvider>
    </ThemeProvider>
  );
};

export default App;