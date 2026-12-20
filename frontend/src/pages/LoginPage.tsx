import { useState, useEffect, FormEvent } from 'react'
import { useNavigate, Link, useLocation } from 'react-router-dom'
import { ShieldAlert, Loader2, CheckCircle, Clock } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'

export default function LoginPage() {
  const { login, enterDemo } = useAuth()
  const navigate    = useNavigate()
  const location    = useLocation()

  // Message de succès après inscription
  const registered  = location.state?.registered as boolean | undefined
  const regUsername = location.state?.username  as string  | undefined

  // Posé par useAuth / l'intercepteur axios quand la session de 2 h est terminée.
  // Lu ici dans l'initialiseur, supprimé dans l'effet (robuste au double rendu StrictMode).
  const [sessionExpired] = useState(() => sessionStorage.getItem('session_expired') === '1')
  useEffect(() => { sessionStorage.removeItem('session_expired') }, [])

  const [form, setForm]       = useState({ username: regUsername ?? '', password: '' })
  const [error, setError]     = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await login(form.username, form.password)
      navigate('/')
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })
        ?.response?.data?.message
      setError(msg ?? "Identifiants incorrects. Vérifie ton nom d'utilisateur et mot de passe.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-app flex items-center justify-center p-4">
      <div className="w-full max-w-sm">

        {/* Logo */}
        <div className="flex flex-col items-center mb-8">
          <div className="p-3 bg-brand-500 rounded-2xl mb-4">
            <ShieldAlert size={28} className="text-white" />
          </div>
          <h1 className="text-xl font-bold text-fg">FraudGuard</h1>
          <p className="text-sm text-fg3 mt-1">Système de détection de fraude bancaire</p>
        </div>

        {/* Session expirée (déconnexion automatique après 2 h) */}
        {sessionExpired && !registered && (
          <div className="flex items-center gap-2 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50
                          rounded-lg px-3 py-2.5 mb-4">
            <Clock size={15} className="text-amber-600 dark:text-amber-400 flex-shrink-0" />
            <p className="text-xs text-amber-700 dark:text-amber-400">
              Ta session a expiré (durée maximale : 2 h). Reconnecte-toi pour continuer.
            </p>
          </div>
        )}

        {/* Succès inscription */}
        {registered && (
          <div className="flex items-center gap-2 bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-900/50
                          rounded-lg px-3 py-2.5 mb-4">
            <CheckCircle size={15} className="text-orange-600 dark:text-orange-400 flex-shrink-0" />
            <p className="text-xs text-orange-700 dark:text-orange-400">
              Compte <span className="font-semibold">{regUsername}</span> créé !
              Un administrateur doit valider ton accès avant que tu puisses te connecter.
            </p>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="card space-y-4">
          <div>
            <label className="block text-xs font-medium text-fg2 mb-1.5">
              Nom d'utilisateur
            </label>
            <input
              type="text" value={form.username} placeholder="admin" required
              onChange={e => setForm(f => ({ ...f, username: e.target.value }))}
              className="input"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-fg2 mb-1.5">
              Mot de passe
            </label>
            <input
              type="password" value={form.password} placeholder="••••••••" required
              onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
              className="input"
            />
          </div>

          {error && (
            <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900
                          rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit" disabled={loading}
            className="btn-primary w-full flex items-center justify-center gap-2 py-2.5"
          >
            {loading && <Loader2 size={16} className="animate-spin" />}
            {loading ? 'Connexion...' : 'Se connecter'}
          </button>

          <button
            type="button"
            onClick={() => { enterDemo(); navigate('/') }}
            className="btn-ghost w-full py-2.5 text-sm border border-line"
          >
            Continuer sans compte (mode démo)
          </button>

          <div className="space-y-1.5 text-center">
            <p className="text-xs text-fg3">
              Comptes démo : superadmin / superadmin123 · admin / admin123 · analyst / analyst123
            </p>
            <p className="text-xs text-fg3">
              Pas de compte ?{' '}
              <Link to="/register" className="text-brand-500 dark:text-brand-400 hover:text-brand-400 dark:hover:text-brand-300 transition-colors">
                Créer un compte
              </Link>
            </p>
          </div>
        </form>
      </div>
    </div>
  )
}
