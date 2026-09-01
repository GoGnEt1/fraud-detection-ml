import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider, useAuth } from './hooks/useAuth'
import { ThemeProvider } from './hooks/useTheme'
import Layout           from './components/layout/Layout'
import LoginPage        from './pages/LoginPage'
import RegisterPage     from './pages/RegisterPage'
import DashboardPage    from './pages/DashboardPage'
import PredictionPage   from './pages/PredictionPage'
import TransactionsPage from './pages/TransactionsPage'
import AlertsPage       from './pages/AlertsPage'
import ExplicabilityPage from './pages/ExplicabilityPage'
import AdminUsersPage   from './pages/AdminUsersPage'
import ProfilePage      from './pages/ProfilePage'

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 10_000 } },
})

function PrivateRoute({ children }: { children: React.ReactNode }) {
  const { isAuth } = useAuth()
  return isAuth ? <>{children}</> : <Navigate to="/login" replace />
}

// Le backend refuse déjà /api/users/** à quiconque n'est pas SUPER_ADMIN
// (403) — ce garde côté route évite juste d'afficher une page cassée en
// cas d'accès direct à l'URL par un autre rôle.
function SuperAdminRoute({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  return user?.role === 'SUPER_ADMIN' ? <>{children}</> : <Navigate to="/" replace />
}

// Bloque l'accès direct par URL pour un VIEWER (défense en profondeur — le lien
// est déjà caché dans la sidebar, mais taper /prediction dans la barre d'adresse
// ne doit pas non plus fonctionner).
function StaffRoute({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  return user?.role !== 'VIEWER' ? <>{children}</> : <Navigate to="/" replace />
}

function AppRoutes() {
  const { isAuth } = useAuth()
  return (
    <Routes>
      <Route path="/login"    element={isAuth ? <Navigate to="/" /> : <LoginPage />} />
      <Route path="/register" element={isAuth ? <Navigate to="/" /> : <RegisterPage />} />
      <Route path="/*" element={
        <PrivateRoute>
          <Layout>
            <Routes>
              <Route path="/"             element={<DashboardPage />} />
              <Route path="/prediction"   element={<StaffRoute><PredictionPage /></StaffRoute>} />
              <Route path="/transactions" element={<TransactionsPage />} />
              <Route path="/alerts"       element={<AlertsPage />} />
              <Route path="/explicabilite" element={<ExplicabilityPage />} />
              <Route path="/profil"       element={<ProfilePage />} />
              <Route path="/admin/utilisateurs" element={
                <SuperAdminRoute><AdminUsersPage /></SuperAdminRoute>
              } />
              <Route path="*"             element={<Navigate to="/" />} />
            </Routes>
          </Layout>
        </PrivateRoute>
      } />
    </Routes>
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  )
}
