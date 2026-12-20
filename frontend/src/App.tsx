import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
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
  const { isAuth, loading } = useAuth()
  if (loading) return <DemoSplash />
  return isAuth ? <>{children}</> : <Navigate to="/login" replace />
}

// Affiché pendant l'ouverture automatique de la session démo. Le backend
// gratuit (Render) peut mettre 2-3 min à se réveiller après une période
// d'inactivité : on le dit pour que le visiteur n'abandonne pas.
function DemoSplash() {
  return (
    <div className="min-h-screen bg-app flex flex-col items-center justify-center gap-3 p-6 text-center">
      <Loader2 size={28} className="animate-spin text-brand-500" />
      <p className="text-sm font-medium text-fg">Ouverture de FraudGuard…</p>
      <p className="text-xs text-fg3 max-w-xs">
        Le serveur gratuit se met en veille quand il n'est pas utilisé : le premier
        chargement peut prendre jusqu'à 2-3 minutes.
      </p>
    </div>
  )
}

// Le backend refuse déjà /api/users/** à quiconque n'est pas SUPER_ADMIN
// (403) — ce garde côté route évite juste d'afficher une page cassée en
// cas d'accès direct à l'URL par un autre rôle.
function SuperAdminRoute({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  return user?.role === 'SUPER_ADMIN' ? <>{children}</> : <Navigate to="/" replace />
}

function StaffRoute({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  return user?.role !== 'VIEWER' ? <>{children}</> : <Navigate to="/" replace />
}

function AppRoutes() {
  const { isAuth, isDemo } = useAuth()
  // La session démo n'empêche pas d'ouvrir /login (connexion admin / superadmin)
  const realSession = isAuth && !isDemo
  return (
    <Routes>
      <Route path="/login"    element={realSession ? <Navigate to="/" /> : <LoginPage />} />
      <Route path="/register" element={realSession ? <Navigate to="/" /> : <RegisterPage />} />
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
