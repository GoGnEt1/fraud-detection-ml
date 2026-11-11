import { createContext, useContext, useState, useCallback, useEffect, ReactNode } from 'react'
import { authApi } from '../api'
import type { UserInfo } from '../types'

interface AuthContextType {
  user:   UserInfo | null
  login:  (username: string, password: string) => Promise<void>
  logout: () => void
  isAuth: boolean
}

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
    if (isExpired(token)) {
      clearSession()
      sessionStorage.setItem('session_expired', '1')
      return null
    }
    return JSON.parse(info) as UserInfo
  })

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
      sessionStorage.setItem('session_expired', '1')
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
  }, [user, logout])

  return (
    <AuthContext.Provider value={{ user, login, logout, isAuth: !!user }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
