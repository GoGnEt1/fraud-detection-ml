import { ReactNode, useState, useEffect } from 'react'
import { NavLink, Link, useLocation } from 'react-router-dom'
import {
  LayoutDashboard, List, Bell, LogOut, LogIn,
  ShieldAlert, ChevronRight, Activity, ScanSearch, Brain, Users, Menu, X
} from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { useQuery } from '@tanstack/react-query'
import { dashboardApi } from '../../api'
import type { DashboardStats } from '../../types'
import ThemeToggle from '../ui/ThemeToggle'

interface NavItem {
  to: string
  icon: typeof LayoutDashboard
  label: string
  badge?: number
}

export default function Layout({ children }: { children: ReactNode }) {
  const { user, logout, isDemo } = useAuth()
  const location = useLocation()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  // Ferme le tiroir mobile à chaque changement de page — sinon il reste
  // ouvert par-dessus la page suivante après un clic sur un lien.
  useEffect(() => { setSidebarOpen(false) }, [location.pathname])

  const { data: stats } = useQuery<DashboardStats>({
    queryKey: ['dashboard-stats'],
    queryFn:  () => dashboardApi.getStats().then(r => r.data),
    refetchInterval: 30_000,
  })

  const isViewer = user?.role === 'VIEWER'

  const NAV: NavItem[] = [
    { to: '/',             icon: LayoutDashboard, label: 'Dashboard'    },
    ...(!isViewer
      ? [{ to: '/prediction', icon: ScanSearch, label: 'Prédiction' } as NavItem]
      : []),
    { to: '/transactions', icon: List,            label: 'Transactions',
      badge: stats?.highRiskTransactions ? Number(stats.highRiskTransactions) : undefined },
    { to: '/alerts',       icon: Bell,            label: 'Alertes',
      badge: stats?.unresolvedAlerts ? Number(stats.unresolvedAlerts) : undefined },
    { to: '/explicabilite',icon: Brain,           label: 'Explicabilité'},
    ...(user?.role === 'SUPER_ADMIN'
      ? [{ to: '/admin/utilisateurs', icon: Users, label: 'Utilisateurs' } as NavItem]
      : []),
  ]

  // Titre de la page courante (NAV + pages hors sidebar)
  const pageTitle = NAV.find(n => n.to === location.pathname)?.label
    ?? (location.pathname === '/profil' ? 'Mon profil' : 'FraudGuard')

  return (
    <div className="flex h-screen overflow-hidden bg-app">

      {/* Fond assombri derrière le tiroir mobile — cliquer dessus le referme */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 md:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* ── Sidebar ────────────────────────────────────────── */}
      <aside className={`fixed md:static inset-y-0 left-0 z-50 w-64 md:w-56 flex-shrink-0
                         flex flex-col bg-surface border-r border-line
                         transform transition-transform duration-200 ease-out
                         ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0`}>

        {/* Logo */}
        <div className="flex items-center gap-3 px-5 py-5 border-b border-line">
          <div className="p-1.5 bg-brand-500 rounded-lg shadow-lg shadow-brand-900/20">
            <ShieldAlert size={18} className="text-white" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-fg leading-none">FraudGuard</p>
            <p className="text-[10px] text-fg3 mt-0.5">ML Detection System</p>
          </div>
          {/* Fermer le tiroir — visible seulement en mobile */}
          <button onClick={() => setSidebarOpen(false)}
                  className="md:hidden text-fg3 hover:text-fg p-1 -mr-1">
            <X size={18} />
          </button>
        </div>

        {/* Modèle actif */}
        <div className="mx-3 mt-3 px-3 py-2.5 bg-brand-50 dark:bg-brand-900/30
                        border border-brand-100 dark:border-brand-700/40 rounded-lg">
          <div className="flex items-center gap-1.5 mb-1">
            <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
            <span className="text-[10px] text-fg2 uppercase tracking-wider">
              Modèle actif
            </span>
          </div>
          <p className="text-xs font-semibold text-brand-500 dark:text-brand-400">XGBoost Optuna</p>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-[10px] text-fg3">AUPRC</span>
            <span className="text-[10px] text-emerald-500 dark:text-emerald-400 font-medium">0.815</span>
            <span className="text-[10px] text-fg3">|</span>
            <span className="text-[10px] text-fg3">AUC</span>
            <span className="text-[10px] text-brand-500 dark:text-brand-400 font-medium">0.981</span>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-0.5">
          {NAV.map(({ to, icon: Icon, label, badge }) => (
            <NavLink
              key={to} to={to} end={to === '/'}
              className={({ isActive }) =>
                `group flex items-center justify-between px-3 py-2.5 rounded-lg
                 text-sm font-medium transition-all ${
                   isActive
                     ? 'bg-brand-50 dark:bg-brand-900/30 text-brand-500 dark:text-brand-400 border border-brand-100 dark:border-brand-700/50'
                     : 'text-fg2 hover:text-fg hover:bg-surface2 border border-transparent'
                 }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className="flex items-center gap-3">
                    <Icon size={16} className={isActive ? 'text-brand-500 dark:text-brand-400' : 'text-fg3 group-hover:text-fg2'} />
                    {label}
                  </span>
                  {badge !== undefined && badge > 0 ? (
                    <span className="text-[10px] font-bold bg-red-600 text-white
                                     rounded-full px-1.5 py-0.5 min-w-[18px] text-center">
                      {badge > 99 ? '99+' : badge}
                    </span>
                  ) : isActive ? (
                    <ChevronRight size={12} className="text-brand-500 dark:text-brand-400" />
                  ) : null}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Stats rapides */}
        {stats && (
          <div className="mx-3 mb-3 px-3 py-3 bg-surface2 rounded-lg space-y-2">
            <p className="text-[10px] text-fg3 uppercase tracking-wider flex items-center gap-1.5">
              <Activity size={10} />Temps réel
            </p>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <p className="text-sm font-bold text-fg">
                  {stats.totalTransactions?.toLocaleString()}
                </p>
                <p className="text-[10px] text-fg3">transactions</p>
              </div>
              <div>
                <p className="text-sm font-bold text-red-500 dark:text-red-400">
                  {stats.fraudulentTransactions}
                </p>
                <p className="text-[10px] text-fg3">fraudes</p>
              </div>
            </div>
          </div>
        )}

        {/* User + logout */}
        <div className="px-3 py-4 border-t border-line">
          <Link
            to="/profil"
            className="flex items-center gap-2.5 px-3 py-2 mb-1 rounded-lg
                       hover:bg-surface2 transition-colors"
          >
            <div className="w-7 h-7 bg-brand-600 rounded-full flex items-center justify-center
                            text-xs font-bold text-white uppercase flex-shrink-0">
              {user?.username?.[0] ?? 'U'}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-fg truncate">{user?.username}</p>
              <p className="text-[10px] text-fg3">{isDemo ? 'Mode démo' : user?.role}</p>
            </div>
          </Link>
          {isDemo ? (
            <Link
              to="/login"
              className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs
                         text-fg2 hover:text-brand-500 hover:bg-surface2
                         border border-transparent transition-all"
            >
              <LogIn size={14} />Se connecter (admin)
            </Link>
          ) : (
          <button
              onClick={logout}
              className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs
                         text-fg2 hover:text-red-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/20
                         border border-transparent hover:border-red-200 dark:hover:border-red-900/30 transition-all"
            >
              <LogOut size={14} />Déconnexion
            </button>
          )}
        </div>
      </aside>

      {/* ── Contenu principal ──────────────────────────────── */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        {/* Top bar */}
        <header className="flex-shrink-0 h-12 bg-surface/60 border-b border-line
                           flex items-center px-3 md:px-6 gap-2 backdrop-blur-sm">
          <button onClick={() => setSidebarOpen(true)}
                  className="md:hidden text-fg2 hover:text-fg p-1.5 -ml-1 flex-shrink-0">
            <Menu size={18} />
          </button>
          <span className="text-xs text-fg3 hidden sm:inline">FraudGuard</span>
          <ChevronRight size={12} className="text-fg3 hidden sm:inline" />
          <span className="text-xs text-fg2 font-medium truncate">{pageTitle}</span>
          <div className="flex-1" />
          <span className="text-[10px] text-fg3 hidden lg:inline">
            {new Date().toLocaleDateString('fr-FR', {
              weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
            })}
          </span>
          <ThemeToggle />
        </header>
        <main className="flex-1 overflow-y-auto p-3 sm:p-4 md:p-6 min-w-0">
          {children}
        </main>
      </div>
    </div>
  )
}
