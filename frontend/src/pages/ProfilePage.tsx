import { useState, FormEvent } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { Lock, Loader2, CheckCircle2, Shield } from 'lucide-react'
import { usersApi } from '../api'
import { Spinner } from '../components/ui'
import type { ManagedUser, UserRole } from '../types'

const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  SUPER_ADMIN: "Gère tous les comptes de la plateforme (activation, rôles).",
  ADMIN:       "Analyse des transactions, résout les alertes, accès complet aux données.",
  ANALYST:     "Analyse des transactions et résout les alertes.",
  VIEWER:      "Consultation seule — Dashboard, Transactions, Alertes et Explicabilité en lecture.",
}

export default function ProfilePage() {
  const { data: profile, isLoading } = useQuery<ManagedUser>({
    queryKey: ['my-profile'],
    queryFn:  () => usersApi.me().then(r => r.data),
  })

  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [error, setError]     = useState('')
  const [success, setSuccess] = useState(false)

  const mutation = useMutation({
    mutationFn: () => usersApi.changePassword({
      currentPassword: form.currentPassword,
      newPassword:     form.newPassword,
    }),
    onSuccess: () => {
      setSuccess(true)
      setForm({ currentPassword: '', newPassword: '', confirmPassword: '' })
      setTimeout(() => setSuccess(false), 4000)
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      setError(msg ?? "Échec du changement de mot de passe.")
    },
  })

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (form.newPassword !== form.confirmPassword) {
      setError('Les mots de passe ne correspondent pas.')
      return
    }
    if (form.newPassword.length < 6) {
      setError('Le nouveau mot de passe doit contenir au moins 6 caractères.')
      return
    }
    mutation.mutate()
  }

  if (isLoading) return <div className="flex justify-center py-16"><Spinner size={7} /></div>

  return (
    <div className="space-y-5 max-w-xl">
      <div>
        <h1 className="text-lg font-bold text-fg">Mon profil</h1>
        <p className="text-xs text-fg3 mt-0.5">Informations de compte et sécurité.</p>
      </div>

      {/* Infos compte */}
      <div className="card space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 bg-brand-600 rounded-full flex items-center justify-center
                          text-base font-bold text-white uppercase flex-shrink-0">
            {profile?.username?.[0]}
          </div>
          <div>
            <p className="text-sm font-semibold text-fg">{profile?.username}</p>
            <p className="text-xs text-fg3">
              Compte créé le {profile && new Date(profile.createdAt).toLocaleDateString('fr-FR')}
            </p>
          </div>
        </div>
        <div className="bg-surface2 rounded-lg p-3 flex items-start gap-2.5">
          <Shield size={15} className="text-brand-500 dark:text-brand-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-medium text-fg">
              Rôle : <span className="text-brand-500 dark:text-brand-400">{profile?.role}</span>
            </p>
            <p className="text-[11px] text-fg3 mt-0.5">
              {profile && ROLE_DESCRIPTIONS[profile.role]}
            </p>
          </div>
        </div>
        <p className="text-[10px] text-fg3">
          Pour changer de rôle, contacte un Super Admin — ce n'est pas modifiable depuis ton profil.
        </p>
      </div>

      {/* Changer le mot de passe */}
      <form onSubmit={handleSubmit} className="card space-y-4">
        <div className="flex items-center gap-2">
          <Lock size={15} className="text-fg2" />
          <h2 className="text-sm font-semibold text-fg">Changer le mot de passe</h2>
        </div>

        <div>
          <label className="block text-xs font-medium text-fg2 mb-1.5">Mot de passe actuel</label>
          <input type="password" required value={form.currentPassword}
                 onChange={e => setForm(f => ({ ...f, currentPassword: e.target.value }))}
                 className="input" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-fg2 mb-1.5">Nouveau mot de passe</label>
            <input type="password" required value={form.newPassword}
                   onChange={e => setForm(f => ({ ...f, newPassword: e.target.value }))}
                   className="input" />
          </div>
          <div>
            <label className="block text-xs font-medium text-fg2 mb-1.5">Confirmer</label>
            <input type="password" required value={form.confirmPassword}
                   onChange={e => setForm(f => ({ ...f, confirmPassword: e.target.value }))}
                   className="input" />
          </div>
        </div>

        {error && (
          <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40
                        border border-red-200 dark:border-red-900 rounded-lg px-3 py-2">
            {error}
          </p>
        )}
        {success && (
          <p className="flex items-center gap-1.5 text-xs text-green-600 dark:text-green-400
                        bg-green-50 dark:bg-green-950/40 border border-green-200 dark:border-green-900
                        rounded-lg px-3 py-2">
            <CheckCircle2 size={13} />Mot de passe mis à jour avec succès.
          </p>
        )}

        <button type="submit" disabled={mutation.isPending}
                className="btn-primary flex items-center gap-2">
          {mutation.isPending && <Loader2 size={14} className="animate-spin" />}
          {mutation.isPending ? 'Mise à jour...' : 'Mettre à jour le mot de passe'}
        </button>
      </form>
    </div>
  )
}