import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import GuestDashboard from './components/GuestDashboard'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ChatProvider } from './context/ChatContext'
import { ToastProvider } from './context/ToastContext'
import MainLayout from './layouts/MainLayout'
import ContractsPage from './pages/ContractsPage'
import DashboardPage from './pages/DashboardPage'
import HomePage from './pages/HomePage'
import LoginPage from './pages/LoginPage'
import MoMoPaymentPage from './pages/MoMoPaymentPage'
import ProfilePage from './pages/ProfilePage'
import ProjectDetailPage from './pages/ProjectDetailPage'
import ProjectsPage from './pages/ProjectsPage'
import RegisterPage from './pages/RegisterPage'

function AppRoutes() {
  const { user } = useAuth()

  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/dashboard" element={<DashboardPage />} />
      <Route
        path="/dashboardguest"
        element={
          user ? (
            <Navigate to="/dashboard" replace />
          ) : (
            <MainLayout>
              <GuestDashboard />
            </MainLayout>
          )
        }
      />
      <Route path="/projects" element={<ProjectsPage />} />
      <Route path="/projects/:id" element={<ProjectDetailPage />} />
      <Route path="/contracts" element={<ContractsPage />} />
      <Route
        path="/contracts/:contractId/milestones/:milestoneId/pay"
        element={<MoMoPaymentPage />}
      />
      <Route path="/profile" element={<ProfilePage />} />
      <Route path="/profile/:id" element={<ProfilePage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <ChatProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </ChatProvider>
      </ToastProvider>
    </AuthProvider>
  )
}