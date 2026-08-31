import { createContext, useContext, useState, useCallback, ReactNode } from 'react'
import { authApi } from '../api'
import type { UserInfo } from '../types'

interface AuthContextType {
  user:   UserInfo | null
  login:  (username: string, password: string) => Promise<void>
  logout: () => void
  isAuth: boolean
}

const AuthContext = createContext<AuthContextType | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserInfo | null>(() => {
    const token = localStorage.getItem('jwt_token')
    const info  = localStorage.getItem('user_info')
    return token && info ? JSON.parse(info) as UserInfo : null
  })

  const login = useCallback(async (username: string, password: string) => {
    const { data } = await authApi.login({ username, password })
    localStorage.setItem('jwt_token', data.token)
    const info: UserInfo = { username: data.username, role: data.role }
    localStorage.setItem('user_info', JSON.stringify(info))
    setUser(info)
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem('jwt_token')
    localStorage.removeItem('user_info')
    setUser(null)
  }, [])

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
