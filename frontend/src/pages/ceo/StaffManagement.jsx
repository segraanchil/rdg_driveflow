import { useEffect, useState } from 'react'
import { UserPlus, Pencil, Ban, CheckCircle2, Crown } from 'lucide-react'
import apiClient from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { Modal, useConfirm } from '../../components/ui/Modal'
import { Field, RequiredNote } from '../../components/ui/kit'
import Select from '../../components/ui/Select'
import PasswordInput from '../../components/ui/PasswordInput'
import PasswordRules, { passwordOk } from '../../components/ui/PasswordRules'
import { apiError } from '../../lib/format'
import { toast } from '../../lib/toast'

const ROLE_LABEL = { admin: 'Admin', ceo: 'CEO' }

/**
 * Story 28 — CEO adds, edits, and deactivates staff accounts: Administrative Staff and other CEOs
 * (a guest CEO for testing, or the next CEO). Handing over = add the new CEO, then they deactivate
 * the old one. Your own account can't be deactivated here.
 */
export default function StaffManagement() {
  const { user } = useAuth()
  const [confirm, confirmUi] = useConfirm()
  const [staff, setStaff] = useState([])
  const [editing, setEditing] = useState(null) // null = not editing, {} = new, {id,...} = existing
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'admin' })
  const [error, setError] = useState(null)

  function load() {
    apiClient.get('/ceo/staff').then(({ data }) => setStaff(data))
  }

  useEffect(load, [])

  function openCreate() {
    setForm({ name: '', email: '', password: '', role: 'admin' })
    setError(null)
    setEditing({})
  }

  function openEdit(account) {
    setForm({ name: account.name, email: account.email, password: '', role: account.role })
    setError(null)
    setEditing(account)
  }

  async function submit(e) {
    e.preventDefault()
    setError(null)
    if (!editing?.id && !passwordOk(form.password)) return setError('The password needs at least 8 characters with an uppercase letter, a lowercase letter and a number.')
    try {
      if (editing?.id) {
        await apiClient.patch(`/ceo/staff/${editing.id}`, { name: form.name, email: form.email })
      } else {
        await apiClient.post('/ceo/staff', form)
        toast.success(`${ROLE_LABEL[form.role]} account added`)
      }
      setEditing(null)
      load()
    } catch (err) {
      setError(apiError(err, 'Could not save this account.'))
    }
  }

  async function toggleActive(account) {
    if (account.is_active) {
      const ok = await confirm({
        title: `Deactivate ${account.name}?`,
        message: account.role === 'ceo'
          ? <>They lose CEO access right away and can’t log in. You can activate the account again later.</>
          : <>They lose admin access right away and can’t log in. You can activate the account again later.</>,
        confirmLabel: 'Deactivate',
        tone: 'danger',
      })
      if (!ok) return
    }
    try {
      await apiClient.patch(`/ceo/staff/${account.id}/${account.is_active ? 'deactivate' : 'activate'}`)
      load()
    } catch (err) {
      toast.error(apiError(err, 'Could not change this account.'))
    }
  }

  const isMe = (account) => account.id === user?.id

  const roleChip = (account) => (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${account.role === 'ceo' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}`}>
      {account.role === 'ceo' && <Crown size={11} />}{ROLE_LABEL[account.role]}{isMe(account) && ' · You'}
    </span>
  )

  const statusChip = (account, cls = 'text-[11px]') => (
    <span className={`inline-block rounded-full px-2 py-0.5 font-bold ${cls} ${account.is_active ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'}`}>{account.is_active ? 'Active' : 'Deactivated'}</span>
  )

  const actions = (account, size) => (
    <>
      <button onClick={() => openEdit(account)} aria-label={`Edit ${account.name}`} title="Edit" className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"><Pencil size={size} /></button>
      {!isMe(account) && (
        <button onClick={() => toggleActive(account)} aria-label={account.is_active ? 'Deactivate' : 'Activate'} title={account.is_active ? 'Deactivate' : 'Activate'} className={`flex h-9 w-9 items-center justify-center rounded-lg hover:bg-slate-100 ${account.is_active ? 'text-red-500' : 'text-green-600'}`}>
          {account.is_active ? <Ban size={size} /> : <CheckCircle2 size={size} />}
        </button>
      )}
    </>
  )

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1>Manage Accounts</h1>
          <p className="mt-1 text-sm text-slate-500">Admins and CEOs. To hand over the CEO role, add the new CEO; they can then deactivate the old account.</p>
        </div>
        <button onClick={openCreate} className="rdg-btn w-full shrink-0 whitespace-nowrap sm:w-auto">
          <UserPlus size={16} /> Add account
        </button>
      </div>

      {/* Phones: one card per account instead of a sideways-scrolling table. */}
      <ul className="space-y-3 sm:hidden">
        {staff.map((account, i) => (
          <li key={account.id} style={{ animationDelay: `${i * 40}ms` }} className="rdg-card flex animate-rdg-fade-up items-center gap-3 p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-900 text-sm font-bold text-white">{account.name.slice(0, 1).toUpperCase()}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-slate-900">{account.name}</p>
              <p className="truncate text-xs text-slate-500">{account.email}</p>
              <div className="mt-1 flex flex-wrap gap-1">{roleChip(account)}{statusChip(account)}</div>
            </div>
            <div className="flex shrink-0 gap-1">{actions(account, 16)}</div>
          </li>
        ))}
        {staff.length === 0 && <li className="rdg-card p-6 text-center text-sm text-slate-400">No accounts yet.</li>}
      </ul>

      <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white sm:block">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-400">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {staff.map((account) => (
              <tr key={account.id} className="border-t border-slate-100">
                <td className="px-4 py-3 font-medium text-slate-700">{account.name}</td>
                <td className="px-4 py-3 text-slate-500">{account.email}</td>
                <td className="px-4 py-3">{roleChip(account)}</td>
                <td className="px-4 py-3">{statusChip(account, 'text-xs')}</td>
                <td className="px-4 py-3"><div className="flex justify-end gap-1">{actions(account, 15)}</div></td>
              </tr>
            ))}
            {staff.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-400">No accounts yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.id ? `Edit ${ROLE_LABEL[editing.role] ?? 'account'}` : 'Add account'} size="sm">
        <form onSubmit={submit} className="space-y-4">
          <RequiredNote />
          {!editing?.id && (
            <Field label="Role" hint={form.role === 'ceo' ? 'Full CEO access: dashboard, settings, margins and these accounts.' : 'Runs inventory, reservations, sales and support.'}>
              <Select value={form.role} onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))} className="w-full">
                <option value="admin">Admin</option>
                <option value="ceo">CEO</option>
              </Select>
            </Field>
          )}
          <Field label="Full name"><input required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="w-full" /></Field>
          <Field label="Email" hint="Their login codes are sent here, so use an inbox they can open."><input type="email" required value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} className="w-full" /></Field>
          {!editing?.id && (
            <div>
              <Field label="Temporary password" hint="Share it privately. They can change it under My account."><PasswordInput required autoComplete="new-password" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} /></Field>
              <PasswordRules password={form.password} />
            </div>
          )}
          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditing(null)} className="rdg-btn-ghost">Cancel</button>
            <button type="submit" className="rdg-btn">{editing?.id ? 'Save changes' : `Add ${ROLE_LABEL[form.role]}`}</button>
          </div>
        </form>
      </Modal>
      {confirmUi}
    </div>
  )
}
