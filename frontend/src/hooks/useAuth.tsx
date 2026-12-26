import { createContext, useContext, useState, useCallback, useEffect, ReactNode } from 'react'
import { authApi } from '../api'
import type { UserInfo } from '../types'

interface AuthContextType {
  user:   UserInfo | null
  login:  (username: string, password: string) => Promise<void>
  logout: () => void
  /** Rouvre une session démo (utilisé par le bouton « mode démo » de la page de login). */
  enterDemo: () => Promise<void>
  isAuth: boolean
  /** Session démo partagée (compte « demo ») plutôt qu'un vrai compte. */
  isDemo: boolean
  /** Ouverture automatique de la session démo en cours. */
  loading: boolean
}

export const DEMO_USERNAME = 'demo'

const AuthContext = createContext<AuthContextType | null>(null)

/** Date d'expiration (ms epoch) lue dans le claim `exp` du JWT, ou null si illisible. */
function tokenExpiryMs(token: string | null): number | null {
  if (!token) return null
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const { exp } = JSON.parse(atob(payload)) as { exp?: number }
    return typeof exp === 'number' ? exp * 1000 : null
  } catch {
    return null
  }
}

const isExpired = (token: string | null) => {
  const exp = tokenExpiryMs(token)
  return exp !== null && exp <= Date.now()
}

function clearSession() {
  localStorage.removeItem('jwt_token')
  localStorage.removeItem('user_info')
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserInfo | null>(() => {
    const token = localStorage.getItem('jwt_token')
    const info  = localStorage.getItem('user_info')
    if (!token || !info) return null
    // Onglet rouvert après la fin de la session : on repart sur le login
    const parsed = JSON.parse(info) as UserInfo
    if (isExpired(token)) {
      clearSession()
      // Session démo expirée : renouvellement silencieux, pas de message.
      // Le message « session expirée » ne concerne que les vrais comptes.
      if (parsed.username !== DEMO_USERNAME) sessionStorage.setItem('session_expired', '1')
      return null
    }
    return parsed
  })

  // Mode démo : sans session valide, on demande un JWT « demo » au backend.
  // `demoBlocked` empêche de le refaire juste après l'expiration d'une vraie
  // session (la page de login doit alors s'afficher avec son message).
  const [demoBlocked, setDemoBlocked] = useState(
    () => sessionStorage.getItem('session_expired') === '1')
  const [demoFailed, setDemoFailed] = useState(false)

  const startDemo = useCallback(async () => {
    const { data } = await authApi.demo()
    localStorage.setItem('jwt_token', data.token)
    const info: UserInfo = { username: data.username, role: data.role }
    localStorage.setItem('user_info', JSON.stringify(info))
    setUser(info)
  }, [])

  const loading = !user && !demoBlocked && !demoFailed

  useEffect(() => {
    if (!loading) return
    let cancelled = false
    startDemo().catch(() => { if (!cancelled) setDemoFailed(true) })  // démo désactivée → login classique
    return () => { cancelled = true }
  }, [loading, startDemo])

  // Appelé par le bouton de la page de login : l'erreur remonte à l'appelant
  // pour afficher un message (404 = DEMO_MODE absent côté backend).
  const enterDemo = useCallback(async () => {
    await startDemo()
    setDemoFailed(false)
    setDemoBlocked(false)
  }, [startDemo])

  const login = useCallback(async (username: string, password: string) => {
    const { data } = await authApi.login({ username, password })
    localStorage.setItem('jwt_token', data.token)
    const info: UserInfo = { username: data.username, role: data.role }
    localStorage.setItem('user_info', JSON.stringify(info))
    setUser(info)
  }, [])

  const logout = useCallback(() => {
    clearSession()
    setUser(null)
  }, [])

  // Déconnexion automatique à la fin de la session (2 h après la connexion).
  // <ProtectedRoute> redirige vers /login dès que `user` repasse à null.
  useEffect(() => {
    if (!user) return

    const expireSession = () => {
      if (user.username === DEMO_USERNAME) {
        // Session démo : renouvellement silencieux, sans passer par le login
        startDemo().catch(() => { clearSession(); setUser(null); setDemoFailed(true) })
        return
      }
      sessionStorage.setItem('session_expired', '1')
      setDemoBlocked(true)
      logout()
    }

    const exp = tokenExpiryMs(localStorage.getItem('jwt_token'))
    if (exp === null) return
    if (exp <= Date.now()) { expireSession(); return }

    // setTimeout plafonne à ~24,8 jours ; Math.min évite un déclenchement immédiat
    // si la durée de session était un jour configurée beaucoup plus longue.
    const timer = window.setTimeout(expireSession, Math.min(exp - Date.now(), 2 ** 31 - 1))

    // Les timers sont gelés quand l'ordinateur est en veille ou l'onglet en arrière-plan :
    // on revérifie dès que l'onglet redevient visible.
    const recheck = () => {
      if (document.visibilityState === 'visible' && isExpired(localStorage.getItem('jwt_token'))) {
        expireSession()
      }
    }
    document.addEventListener('visibilitychange', recheck)
    window.addEventListener('focus', recheck)

    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', recheck)
      window.removeEventListener('focus', recheck)
    }
  }, [user, logout, startDemo])

  return (
    <AuthContext.Provider value={{
      user, login, logout, enterDemo, loading,
      isAuth: !!user,
      isDemo: user?.username === DEMO_USERNAME,
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
