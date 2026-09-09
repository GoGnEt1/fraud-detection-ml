import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { UserCheck, UserX, ShieldAlert, Users, Clock, AlertTriangle } from 'lucide-react'
import { usersApi } from '../api'
import { Spinner, EmptyState } from '../components/ui'
import { Modal } from '../components/AnalyzeModal'
import { useAuth } from '../hooks/useAuth'
import type { ManagedUser, UserRole, Page } from '../types'

const ROLE_STYLES: Record<UserRole, string> = {
  SUPER_ADMIN: 'text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/40 border-purple-200 dark:border-purple-800/60',
  ADMIN:       'text-brand-500  dark:text-blue-400   bg-brand-50  dark:bg-blue-950/40   border-brand-200  dark:border-blue-800/60',
  ANALYST:     'text-green-600  dark:text-green-400  bg-green-50  dark:bg-green-950/40  border-green-200  dark:border-green-800/60',
  VIEWER:      'text-fg2 bg-surface2 border-line',
}

const ROLE_LABELS: Record<UserRole, string> = {
  SUPER_ADMIN: 'Super Admin', ADMIN: 'Admin', ANALYST: 'Analyst', VIEWER: 'Viewer',
}

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth()
  const queryClient = useQueryClient()
  const [pendingOnly, setPendingOnly] = useState(true)
  const [confirmDeactivate, setConfirmDeactivate] = useState<ManagedUser | null>(null)

  const { data, isLoading } = useQuery<Page<ManagedUser>>({
    queryKey: ['admin-users'],
    queryFn:  () => usersApi.getAll({ size: 200 }).then(r => r.data),
  })

  const activeMutation = useMutation({
    mutationFn: ({ id, active }: { id: number; active: boolean }) => usersApi.setActive(id, active),
    onSuccess:  () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] })
      setConfirmDeactivate(null)
    },
  })

  const roleMutation = useMutation({
    mutationFn: ({ id, role }: { id: number; role: string }) => usersApi.setRole(id, role),
    onSuccess:  () => queryClient.invalidateQueries({ queryKey: ['admin-users'] }),
  })

  const users   = data?.content ?? []
  const pending = users.filter(u => !u.active)
  const shown   = pendingOnly ? pending : users

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-bold text-fg">Gestion des comptes</h1>
        <p className="text-xs text-fg3 mt-0.5">
          Réservé aux Super Admins — active les nouveaux comptes et gère les rôles.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="card flex items-center gap-3">
          <div className="p-2 rounded-lg bg-surface2"><Users size={16} className="text-fg2" /></div>
          <div><p className="text-lg font-bold text-fg leading-none">{users.length}</p>
               <p className="text-[10px] text-fg3 mt-1">comptes au total</p></div>
        </div>
        <div className="card flex items-center gap-3">
          <div className="p-2 rounded-lg bg-orange-50 dark:bg-orange-950/40">
            <Clock size={16} className="text-orange-600 dark:text-orange-400" />
          </div>
          <div><p className="text-lg font-bold text-orange-600 dark:text-orange-400 leading-none">{pending.length}</p>
               <p className="text-[10px] text-fg3 mt-1">en attente de validation</p></div>
        </div>
        <div className="card flex items-center gap-3">
          <div className="p-2 rounded-lg bg-green-50 dark:bg-green-950/40">
            <UserCheck size={16} className="text-green-600 dark:text-green-400" />
          </div>
          <div><p className="text-lg font-bold text-green-600 dark:text-green-400 leading-none">{users.length - pending.length}</p>
               <p className="text-[10px] text-fg3 mt-1">actifs</p></div>
        </div>
      </div>

      <div className="inline-flex items-center gap-1 bg-surface2 rounded-lg p-1">
        {([
          { id: true,  label: `En attente (${pending.length})` },
          { id: false, label: `Tous les comptes (${users.length})` },
        ] as const).map(({ id, label }) => (
          <button key={String(id)} onClick={() => setPendingOnly(id)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors
                       ${pendingOnly === id ? 'bg-surface text-fg shadow-sm' : 'text-fg2 hover:text-fg'}`}>
            {label}
          </button>
        ))}
      </div>

      <div className="card !p-0 overflow-hidden">
        {isLoading ? (
          <div className="flex justify-center py-16"><Spinner size={7} /></div>
        ) : shown.length === 0 ? (
          <EmptyState message={pendingOnly ? 'Aucun compte en attente 🎉' : 'Aucun utilisateur'} />
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-surface2 text-fg3 text-xs">
              <tr>
                <th className="text-left px-4 py-2.5 font-medium">Utilisateur</th>
                <th className="text-left px-4 py-2.5 font-medium">Rôle</th>
                <th className="text-left px-4 py-2.5 font-medium">Statut</th>
                <th className="text-left px-4 py-2.5 font-medium">Créé le</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line/50">
              {shown.map(u => {
                const isSelf = u.username === currentUser?.username
                return (
                  <tr key={u.id} className={!u.active ? 'bg-orange-50/50 dark:bg-orange-950/10' : ''}>
                    <td className="px-4 py-2.5">
                      <span className="text-fg font-medium">{u.username}</span>
                      {isSelf && <span className="text-[10px] text-fg3 ml-1.5">(toi)</span>}
                    </td>
                    <td className="px-4 py-2.5">
                      <select
                        value={u.role}
                        disabled={isSelf || roleMutation.isPending}
                        onChange={e => roleMutation.mutate({ id: u.id, role: e.target.value })}
                        className={`text-[11px] font-medium px-2 py-1 rounded-md border
                                   disabled:opacity-60 disabled:cursor-not-allowed ${ROLE_STYLES[u.role]}`}
                      >
                        {(Object.keys(ROLE_LABELS) as UserRole[]).map(r => (
                          <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-2.5">
                      {u.active ? (
                        <span className="flex items-center gap-1 text-xs text-green-600 dark:text-green-400">
                          <UserCheck size={12} />Actif
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-xs text-orange-600 dark:text-orange-400">
                          <Clock size={12} />En attente
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-fg3">
                      {new Date(u.createdAt).toLocaleDateString('fr-FR')}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {isSelf ? (
                        <span className="text-[10px] text-fg3">—</span>
                      ) : u.active ? (
                        <button
                          onClick={() => setConfirmDeactivate(u)}
                          className="flex items-center gap-1 text-xs text-red-600 dark:text-red-400
                                     hover:bg-red-50 dark:hover:bg-red-950/30 px-2.5 py-1 rounded-lg
                                     border border-transparent hover:border-red-200 dark:hover:border-red-900/50 ml-auto"
                        >
                          <UserX size={12} />Désactiver
                        </button>
                      ) : (
                        <button
                          onClick={() => activeMutation.mutate({ id: u.id, active: true })}
                          disabled={activeMutation.isPending}
                          className="flex items-center gap-1 text-xs text-green-600 dark:text-green-400
                                     hover:bg-green-50 dark:hover:bg-green-950/30 px-2.5 py-1 rounded-lg
                                     border border-green-200 dark:border-green-900/50 ml-auto
                                     disabled:opacity-50"
                        >
                          <UserCheck size={12} />Activer
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      <p className="flex items-start gap-2 text-[10px] text-fg3 px-1">
        <ShieldAlert size={11} className="mt-0.5 flex-shrink-0" />
        Un compte fraîchement inscrit est toujours <span className="font-medium">Viewer + en attente</span> —
        c'est toi qui choisis le rôle final au moment de l'activer. Tu ne peux pas modifier ton propre
        statut ni ton propre rôle (protection contre le verrouillage accidentel de ton propre accès).
      </p>

      {confirmDeactivate && (
        <Modal title="Désactiver ce compte ?" onClose={() => setConfirmDeactivate(null)}>
          <div className="space-y-4">
            <div className="flex items-start gap-3 bg-red-50 dark:bg-red-950/30
                            border border-red-200 dark:border-red-900/50 rounded-lg px-3 py-2.5">
              <AlertTriangle size={16} className="text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-fg2">
                <span className="font-semibold">{confirmDeactivate.username}</span> perdra
                immédiatement l'accès à la plateforme — y compris si sa session est déjà ouverte
                (son token en cours est invalidé côté serveur à sa prochaine requête).
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setConfirmDeactivate(null)} className="btn-ghost border border-line">
                Annuler
              </button>
              <button
                onClick={() => activeMutation.mutate({ id: confirmDeactivate.id, active: false })}
                disabled={activeMutation.isPending}
                className="btn-primary !bg-red-600 hover:!bg-red-500 flex items-center gap-2"
              >
                <UserX size={14} />
                {activeMutation.isPending ? 'Désactivation...' : 'Confirmer la désactivation'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}