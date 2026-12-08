import { useCallback, useEffect, useState } from 'react'
import { ShieldAlert, LogIn, Lock, Pencil, Plus, Trash2, Eye, LogOut, KeyRound, History, ChevronDown } from 'lucide-react'
import apiClient from '../../api/client'
import { EmptyState, ListSkeleton, PageHeader, SearchInput, StatTile, Tabs } from '../../components/ui/kit'
import Select from '../../components/ui/Select'
import { formatDateTime, peso } from '../../lib/format'

const ACTIONS = {
  login: { label: 'Logged in', icon: LogIn, tone: 'text-emerald-700 bg-emerald-50' },
  logout: { label: 'Logged out', icon: LogOut, tone: 'text-slate-600 bg-slate-100' },
  login_failed: { label: 'Failed login', icon: KeyRound, tone: 'text-amber-700 bg-amber-50' },
  code_failed: { label: 'Wrong code', icon: KeyRound, tone: 'text-amber-700 bg-amber-50' },
  login_locked: { label: 'Locked', icon: Lock, tone: 'text-red-700 bg-red-50' },
  created: { label: 'Added', icon: Plus, tone: 'text-sky-700 bg-sky-50' },
  updated: { label: 'Changed', icon: Pencil, tone: 'text-slate-700 bg-slate-100' },
  deleted: { label: 'Deleted', icon: Trash2, tone: 'text-red-700 bg-red-50' },
  viewed: { label: 'Opened', icon: Eye, tone: 'text-violet-700 bg-violet-50' },
}
const MONEY = ['acquisition_cost', 'repair_fees', 'selling_price', 'amount', 'total_amount', 'offer_amount', 'down_payment', 'running_balance']
const fmt = (field, v) => (v === null || v === undefined || v === '' ? '—' : MONEY.includes(field) ? peso(v, { decimals: 2 }) : typeof v === 'object' ? JSON.stringify(v) : String(v))
const nice = (field) => field.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())

/**
 * The audit trail (RDG's request, December 2026): logins, failed and locked logins, and who added,
 * changed, opened or deleted which record, with old → new values. Read-only, CEO only.
 */
export default function ActivityLog() {
  const [data, setData] = useState(null)
  const [group, setGroup] = useState('')
  const [userId, setUserId] = useState('')
  const [subject, setSubject] = useState('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState(null)

  const load = useCallback(() => {
    apiClient.get('/ceo/activity', { params: { group: group || undefined, user_id: userId || undefined, subject: subject || undefined, q: q || undefined, page }, silent: data !== null })
      .then(({ data: d }) => setData(d))
  }, [group, userId, subject, q, page]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { const id = setTimeout(load, q ? 300 : 0); return () => clearTimeout(id) }, [load, q])
  useEffect(() => setPage(1), [group, userId, subject, q])

  const s = data?.summary ?? {}
  const tabs = [
    { key: '', label: 'Everything' },
    { key: 'warnings', label: 'Warnings' },
    { key: 'security', label: 'Logins' },
    { key: 'changes', label: 'Changes' },
    { key: 'deleted', label: 'Deletions' },
    { key: 'viewed', label: 'Files opened' },
  ]

  return (
    <div>
      <PageHeader title="Activity Log" subtitle="Who logged in, who tried and failed, and who added, changed, opened or deleted what, with the old and new values. Nothing here can be edited or removed."
        actions={<SearchInput value={q} onChange={setQ} placeholder="Search description or IP…" />} />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile icon={LogIn} label="Logins (24 h)" value={s.logins_24h ?? '—'} />
        <StatTile icon={KeyRound} label="Failed tries (24 h)" value={s.failed_24h ?? '—'} tone={s.failed_24h ? 'amber' : 'emerald'} />
        <StatTile icon={Lock} label="Lockouts (24 h)" value={s.locked_24h ?? '—'} tone={s.locked_24h ? 'red' : 'emerald'} />
        <StatTile icon={History} label="Record changes (24 h)" value={s.changes_24h ?? '—'} />
      </div>

      <Tabs tabs={tabs} value={group} onChange={setGroup} />
      <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:max-w-xl">
        <Select value={userId} onChange={(e) => setUserId(e.target.value)} aria-label="Staff member">
          <option value="">Everyone</option>
          {(data?.users ?? []).map((u) => <option key={u.id} value={u.id}>{u.name} ({u.role})</option>)}
        </Select>
        <Select value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Record type">
          <option value="">All records</option>
          {(data?.subjects ?? []).map((t) => <option key={t} value={t}>{t.replace(/([a-z])([A-Z])/g, '$1 $2')}</option>)}
        </Select>
      </div>

      {data === null ? <ListSkeleton /> : data.data.length === 0 ? (
        <EmptyState icon={ShieldAlert} title="Nothing here" text="No activity matches these filters." />
      ) : (
        <>
          <ul className="space-y-2">
            {data.data.map((log) => {
              const a = ACTIONS[log.action] ?? ACTIONS.updated
              const changes = log.changes ? Object.entries(log.changes) : []
              const expanded = open === log.id
              return (
                <li key={log.id} className="rdg-card p-3">
                  <button type="button" onClick={() => setOpen(expanded ? null : log.id)} className="flex w-full items-start gap-3 text-left" disabled={!changes.length}>
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${a.tone}`}><a.icon size={15} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-slate-900">{log.description}</span>
                      <span className="block text-xs text-slate-500">
                        {formatDateTime(log.created_at)} · {log.user ? `${log.user.name} (${log.user.role})` : 'Not signed in / system'}{log.ip_address ? ` · IP ${log.ip_address}` : ''}
                      </span>
                    </span>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${a.tone}`}>{a.label}</span>
                    {changes.length > 0 && <ChevronDown size={16} className={`mt-1 shrink-0 text-slate-400 transition ${expanded ? 'rotate-180' : ''}`} />}
                  </button>
                  {expanded && (
                    <div className="mt-3 overflow-x-auto rounded-lg bg-slate-50 p-3 text-xs">
                      <table className="w-full">
                        <tbody>
                          {changes.map(([field, c]) => (
                            <tr key={field} className="border-b border-slate-200 last:border-0">
                              <td className="py-1 pr-3 font-semibold text-slate-600">{nice(field)}</td>
                              {log.action === 'updated' && c && typeof c === 'object' && 'old' in c
                                ? <td className="py-1"><span className="text-slate-400 line-through">{fmt(field, c.old)}</span> → <strong className="text-slate-900">{fmt(field, c.new)}</strong></td>
                                : <td className="py-1 text-slate-800">{fmt(field, c)}</td>}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
          {data.last_page > 1 && (
            <div className="mt-4 flex items-center justify-center gap-2 text-sm">
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rdg-btn-ghost py-1.5">Newer</button>
              <span className="text-slate-500">Page {data.current_page} of {data.last_page}</span>
              <button type="button" disabled={page >= data.last_page} onClick={() => setPage((p) => p + 1)} className="rdg-btn-ghost py-1.5">Older</button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
