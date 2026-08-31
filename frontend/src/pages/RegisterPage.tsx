import { useState, FormEvent } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { ShieldAlert, Loader2, Eye, EyeOff } from 'lucide-react'
import { authApi } from '../api'

export default function RegisterPage() {
  const navigate = useNavigate()
  const [form, setForm] = useState({
    username: '',
    password: '',
    confirmPassword: '',
  })
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError]   = useState('')
  const [loading, setLoading] = useState(false)

  const set = (field: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm(f => ({ ...f, [field]: e.target.value }))

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')

    if (form.password !== form.confirmPassword) {
      setError('Les mots de passe ne correspondent pas.')
      return
    }
    if (form.password.length < 6) {
      setError('Le mot de passe doit contenir au moins 6 caractères.')
      return
    }

    setLoading(true)
    try {
      await authApi.register({
        username: form.username,
        password: form.password,
      })
      navigate('/login', { state: { registered: true, username: form.username } })
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })
        ?.response?.data?.message
      setError(msg ?? "Erreur lors de la création du compte.")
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
          <p className="text-sm text-fg3 mt-1">Créer un compte</p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="card space-y-4">

          <p className="text-xs text-fg2 bg-surface2 rounded-lg px-3 py-2.5 leading-relaxed">
            Ton compte sera créé en <span className="font-medium">lecture seule</span>,
            en attente de validation par un administrateur. Il t'attribuera un rôle
            (Analyst ou Admin) une fois ton accès approuvé.
          </p>

          {/* Username */}
          <div>
            <label className="block text-xs font-medium text-fg2 mb-1.5">
              Nom d'utilisateur
            </label>
            <input
              type="text" value={form.username} placeholder="etienne" required
              onChange={set('username')}
              className="input"
            />
          </div>

          {/* Password */}
          <div>
            <label className="block text-xs font-medium text-fg2 mb-1.5">
              Mot de passe
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={form.password} placeholder="••••••••" required
                onChange={set('password')}
                className="input pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword(v => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-fg3
                           hover:text-fg2 transition-colors"
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          {/* Confirm Password */}
          <div>
            <label className="block text-xs font-medium text-fg2 mb-1.5">
              Confirmer le mot de passe
            </label>
            <input
              type={showPassword ? 'text' : 'password'}
              value={form.confirmPassword} placeholder="••••••••" required
              onChange={set('confirmPassword')}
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
            {loading ? 'Création...' : 'Créer le compte'}
          </button>

          <p className="text-xs text-fg3 text-center">
            Déjà un compte ?{' '}
            <Link to="/login" className="text-brand-500 dark:text-brand-400 hover:text-brand-400 dark:hover:text-brand-300 transition-colors">
              Se connecter
            </Link>
          </p>
        </form>
      </div>
    </div>
  )
}
