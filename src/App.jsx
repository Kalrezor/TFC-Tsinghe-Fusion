import React, { Suspense, lazy, useEffect, useState } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router-dom";

import useAuth from "./hooks/useAuth";
import NavigationBar from "./components/NavigationBar";
import CookieBanner from "./components/CookieBanner";
import LegalFooter from "./components/LegalFooter";
import chatbotSettingsService, {
  DEFAULT_CHATBOT_SETTINGS,
} from "./services/ChatbotSettingsService";

// Vistas públicas
import Home from "./pages/public/Home/Home";
import Menu from "./pages/public/Menu";
import Login from "./pages/public/Login";
import Register from "./pages/public/Register";
import ForgotPassword from "./pages/public/ForgotPassword/ForgotPassword";
import ConfirmReservation from "./pages/public/ConfirmReservation";
import AvisoLegal from "./pages/legal/AvisoLegal/AvisoLegal";
import PoliticaPrivacidad from "./pages/legal/PoliticaPrivacidad/PoliticaPrivacidad";
import PoliticaCookies from "./pages/legal/PoliticaCookies/PoliticaCookies";

import { Toaster } from "react-hot-toast";
import "./styles/index.css";

// Vistas de usuario autenticado y de administración: se cargan bajo demanda
// para que la web pública no descargue su código
const Reservations = lazy(() => import("./pages/comensal/Reservations"));
const RestaurantChatbot = lazy(() => import("./components/RestaurantChatbot"));
const Dashboard = lazy(() => import("./pages/dashboard/Dashboard"));
const MyReservationsView = lazy(
  () => import("./pages/comensal/MyReservationsView"),
);
const AdminReservationsView = lazy(
  () => import("./pages/admin/reservations/AdminReservationsView"),
);
const AdminMenu = lazy(() => import("./pages/admin/AdminMenu/AdminMenu"));
const AdminTables = lazy(() => import("./pages/admin/AdminTables/AdminTables"));
const AdminOffers = lazy(() => import("./pages/admin/AdminOffers/AdminOffers"));

const normalizeChatbotRole = (role) =>
  role === "admin" ? "admin" : "comensal";

// ── Pantalla de Carga ────────────────────────────────────────────────────────
const LoadingScreen = () => (
  <div className="app-loading-screen">
    <div className="app-loading-content">
      <div className="app-loading-text">Cargando autenticación...</div>
    </div>
  </div>
);

const PageLoading = () => (
  <div className="app-loading-screen">
    <div className="app-loading-content">
      <div className="app-loading-text">Cargando...</div>
    </div>
  </div>
);

const ScrollToTop = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [pathname]);

  return null;
};

const LoginRoute = ({ isAuthenticated, loading, needsGooglePasswordSetup }) => {
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const nextPath = searchParams.get("next");
  const email = searchParams.get("email") || "";

  if (loading) return <LoadingScreen />;
  if (isAuthenticated) {
    if (needsGooglePasswordSetup) {
      return (
        <Navigate
          to={`/forgot-password?email=${encodeURIComponent(email)}&setup=google`}
          replace
        />
      );
    }
    return <Navigate to={nextPath || "/"} replace />;
  }

  return <Login />;
};

const ProtectedRoute = ({ children, isAuthenticated, loading }) => {
  if (loading) return <LoadingScreen />;
  return isAuthenticated ? children : <Navigate to="/login" replace />;
};

const AdminRoute = ({ children, isAuthenticated, loading, role }) => {
  if (loading) return <LoadingScreen />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return role === "admin" ? children : <Navigate to="/dashboard" replace />;
};

// ── App Principal ───────────────────────────────────────────────────────────
function App() {
  const { user, userName, userEmail, role, loading, logout } = useAuth();
  const [chatbotSettings, setChatbotSettings] = useState(
    DEFAULT_CHATBOT_SETTINGS,
  );

  const isAuthenticated = !!user;
  const needsGooglePasswordSetup =
    sessionStorage.getItem("googlePasswordSetupPending") === "true";
  const chatbotRole = normalizeChatbotRole(role);
  const isChatbotEnabled = chatbotSettings[chatbotRole] !== false;

  useEffect(() => {
    if (!user) {
      setChatbotSettings(DEFAULT_CHATBOT_SETTINGS);
      return undefined;
    }

    return chatbotSettingsService.subscribe(setChatbotSettings, () => {
      setChatbotSettings(DEFAULT_CHATBOT_SETTINGS);
    });
  }, [user]);

  const toggleChatbot = (targetRole) => {
    setChatbotSettings((currentSettings) => {
      const baseSettings = {
        ...DEFAULT_CHATBOT_SETTINGS,
        ...currentSettings,
      };
      const nextValue =
        targetRole === "all"
          ? !(baseSettings.comensal !== false || baseSettings.admin !== false)
          : baseSettings[targetRole] === false;
      const nextSettings =
        targetRole === "all"
          ? { ...baseSettings, comensal: nextValue, admin: nextValue }
          : { ...baseSettings, [targetRole]: nextValue };

      chatbotSettingsService.saveSettings(nextSettings).catch((error) => {
        console.error("Error guardando configuracion del chatbot:", error);
      });
      return nextSettings;
    });
  };

  // IMPORTANTE: El chequeo de loading debe ir AQUÍ dentro
  if (loading) {
    return <LoadingScreen />;
  }

  return (
    <Router>
      <ScrollToTop />
      <div className="app-shell">
        <NavigationBar
          isAuthenticated={isAuthenticated}
          user={user}
          userName={userName}
          role={role}
          logout={logout}
        />

        <main className="app-content">
          <Suspense fallback={<PageLoading />}>
            <Routes>
              {/* Rutas públicas */}
              <Route path="/" element={<Home />} />
              <Route path="/menu" element={<Menu />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route
                path="/confirm-reservation"
                element={<ConfirmReservation />}
              />
              <Route path="/aviso-legal" element={<AvisoLegal />} />
              <Route
                path="/politica-privacidad"
                element={<PoliticaPrivacidad />}
              />
              <Route path="/politica-cookies" element={<PoliticaCookies />} />

              {/* Lógica de Login mejorada */}
              <Route
                path="/login"
                element={
                  <LoginRoute
                    isAuthenticated={isAuthenticated}
                    loading={loading}
                    needsGooglePasswordSetup={needsGooglePasswordSetup}
                  />
                }
              />

              <Route
                path="/register"
                element={
                  isAuthenticated ? (
                    <Navigate to="/dashboard" replace />
                  ) : (
                    <Register />
                  )
                }
              />

              {/* Rutas protegidas (Usuario) */}
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute
                    isAuthenticated={isAuthenticated}
                    loading={loading}
                  >
                    <Dashboard
                      role={role}
                      userId={user?.uid}
                      userName={userName}
                      userEmail={userEmail}
                      logout={logout}
                      chatbotSettings={chatbotSettings}
                      onToggleChatbot={toggleChatbot}
                    />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/reservations"
                element={
                  <ProtectedRoute
                    isAuthenticated={isAuthenticated}
                    loading={loading}
                  >
                    <Reservations userId={user?.uid} />
                  </ProtectedRoute>
                }
              />

              {/* Rutas protegidas (Admin) */}
              <Route
                path="/admin/menu"
                element={
                  <AdminRoute
                    isAuthenticated={isAuthenticated}
                    loading={loading}
                    role={role}
                  >
                    <AdminMenu />
                  </AdminRoute>
                }
              />

              <Route
                path="/admin/tables"
                element={
                  <AdminRoute
                    isAuthenticated={isAuthenticated}
                    loading={loading}
                    role={role}
                  >
                    <AdminTables userId={user?.uid} userRole={role} />
                  </AdminRoute>
                }
              />

              <Route
                path="/admin/offers"
                element={
                  <AdminRoute
                    isAuthenticated={isAuthenticated}
                    loading={loading}
                    role={role}
                  >
                    <AdminOffers />
                  </AdminRoute>
                }
              />

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </main>

        <LegalFooter />
      </div>

      {isAuthenticated && (
        <Suspense fallback={null}>
          <RestaurantChatbot
            user={user}
            role={role}
            userName={userName}
            enabled={isChatbotEnabled}
          />
        </Suspense>
      )}
      <Toaster
        toastOptions={{
          duration: 4500,
          style: {
            fontFamily: "Inter, Arial, sans-serif",
          },
        }}
      />
      <CookieBanner />
    </Router>
  );
}

export default App;
