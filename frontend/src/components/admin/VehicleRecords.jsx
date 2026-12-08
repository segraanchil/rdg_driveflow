import { useState } from 'react'
import { FileText, History, Lock, Pencil, Plus, Trash2, Upload, ExternalLink, X } from 'lucide-react'
import apiClient, { backendUrl } from '../../api/client'
import { useConfirm } from '../ui/Modal'
import Select from '../ui/Select'
import PesoInput from '../ui/PesoInput'
import DateSelect from '../ui/DateSelect'
import { apiError, formatDate, formatDateTime, peso } from '../../lib/format'
import { toast } from '../../lib/toast'

/*
 * A car's records inside Admin → Inventory → Edit (RDG's requests, December 2026):
 *  - ExpensesPanel: several expenses per car; their total is the car's repair cost. Locked once sold.
 *  - DocumentsPanel: OR/CR, deed of sale and other files, opened through a logged link.
 *  - HistoryPanel: every change to the car, its expenses and documents, with old and new values.
 * All three share the `records` object from GET /admin/inventory/{id}/records.
 */

const BLANK_EXPENSE = { category: 'repair', description: '', amount: '', incurred_on: '' }
const year = new Date().getFullYear()

export function ExpensesPanel({ vehicleId, records, onChange }) {
  const [form, setForm] = useState(BLANK_EXPENSE)
  const [editingId, setEditingId] = useState(null)
  const [error, setError] = useState(null)
  const [confirm, confirmUi] = useConfirm()
  const locked = records.cost_locked
  const total = records.expenses.reduce((sum, e) => sum + Number(e.amount), 0)

  async function save() {
    setError(null)
    if (!Number(form.amount)) return setError('Enter the amount.')
    try {
      const body = { ...form, incurred_on: form.incurred_on || null }
      const { data } = editingId
        ? await apiClient.patch(`/admin/inventory/${vehicleId}/expenses/${editingId}`, body, { loadingText: 'Saving the expense…', quietErrors: true })
        : await apiClient.post(`/admin/inventory/${vehicleId}/expenses`, body, { loadingText: 'Adding the expense…', quietErrors: true })
      onChange(data)
      toast.success(editingId ? 'Expense updated. The old amount is kept in the history.' : 'Expense added')
      setForm(BLANK_EXPENSE)
      setEditingId(null)
    } catch (err) {
      setError(apiError(err))
    }
  }

  async function remove(e) {
    const ok = await confirm({
      title: 'Remove this expense?',
      message: <>{records.categories[e.category]} of <strong>{peso(e.amount)}</strong> will be taken off this car’s cost. It stays in the history.</>,
      confirmLabel: 'Remove',
      tone: 'danger',
    })
    if (!ok) return
    try {
      const { data } = await apiClient.delete(`/admin/inventory/${vehicleId}/expenses/${e.id}`, { quietErrors: true })
      onChange(data)
    } catch (err) {
      toast.error(apiError(err))
    }
  }

  function edit(e) {
    setEditingId(e.id)
    setForm({ category: e.category, description: e.description ?? '', amount: Number(e.amount), incurred_on: e.incurred_on ?? '' })
  }

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <span className="rdg-label mb-0">Expenses ({records.expenses.length})</span>
        <span className="text-sm font-bold tabular-nums text-slate-900">{peso(total)}</span>
      </div>
      {records.expenses.length > 0 ? (
        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
          {records.expenses.map((e) => (
            <li key={e.id} className={`flex items-start gap-2 px-3 py-2 text-sm ${editingId === e.id ? 'bg-amber-50' : ''}`}>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-slate-800">{records.categories[e.category] ?? e.category}</p>
                <p className="truncate text-xs text-slate-500">{[e.description, e.incurred_on && formatDate(e.incurred_on), e.creator?.name && `by ${e.creator.name}`].filter(Boolean).join(' · ')}</p>
              </div>
              <span className="shrink-0 font-semibold tabular-nums text-slate-900">{peso(e.amount)}</span>
              {!locked && (
                <span className="flex shrink-0 gap-0.5">
                  <button type="button" onClick={() => edit(e)} aria-label="Edit expense" className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><Pencil size={14} /></button>
                  <button type="button" onClick={() => remove(e)} aria-label="Remove expense" className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 size={14} /></button>
                </span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed border-slate-200 p-3 text-center text-xs text-slate-400">No expenses yet.</p>
      )}

      {locked ? (
        <p className="mt-2 flex items-start gap-2 rounded-lg bg-slate-100 p-2.5 text-xs text-slate-600"><Lock size={13} className="mt-0.5 shrink-0" /> Sold: the cost, expenses and margin are locked because they’re part of the sale’s profit.</p>
      ) : (
        <div className="mt-3 space-y-2 rounded-xl bg-slate-50 p-3">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{editingId ? 'Edit expense' : 'Add an expense'}</p>
          <Select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} className="w-full" aria-label="Expense type">
            {Object.entries(records.categories).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </Select>
          <input value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} placeholder="Details (e.g. 4 new tires, LTO renewal)" className="w-full" maxLength={255} />
          <PesoInput value={form.amount} onChange={(v) => setForm((f) => ({ ...f, amount: v }))} placeholder="Amount" />
          <DateSelect value={form.incurred_on} onChange={(v) => setForm((f) => ({ ...f, incurred_on: v }))} minYear={year - 5} maxYear={year} label="Date paid (optional)" />
          {error && <p className="text-xs font-semibold text-red-600">{error}</p>}
          <div className="flex justify-end gap-2">
            {editingId && <button type="button" onClick={() => { setEditingId(null); setForm(BLANK_EXPENSE) }} className="rdg-btn-ghost py-1.5 text-xs">Cancel</button>}
            <button type="button" onClick={save} className="rdg-btn py-1.5 text-xs">{editingId ? 'Save expense' : <><Plus size={14} /> Add expense</>}</button>
          </div>
        </div>
      )}
      {confirmUi}
    </div>
  )
}

export function DocumentsPanel({ vehicleId, records, onChange }) {
  const [file, setFile] = useState(null)
  const [type, setType] = useState('or_cr')
  const [label, setLabel] = useState('')
  const [expires, setExpires] = useState('')
  const [error, setError] = useState(null)
  const [confirm, confirmUi] = useConfirm()

  async function upload() {
    setError(null)
    if (!file) return setError('Choose a PDF or photo first.')
    const body = new FormData()
    body.append('file', file)
    body.append('type', type)
    if (label) body.append('label', label)
    if (expires) body.append('expires_on', expires)
    try {
      const { data } = await apiClient.post(`/admin/inventory/${vehicleId}/documents`, body, { headers: { 'Content-Type': 'multipart/form-data' }, loadingText: 'Uploading the document…', quietErrors: true })
      onChange(data)
      toast.success('Document saved')
      setFile(null); setLabel(''); setExpires('')
    } catch (err) {
      setError(apiError(err))
    }
  }

  async function remove(d) {
    const ok = await confirm({ title: 'Delete this document?', message: <><strong>{d.original_name}</strong> will be deleted. The history keeps a record that it existed.</>, confirmLabel: 'Delete', tone: 'danger' })
    if (!ok) return
    const { data } = await apiClient.delete(`/admin/inventory/${vehicleId}/documents/${d.id}`)
    onChange(data)
  }

  return (
    <div>
      {records.documents.length > 0 ? (
        <ul className="mb-3 divide-y divide-slate-100 rounded-xl border border-slate-200">
          {records.documents.map((d) => (
            <li key={d.id} className="flex items-center gap-2 px-3 py-2 text-sm">
              <FileText size={16} className="shrink-0 text-slate-400" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-slate-800">{records.document_types[d.type] ?? d.type}{d.label ? ` · ${d.label}` : ''}</p>
                <p className="truncate text-xs text-slate-500">{[d.original_name, d.expires_on && `valid until ${formatDate(d.expires_on)}`, d.uploader?.name && `by ${d.uploader.name}`].filter(Boolean).join(' · ')}</p>
              </div>
              <a href={backendUrl(`/api/admin/inventory/${vehicleId}/documents/${d.id}`)} target="_blank" rel="noreferrer" title="Open (logged)" className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"><ExternalLink size={15} /></a>
              <button type="button" onClick={() => remove(d)} aria-label="Delete document" className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 size={14} /></button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-3 rounded-xl border border-dashed border-slate-200 p-3 text-center text-xs text-slate-400">No documents yet. Add the OR/CR first.</p>
      )}
      <div className="space-y-2 rounded-xl bg-slate-50 p-3">
        <Select value={type} onChange={(e) => setType(e.target.value)} className="w-full" aria-label="Document type">
          {Object.entries(records.document_types).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </Select>
        <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Note (optional), e.g. OR 2026" className="w-full" maxLength={120} />
        <DateSelect value={expires} onChange={setExpires} minYear={year - 2} maxYear={year + 5} newestFirst={false} label={type === 'or_cr' ? 'Registration valid until (optional)' : 'Valid until (optional)'} />
        <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-2 text-sm text-slate-600 hover:border-slate-400">
          <Upload size={15} className="shrink-0" />
          <span className="min-w-0 flex-1 truncate">{file ? file.name : 'Choose a PDF or photo (up to 10 MB)'}</span>
          {file && <button type="button" onClick={(e) => { e.preventDefault(); setFile(null) }} aria-label="Clear"><X size={14} /></button>}
          <input type="file" accept="application/pdf,image/*" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </label>
        {type === 'or_cr' && <p className="text-[11px] text-slate-500">An OR/CR’s date also sets the car’s registration expiry, for the reminders.</p>}
        {error && <p className="text-xs font-semibold text-red-600">{error}</p>}
        <div className="flex justify-end"><button type="button" onClick={upload} className="rdg-btn py-1.5 text-xs"><Upload size={14} /> Upload</button></div>
      </div>
      {confirmUi}
    </div>
  )
}

const FIELD_LABELS = {
  acquisition_cost: 'Acquisition cost', repair_fees: 'Expenses total', margin_percent: 'Margin %', selling_price: 'Selling price', amount: 'Amount',
  category: 'Type', description: 'Details', incurred_on: 'Date paid', status: 'Status', registration_expiry: 'Registration until', plate_number: 'Plate no.',
  engine_number: 'Engine no.', chassis_number: 'Chassis no.', stock_number: 'Stock no.', mileage: 'Mileage', deleted_at: 'Removed', expires_on: 'Valid until', type: 'Type',
  label: 'Note', original_name: 'File',
}
const MONEY = ['acquisition_cost', 'repair_fees', 'selling_price', 'amount']
const show = (field, v) => {
  if (v === null || v === undefined || v === '') return '—'
  if (MONEY.includes(field)) return peso(v)
  const t = typeof v === 'object' ? JSON.stringify(v) : String(v)
  return t.length > 80 ? `${t.slice(0, 80)}…` : t
}

export function HistoryPanel({ records }) {
  const [all, setAll] = useState(false)
  const items = all ? records.history : records.history.slice(0, 8)
  if (!records.history.length) return <p className="text-xs text-slate-400">No changes recorded yet.</p>

  return (
    <div>
      <ol className="space-y-2">
        {items.map((h) => (
          <li key={h.id} className="rounded-lg border border-slate-100 bg-white p-2.5 text-xs">
            <p className="flex flex-wrap items-center gap-x-2 text-slate-500">
              <History size={12} className="shrink-0" />
              <span className="font-semibold text-slate-800">{h.description}</span>
            </p>
            <p className="mt-0.5 text-slate-400">{formatDateTime(h.created_at)} · {h.user ? `${h.user.name} (${h.user.role})` : 'System'}</p>
            {h.action === 'updated' && h.changes && (
              <ul className="mt-1.5 space-y-0.5">
                {Object.entries(h.changes).map(([f, c]) => (
                  <li key={f} className="text-slate-600">
                    {FIELD_LABELS[f] ?? f.replace(/_/g, ' ').replace(/^\w/, (x) => x.toUpperCase())}: <span className="text-slate-400 line-through">{show(f, c.old)}</span> → <strong className="text-slate-900">{show(f, c.new)}</strong>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
      {records.history.length > 8 && (
        <button type="button" onClick={() => setAll((a) => !a)} className="mt-2 text-xs font-semibold text-slate-600 hover:text-slate-900">{all ? 'Show less' : `Show all ${records.history.length}`}</button>
      )}
    </div>
  )
}
