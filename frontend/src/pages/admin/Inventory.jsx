import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Plus, Pencil, Trash2, ExternalLink, CarFront, Rotate3d, Image as ImageIcon, Armchair, ChevronLeft, ChevronRight, Upload, Info, X, Check, Eye, Camera, Film, Lock, CalendarX, ArrowLeft, ArrowRight,
} from 'lucide-react'
import apiClient, { backendUrl } from '../../api/client'
import { Modal, useConfirm } from '../../components/ui/Modal'
import { EmptyState, Field, ListSkeleton, PageHeader, ProgressSteps, SearchInput, StatusBadge, Tabs } from '../../components/ui/kit'
import { apiError, formatDate, km, peso } from '../../lib/format'
import { toast } from '../../lib/toast'
import Select from '../../components/ui/Select'
import PesoInput, { KmInput } from '../../components/ui/PesoInput'
import VehicleTags, { MAX_TAGS, MAX_TAG_LENGTH, TAG_PRESETS } from '../../components/vehicles/VehicleTags'
import DateSelect from '../../components/ui/DateSelect'
import { DocumentsPanel, ExpensesPanel, HistoryPanel } from '../../components/admin/VehicleRecords'

const BLANK = {
  make: '', model: '', year: '', mileage: '', transmission: '', fuel_type: '', body_type: '', color: '',
  acquisition_cost: '', repair_fees: '', margin_percent: 12, status: 'available',
  acquired_year: '', plate_number: '', engine_number: '', chassis_number: '', registration_expiry: '', description: '', engine: '', seats: '', drivetrain: '', features: '', tags: [],
}
const TRANSMISSIONS = ['Automatic', 'Manual', 'CVT']
const FUELS = ['Gasoline', 'Diesel', 'Hybrid', 'Electric']
const BODIES = ['Sedan', 'Hatchback', 'SUV', 'MPV', 'Pickup', 'Van', 'Crossover', 'Coupe']
const THIS_YEAR = new Date().getFullYear()

// The car form goes step by step, like Sell Your Car. Each step lists the fields that must be filled before moving on.
const STEPS = [['car', 'Vehicle'], ['papers', 'Papers'], ['photos', 'Photos'], ['price', 'Pricing'], ['status', 'Status']]
const REQUIRED = { make: [0, 'Make'], model: [0, 'Model'], year: [0, 'Year'], mileage: [0, 'Mileage'], acquisition_cost: [3, 'Acquisition cost'] }
const FIELD_STEP = {
  make: 0, model: 0, year: 0, acquired_year: 0, mileage: 0, transmission: 0, fuel_type: 0, body_type: 0, color: 0, engine: 0, seats: 0, drivetrain: 0, tags: 0, description: 0, features: 0,
  plate_number: 1, engine_number: 1, chassis_number: 1, registration_expiry: 1,
  photos: 2, media_type: 2,
  acquisition_cost: 3, repair_fees: 3, margin_percent: 3,
  status: 4,
}

/** 'expired' | 'soon' (within 30 days) | null, for cars still in stock. */
function registrationState(v) {
  if (!v.registration_expiry || v.status === 'sold') return null
  const days = (new Date(v.registration_expiry) - new Date()) / 86400000
  return days < 0 ? 'expired' : days <= 30 ? 'soon' : null
}

/** Inventory management: automated 10–18% margin pricing, specs, LTO details, photos and 360° frames. */
export default function Inventory() {
  const [params, setParams] = useSearchParams()
  const [vehicles, setVehicles] = useState(null)
  const [counts, setCounts] = useState({})
  const [q, setQ] = useState('')
  const status = params.get('status') ?? ''
  const [editing, setEditing] = useState(null) // null | 'new' | vehicle
  const [globalMargin, setGlobalMargin] = useState(12)
  const [confirm, confirmUi] = useConfirm()

  const load = useCallback(() => {
    apiClient.get('/admin/inventory', { params: { q: q || undefined, status: status || undefined }, silent: vehicles !== null }).then(({ data }) => {
      setVehicles(data.data ?? [])
      setCounts(data.status_counts ?? {})
    })
  }, [q, status]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const id = setTimeout(load, 250)
    return () => clearTimeout(id)
  }, [load])

  useEffect(() => {
    apiClient.get('/shared/margin-setting', { silent: true }).then(({ data }) => setGlobalMargin(Number(data.margin_percent))).catch(() => {})
  }, [])

  // Deep links from the Overview page: ?new=1 or ?edit=<id>.
  useEffect(() => {
    if (params.get('new')) setEditing('new')
    const editId = params.get('edit')
    if (editId && vehicles) {
      const v = vehicles.find((x) => String(x.id) === editId)
      if (v) setEditing(v)
    }
  }, [params, vehicles])

  function closeForm() {
    setEditing(null)
    const next = new URLSearchParams(params)
    next.delete('new')
    next.delete('edit')
    setParams(next, { replace: true })
  }

  async function remove(v) {
    const ok = await confirm({
      title: 'Delete this vehicle?',
      message: <>The <strong>{v.year} {v.make} {v.model}</strong> and all its photos will be removed from the showroom. This can’t be undone.</>,
      confirmLabel: 'Delete vehicle',
      tone: 'danger',
    })
    if (!ok) return
    try {
      await apiClient.delete(`/admin/inventory/${v.id}`, { quietErrors: true })
      toast.success('Vehicle deleted')
      load()
    } catch (err) {
      toast.error(apiError(err))
    }
  }

  const total = Object.values(counts).reduce((a, b) => a + Number(b), 0)
  const tabs = [
    { key: '', label: `All (${total})` },
    { key: 'for_inspection', label: 'For inspection', n: counts.for_inspection },
    { key: 'available', label: 'Available', count: 0, n: counts.available },
    { key: 'reserved', label: 'Reserved', n: counts.reserved },
    { key: 'under_repair', label: 'In repair', n: counts.under_repair },
    { key: 'sold', label: 'Sold', n: counts.sold },
  ].map((t) => (t.key ? { ...t, label: `${t.label} (${t.n ?? 0})` } : t))

  return (
    <div>
      <PageHeader
        title="Inventory"
        actions={
          <>
            <SearchInput value={q} onChange={setQ} placeholder="Search make, model, plate, stock no.…" />
            <button onClick={() => setEditing('new')} className="rdg-btn"><Plus size={16} /> Add vehicle</button>
          </>
        }
      />
      <Tabs tabs={tabs} value={status} onChange={(key) => setParams(key ? { status: key } : {}, { replace: true })} />

      {vehicles === null ? (
        <ListSkeleton />
      ) : vehicles.length === 0 ? (
        <EmptyState icon={CarFront} title={q || status ? 'No vehicles match' : 'No vehicles yet'} text={q || status ? 'Try another search or tab.' : 'Add your first car to open the showroom.'}
          action={!q && !status && <button onClick={() => setEditing('new')} className="rdg-btn"><Plus size={16} /> Add vehicle</button>} />
      ) : (
        <table>
          <thead>
            <tr><th>Vehicle</th><th>Status</th><th className="text-right">Price</th><th className="text-right">Profit</th><th>Media</th><th>Updated</th><th className="text-right">Actions</th></tr>
          </thead>
          <tbody>
            {vehicles.map((v) => {
              const cost = Number(v.acquisition_cost) + Number(v.repair_fees)
              const cover = v.media?.find((m) => m.type === 'photo') ?? v.media?.find((m) => m.type !== 'video')
              const reg = registrationState(v)
              return (
                <tr key={v.id}>
                  <td>
                    <div className="flex items-center gap-3">
                      <div className="h-11 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                        {cover ? <img src={backendUrl(`/storage/${cover.file_path}`)} alt="" className="h-full w-full object-cover" loading="lazy" />
                          : <div className="flex h-full items-center justify-center text-slate-300"><CarFront size={20} /></div>}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900">{v.year} {v.make} {v.model}</p>
                        <p className="text-xs text-slate-500">{[v.stock_number, km(v.mileage), v.transmission, v.plate_number?.toUpperCase()].filter(Boolean).join(' · ')}</p>
                        {reg && <p className={`mt-0.5 flex items-center gap-1 text-[11px] font-bold ${reg === 'expired' ? 'text-red-600' : 'text-amber-600'}`}><CalendarX size={12} /> Registration {reg === 'expired' ? 'expired' : 'expires'} {formatDate(v.registration_expiry)}</p>}
                        <VehicleTags tags={v.tags} limit={3} className="mt-1" />
                      </div>
                    </div>
                  </td>
                  <td><StatusBadge kind="vehicle" status={v.status} /></td>
                  <td className="text-right font-bold tabular-nums text-slate-900">{peso(v.selling_price)}</td>
                  <td className="text-right tabular-nums">
                    <span className="font-semibold text-emerald-700">{peso(Number(v.selling_price) - cost)}</span>
                    <span className="block text-[11px] text-slate-400">{Number(v.margin_percent)}% margin</span>
                  </td>
                  <td>
                    <span className="flex gap-2 text-xs text-slate-600">
                      <span className={`flex items-center gap-1 ${v.photos_count ? '' : 'text-amber-600'}`} title="Photos"><ImageIcon size={13} /> {v.photos_count}</span>
                      <span className={`flex items-center gap-1 ${v.frames_count > 1 ? '' : 'text-amber-600'}`} title="360° frames"><Rotate3d size={13} /> {v.frames_count}</span>
                    </span>
                  </td>
                  <td className="text-xs text-slate-500">{formatDate(v.last_updated)}</td>
                  <td>
                    <span className="flex justify-end gap-1">
                      <IconBtn label="Edit" onClick={() => setEditing(v)}><Pencil size={15} /></IconBtn>
                      <IconBtn label="Capture 360° with a phone" as={Link} to={`/admin/inventory/${v.id}/capture`}><Camera size={15} /></IconBtn>
                      {v.status !== 'for_inspection' && <IconBtn label="View in showroom" as={Link} to={`/inventory/${v.id}`} target="_blank"><ExternalLink size={15} /></IconBtn>}
                      <IconBtn label="Delete" danger onClick={() => remove(v)}><Trash2 size={15} /></IconBtn>
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}

      {editing && (
        <VehicleForm
          vehicle={editing === 'new' ? null : editing}
          globalMargin={globalMargin}
          onClose={closeForm}
          onRecordsChanged={load}
          onSaved={(saved, keepOpen) => {
            load()
            if (keepOpen) setEditing(saved)
            else closeForm()
          }}
        />
      )}
      {confirmUi}
    </div>
  )
}

/** Tap the ready-made tags, or "Others" to type one. Shown to buyers just below the specs. */
function TagPicker({ value, onChange, error }) {
  const [other, setOther] = useState(false)
  const [text, setText] = useState('')
  const full = value.length >= MAX_TAGS
  const custom = value.filter((t) => !TAG_PRESETS.includes(t))

  const toggle = (t) => onChange(value.includes(t) ? value.filter((x) => x !== t) : [...value, t])

  function addOther() {
    const t = text.trim().replace(/\s+/g, ' ').toUpperCase()
    if (!t || full) return
    if (!value.includes(t)) onChange([...value, t])
    setText('')
  }

  const chip = (on) => `flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold disabled:opacity-40 ${on ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`

  return (
    <div className="mt-3">
      <div className="flex items-end justify-between"><span className="rdg-label">Tags (shown below the specs)</span><span className="mb-1 text-xs text-slate-400">{value.length}/{MAX_TAGS}</span></div>
      <div className="flex flex-wrap gap-1.5">
        {TAG_PRESETS.map((t) => <button key={t} type="button" aria-pressed={value.includes(t)} disabled={full && !value.includes(t)} onClick={() => toggle(t)} className={chip(value.includes(t))}>{t}</button>)}
        {custom.map((t) => <button key={t} type="button" onClick={() => toggle(t)} aria-label={`Remove ${t}`} className={chip(true)}>{t} <X size={12} /></button>)}
        <button type="button" aria-expanded={other} onClick={() => setOther((o) => !o)} className={chip(other)}><Plus size={12} /> OTHERS</button>
      </div>
      {other && (
        <div className="mt-2 flex gap-2">
          <input autoFocus value={text} maxLength={MAX_TAG_LENGTH} onChange={(e) => setText(e.target.value)} disabled={full} aria-label="Other tag"
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addOther() } }} className="w-full text-sm uppercase" placeholder={full ? `Up to ${MAX_TAGS} tags` : 'Type a tag, e.g. SMOKE FREE'} />
          <button type="button" onClick={addOther} disabled={!text.trim() || full} className="rdg-btn-ghost shrink-0 py-2">Add</button>
        </div>
      )}
      {error && <p className="mt-1 text-xs font-semibold text-red-600">{error}</p>}
    </div>
  )
}

function IconBtn({ label, danger, as: As = 'button', children, ...rest }) {
  return (
    <As title={label} aria-label={label} className={`rounded-lg p-2 ${danger ? 'text-slate-400 hover:bg-red-50 hover:text-red-600' : 'text-slate-500 hover:bg-emerald-50 hover:text-emerald-700'}`} {...rest}>
      {children}
    </As>
  )
}

function VehicleForm({ vehicle, globalMargin, onClose, onSaved, onRecordsChanged }) {
  const [form, setForm] = useState(() =>
    vehicle
      ? { ...Object.fromEntries(Object.keys(BLANK).map((k) => [k, vehicle[k] ?? BLANK[k]])), margin_percent: Number(vehicle.margin_percent) }
      : { ...BLANK, margin_percent: globalMargin },
  )
  const [media, setMedia] = useState(vehicle?.media ?? [])
  const [files, setFiles] = useState([])
  const [mediaType, setMediaType] = useState('photo')
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [step, setStep] = useState(0)
  const lastStep = STEPS.length - 1
  const locked = vehicle && ['reserved', 'sold'].includes(vehicle.status)
  const [records, setRecords] = useState(null) // expenses, documents, history (existing cars)
  const costLocked = Boolean(records?.cost_locked)

  useEffect(() => {
    if (vehicle) apiClient.get(`/admin/inventory/${vehicle.id}/records`, { silent: true }).then(({ data }) => setRecords(data)).catch(() => {})
  }, [vehicle])

  function recordsChanged(data) {
    setRecords(data)
    setForm((f) => ({ ...f, repair_fees: Number(data.repair_fees), registration_expiry: data.registration_expiry ?? f.registration_expiry }))
    onRecordsChanged?.()
  }

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const cost = (Number(form.acquisition_cost) || 0) + (Number(form.repair_fees) || 0)
  const price = Math.round(cost * (1 + Number(form.margin_percent) / 100) * 100) / 100
  const previews = useMemo(() => files.map((f) => ({ name: f.name, url: URL.createObjectURL(f) })), [files])
  useEffect(() => () => previews.forEach((p) => URL.revokeObjectURL(p.url)), [previews])

  function missing() {
    // Acquisition cost is locked (and already set) once a car has expenses or a sale.
    return Object.entries(REQUIRED).find(([k]) => !(k === 'acquisition_cost' && costLocked) && String(form[k] ?? '').trim() === '')
  }

  function go(n) {
    setStep(n)
    document.getElementById('vehicle-form')?.scrollIntoView({ block: 'start' })
  }

  function next() {
    const m = missing()
    if (m && m[1][0] <= step) {
      setErrors({ [m[0]]: `${m[1][1]} is required.` })
      if (m[1][0] !== step) go(m[1][0])
      return
    }
    setErrors({})
    go(Math.min(step + 1, lastStep))
  }

  async function submit(e) {
    e.preventDefault()
    // A new car goes step by step. Enter (or Next) moves on; only the last step adds it.
    if (!vehicle && step < lastStep) return next()
    const m = missing()
    if (m) {
      setErrors({ [m[0]]: `${m[1][1]} is required.` })
      go(m[1][0])
      return
    }
    setErrors({})
    setSaving(true)
    const body = new FormData()
    Object.entries(form).forEach(([k, v]) => {
      if ((locked && k === 'status') || k === 'tags') return
      if (vehicle && k === 'repair_fees') return // existing cars: the total of their expenses
      body.append(k, v ?? '')
    })
    if (form.tags.length) form.tags.forEach((t) => body.append('tags[]', t))
    else body.append('tags', '') // clears them
    body.append('media_type', { photo: 'photo', interior: 'interior_360', video: 'video' }[mediaType] ?? '360_frame')
    files.forEach((f) => body.append('photos[]', f))
    if (vehicle) body.append('_method', 'PATCH')
    try {
      const { data } = await apiClient.post(vehicle ? `/admin/inventory/${vehicle.id}` : '/admin/inventory', body, {
        headers: { 'Content-Type': 'multipart/form-data' },
        loadingText: files.length ? `Uploading ${files.length} ${mediaType === 'video' ? 'video' : 'photo'}${files.length === 1 ? '' : 's'}…` : 'Saving…',
      })
      toast.success(vehicle ? 'Vehicle updated' : 'Vehicle added to the showroom')
      setFiles([])
      onSaved(data, false)
    } catch (err) {
      const found = Object.fromEntries(Object.entries(err.response?.data?.errors ?? {}).map(([k, v]) => [k.replace(/\..*/, ''), v[0]]))
      setErrors(found)
      const first = Object.keys(found).map((k) => FIELD_STEP[k]).filter((n) => n != null).sort((a, b) => a - b)[0]
      if (first != null) go(first)
      if (err.response?.status === 422) toast.error(apiError(err))
    } finally {
      setSaving(false)
    }
  }

  async function saveOrder(next) {
    setMedia(next)
    try {
      const { data } = await apiClient.put(`/admin/inventory/${vehicle.id}/media/order`, { items: next.map((m) => ({ id: m.id, type: m.type })) }, { silent: true })
      setMedia(data.media)
    } catch {
      toast.error('Couldn’t save the photo order.')
    }
  }

  function move(index, delta) {
    const next = [...media]
    const target = index + delta
    if (target < 0 || target >= next.length) return
    ;[next[index], next[target]] = [next[target], next[index]]
    saveOrder(next)
  }

  function toggleType(index) {
    const cycle = { photo: '360_frame', '360_frame': 'interior_frame', interior_frame: 'interior_360', interior_360: 'photo' }
    const next = media.map((m, i) => (i === index ? { ...m, type: cycle[m.type] ?? 'photo' } : m))
    saveOrder(next)
  }

  async function removeMedia(m) {
    const { data } = await apiClient.delete(`/admin/inventory/${vehicle.id}/media/${m.id}`)
    setMedia(data.media)
  }

  const photos = media.filter((m) => m.type === 'photo').length
  const videos = media.filter((m) => m.type === 'video').length
  const frames = media.length - photos - videos

  return (
    <Modal
      open
      size="xl"
      onClose={onClose}
      title={vehicle ? `Edit ${vehicle.year} ${vehicle.make} ${vehicle.model}${vehicle.stock_number ? ` · ${vehicle.stock_number}` : ''}` : 'Add a vehicle'}
      footer={
        <>
          {step > 0
            ? <button type="button" onClick={() => go(step - 1)} className="rdg-btn-ghost"><ArrowLeft size={15} /> Back</button>
            : <button type="button" onClick={onClose} className="rdg-btn-ghost">Cancel</button>}
          {step < lastStep && <button type="button" onClick={next} className={vehicle ? 'rdg-btn-ghost' : 'rdg-btn'}>Next <ArrowRight size={15} /></button>}
          {(vehicle || step === lastStep) && <button type="submit" form="vehicle-form" disabled={saving} className="rdg-btn">{saving ? 'Saving…' : vehicle ? 'Save changes' : 'Add vehicle'}</button>}
        </>
      }
    >
      <form id="vehicle-form" noValidate onSubmit={submit} className="mx-auto max-w-3xl space-y-5">
        <ProgressSteps size="sm" steps={STEPS} current={step} onSelect={(i) => (vehicle || i <= step ? go(i) : next())} />
        <div className="space-y-6">
          {step === 0 && <Section title="Vehicle">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Field label="Make" error={errors.make}><input required value={form.make} onChange={set('make')} placeholder="Toyota" className="w-full" /></Field>
              <Field label="Model" error={errors.model}><input required value={form.model} onChange={set('model')} placeholder="Vios 1.3 E" className="w-full" /></Field>
              <Field label="Year" error={errors.year}><input required type="number" min="1980" max={new Date().getFullYear() + 1} value={form.year} onChange={set('year')} className="w-full" /></Field>
              <Field label="Year acquired" hint="Year the owner got it" error={errors.acquired_year}><input type="number" min="1950" max={new Date().getFullYear()} value={form.acquired_year ?? ''} onChange={set('acquired_year')} className="w-full" /></Field>
              <Field label="Mileage" error={errors.mileage}><KmInput required value={form.mileage} onChange={(v) => setForm((f) => ({ ...f, mileage: v }))} placeholder="45,000" hint="short" /></Field>
              <Field label="Transmission" error={errors.transmission}>
                <Select value={form.transmission ?? ''} onChange={set('transmission')} className="w-full"><option value="">—</option>{TRANSMISSIONS.map((t) => <option key={t}>{t}</option>)}</Select>
              </Field>
              <Field label="Fuel" error={errors.fuel_type}>
                <Select value={form.fuel_type ?? ''} onChange={set('fuel_type')} className="w-full"><option value="">—</option>{FUELS.map((t) => <option key={t}>{t}</option>)}</Select>
              </Field>
              <Field label="Body type" error={errors.body_type}>
                <input list="body-types" value={form.body_type ?? ''} onChange={set('body_type')} className="w-full" placeholder="Sedan" />
                <datalist id="body-types">{BODIES.map((b) => <option key={b} value={b} />)}</datalist>
              </Field>
              <Field label="Color" error={errors.color}><input value={form.color ?? ''} onChange={set('color')} className="w-full" placeholder="Pearl White" /></Field>
              <Field label="Engine" error={errors.engine}><input value={form.engine ?? ''} onChange={set('engine')} className="w-full" placeholder="1.5L / 2.8L Diesel" /></Field>
              <Field label="Seats" error={errors.seats}><input type="number" min="2" max="20" value={form.seats ?? ''} onChange={set('seats')} className="w-full" placeholder="5" /></Field>
              <Field label="Drivetrain" error={errors.drivetrain}>
                <Select value={form.drivetrain ?? ''} onChange={set('drivetrain')} className="w-full"><option value="">—</option>{['FWD', 'RWD', 'AWD', '4x2', '4x4'].map((d) => <option key={d}>{d}</option>)}</Select>
              </Field>
            </div>
            <TagPicker value={form.tags} onChange={(tags) => setForm((f) => ({ ...f, tags }))} error={errors.tags} />
            <Field label="Description (shown to buyers)" className="mt-3" error={errors.description}>
              <textarea rows={3} value={form.description ?? ''} onChange={set('description')} className="w-full" placeholder="Casa-maintained, first owner, new tires, complete papers…" />
            </Field>
            <Field label="Features (one per line)" className="mt-3" error={errors.features}>
              <textarea rows={3} value={form.features ?? ''} onChange={set('features')} className="w-full" placeholder={'Touchscreen with Apple CarPlay\nReverse camera\nDual airbags'} />
            </Field>
          </Section>}

          {step === 1 && <Section title="Registration (for the Deed of Sale — not shown publicly)">
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Plate no." error={errors.plate_number}><input value={form.plate_number ?? ''} onChange={set('plate_number')} className="w-full uppercase" /></Field>
              <Field label="Motor / engine no." error={errors.engine_number}><input value={form.engine_number ?? ''} onChange={set('engine_number')} className="w-full uppercase" /></Field>
              <Field label="Serial / chassis no." error={errors.chassis_number}><input value={form.chassis_number ?? ''} onChange={set('chassis_number')} className="w-full uppercase" /></Field>
            </div>
            <div className="mt-3 sm:max-w-sm">
              <DateSelect value={form.registration_expiry ?? ''} onChange={(v) => setForm((f) => ({ ...f, registration_expiry: v }))} minYear={THIS_YEAR - 3} maxYear={THIS_YEAR + 5} newestFirst={false} label="Registration valid until" />
              <p className="mt-1 text-[11px] text-slate-500">Staff get a reminder 30 days before it expires.</p>
              {errors.registration_expiry && <p className="text-xs font-semibold text-red-600">{errors.registration_expiry}</p>}
            </div>
          </Section>}

          {step === 1 && vehicle && records && (
            <Section title={`Documents (${records.documents.length})`}>
              <DocumentsPanel vehicleId={vehicle.id} records={records} onChange={recordsChanged} />
            </Section>
          )}
          {step === 1 && !vehicle && (
            <p className="flex gap-2 rounded-xl bg-sky-50 p-3 text-xs text-sky-800"><Info size={14} className="mt-0.5 shrink-0" /><span>Add the OR/CR and other papers after saving the car. They are not public.</span></p>
          )}

          {step === 2 && <Section title={`Photos, 360° & videos (${photos} photo${photos === 1 ? '' : 's'}, ${frames} frame${frames === 1 ? '' : 's'}, ${videos} video${videos === 1 ? '' : 's'})`}>
            {media.length > 0 && (
              <div className="mb-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
                {media.map((m, i) => (
                  <div key={m.id} className="group relative overflow-hidden rounded-lg bg-slate-100 ring-1 ring-slate-200">
                    {m.type === 'video'
                      ? <video src={backendUrl(`/storage/${m.file_path}`)} muted preload="metadata" className="aspect-[4/3] w-full bg-black object-cover" />
                      : <img src={backendUrl(`/storage/${m.file_path}`)} alt="" className="aspect-[4/3] w-full object-cover" loading="lazy" />}
                    {m.type === 'video' ? <span className="absolute left-1 top-1 flex items-center gap-1 rounded bg-slate-900/80 px-1.5 py-0.5 text-[10px] font-bold text-white"><Film size={11} /> Video</span> : <button type="button" onClick={() => toggleType(i)} title="Click to change: photo → exterior 360° → interior 360°"
                      className={`absolute left-1 top-1 rounded px-1.5 py-0.5 text-[10px] font-bold ${m.type === 'photo' ? 'bg-white/90 text-slate-700' : 'bg-slate-900/80 text-white'}`}>
                      {m.type === 'photo' ? 'Photo' : m.type === 'interior_360' ? 'Interior pano' : m.type === 'interior_frame' ? `Interior #${media.slice(0, i + 1).filter((x) => x.type === 'interior_frame').length}` : `360° #${media.slice(0, i + 1).filter((x) => x.type === '360_frame').length}`}{m.is_sample ? ' · sample' : ''}
                    </button>}
                    <div className="absolute inset-x-0 bottom-0 flex justify-between bg-gradient-to-t from-black/60 p-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
                      <span className="flex gap-0.5">
                        <MiniBtn label="Move earlier" onClick={() => move(i, -1)}><ChevronLeft size={14} /></MiniBtn>
                        <MiniBtn label="Move later" onClick={() => move(i, 1)}><ChevronRight size={14} /></MiniBtn>
                      </span>
                      <MiniBtn label="Remove" onClick={() => removeMedia(m)}><Trash2 size={13} /></MiniBtn>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {vehicle && (
              <Link to={`/admin/inventory/${vehicle.id}/capture`} className="mb-3 flex items-center gap-3 rounded-xl bg-slate-900 p-3 text-white transition hover:bg-black">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/10"><Camera size={19} /></span>
                <span className="min-w-0 flex-1 text-sm"><strong className="block">Capture 360° with a phone</strong><span className="text-xs text-slate-300">Guided walk-around and interior look-around. The phone takes each shot at the right angle.</span></span>
              </Link>
            )}
            <div className="rounded-xl border-2 border-dashed border-slate-200 p-4">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-slate-700">Upload as</span>
                {[['photo', 'Photos', ImageIcon], ['360', 'Exterior 360° frames', Rotate3d], ['interior', 'Interior 360° panorama', Armchair], ['video', 'Videos', Film]].map(([key, label, Icon]) => (
                  <button key={key} type="button" onClick={() => { setMediaType(key); setFiles([]) }}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ${mediaType === key ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}`}>
                    <Icon size={14} /> {label}
                  </button>
                ))}
              </div>
              <label className="relative flex cursor-pointer flex-col items-center gap-1 rounded-lg bg-slate-50 py-5 text-center text-sm text-slate-500 hover:bg-emerald-50">
                <Upload size={20} className="text-emerald-600" />
                <span className="font-semibold text-slate-700">{mediaType === 'video' ? 'Choose videos' : 'Choose images'}</span>
                <span className="text-xs">{mediaType === 'video' ? 'MP4, WebM or MOV, up to 50 MB each (about 1 minute from a phone).' : 'JPG/PNG, up to 10 MB each. Large photos are resized automatically.'}</span>
                <input type="file" accept={mediaType === 'video' ? 'video/mp4,video/webm,video/quicktime' : 'image/*'} multiple className="sr-only" onChange={(e) => setFiles((f) => [...f, ...Array.from(e.target.files)])} />
              </label>
              {previews.length > 0 && (
                <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6">
                  {previews.map((p, i) => (
                    <div key={p.url} className="relative">
                      {mediaType === 'video' ? <video src={p.url} muted className="aspect-square w-full rounded-md bg-black object-cover" /> : <img src={p.url} alt={p.name} className="aspect-square w-full rounded-md object-cover" />}
                      <button type="button" aria-label="Remove" onClick={() => setFiles((f) => f.filter((_, j) => j !== i))} className="absolute right-0.5 top-0.5 rounded-full bg-black/60 p-0.5 text-white"><X size={12} /></button>
                    </div>
                  ))}
                </div>
              )}
              {mediaType === 'interior' && (
                <p className="mt-3 flex gap-2 rounded-lg bg-sky-50 p-3 text-xs text-sky-800">
                  <Info size={14} className="mt-0.5 shrink-0" />
                  <span><strong>Interior 360°:</strong> sit in the middle of the cabin and take a <em>panorama</em> photo with your phone’s Panorama mode, turning all the way around (or as far as possible). Upload one wide image; buyers drag left and right to look around.</span>
                </p>
              )}
              {mediaType === '360' && (
                <p className="mt-3 flex gap-2 rounded-lg bg-sky-50 p-3 text-xs text-sky-800">
                  <Info size={14} className="mt-0.5 shrink-0" />
                  <span><strong>How to shoot a 360° set:</strong> park in open, even light. Walk around the car once, taking 24–36 photos at equal steps from the same height and distance, starting at the front-left corner. Select them in order. Buyers drag to rotate through them.</span>
                </p>
              )}
              {errors.photos && <p className="mt-2 text-xs font-semibold text-red-600">{errors.photos}</p>}
            </div>
          </Section>}

          {step === 3 && <Section title="Pricing">
            <div className="space-y-3">
              <Field label={<>Acquisition cost {costLocked && <Lock size={12} className="inline" />}</>} error={errors.acquisition_cost}>
                {costLocked ? <p className="rounded-lg bg-slate-100 px-3 py-2 font-semibold tabular-nums text-slate-700">{peso(form.acquisition_cost)}</p>
                  : <PesoInput required value={form.acquisition_cost} onChange={(v) => setForm((f) => ({ ...f, acquisition_cost: v }))} placeholder="400,000" />}
              </Field>
              {vehicle ? (
                records ? <ExpensesPanel vehicleId={vehicle.id} records={records} onChange={recordsChanged} /> : <p className="text-xs text-slate-400">Loading expenses…</p>
              ) : (
                <Field label="Repair & reconditioning" hint="Saved as the car’s first expense. Add more after saving." error={errors.repair_fees}><PesoInput value={form.repair_fees} onChange={(v) => setForm((f) => ({ ...f, repair_fees: v }))} placeholder="0" /></Field>
              )}
              <div>
                <div className="flex items-end justify-between">
                  <span className="rdg-label">Margin</span>
                  <span className="text-lg font-extrabold text-emerald-600">{form.margin_percent}%</span>
                </div>
                <input type="range" min={10} max={18} step={0.5} value={form.margin_percent} disabled={costLocked} onChange={(e) => setForm((f) => ({ ...f, margin_percent: Number(e.target.value) }))} className="w-full" />
                <div className="flex justify-between text-[11px] text-slate-400"><span>10%</span><span>Company default {globalMargin}%</span><span>18%</span></div>
              </div>
              <dl className="space-y-1.5 rounded-xl bg-slate-50 p-4 text-sm">
                <div className="flex justify-between"><dt className="text-slate-500">Total cost (car + expenses)</dt><dd className="tabular-nums">{peso(cost)}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-500">Margin ({form.margin_percent}%)</dt><dd className="tabular-nums text-emerald-700">+ {peso(price - cost)}</dd></div>
                <div className="flex justify-between border-t border-slate-200 pt-1.5 text-base font-extrabold text-slate-900"><dt>Selling price</dt><dd className="tabular-nums">{peso(price)}</dd></div>
              </dl>
            </div>
          </Section>}

          {step === 4 && <Section title="Status">
            {vehicle?.status === 'for_inspection' ? (
              <PublishPanel vehicle={vehicle} media={media} price={price} onPublished={(data) => onSaved(data, false)} />
            ) : locked ? (
              <p className="flex items-center gap-2 text-sm text-slate-600"><StatusBadge kind="vehicle" status={vehicle.status} /> Changes through its reservation or sale.</p>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {[['available', 'Available', 'Shown in the showroom'], ['under_repair', 'In repair', 'Hidden until ready']].map(([key, label, hint]) => (
                  <button key={key} type="button" onClick={() => setForm((f) => ({ ...f, status: key }))}
                    className={`rounded-xl border p-3 text-left ${form.status === key ? 'border-emerald-500 bg-emerald-50 ring-2 ring-emerald-500/20' : 'border-slate-200 hover:border-slate-300'}`}>
                    <span className="block text-sm font-bold text-slate-900">{label}</span>
                    <span className="block text-xs text-slate-500">{hint}</span>
                  </button>
                ))}
              </div>
            )}
          </Section>}

          {step === 4 && vehicle && records && (
            <Section title="History">
              <HistoryPanel records={records} />
            </Section>
          )}
        </div>
      </form>
    </Modal>
  )
}

const MIN_FRAMES = 6 // same as Vehicle::MIN_FRAMES_TO_PUBLISH

/**
 * A car bought through Sell Your Car stays hidden until it passes this checklist:
 * inspected in person, real exterior 360° frames uploaded, price set. Then "Publish to showroom".
 */
function PublishPanel({ vehicle, media, price, onPublished }) {
  const [inspected, setInspected] = useState(false)
  const [busy, setBusy] = useState(false)
  const frames = media.filter((m) => m.type === '360_frame' && !m.is_sample).length
  const checks = [
    [inspected, 'Inspected in person', 'Engine, body, papers and test drive checked at the lot.'],
    [frames >= MIN_FRAMES, `Exterior 360° photos (${frames}/${MIN_FRAMES}+)`, 'Upload them under Photos & 360° frames, then save.'],
    [price > 0, 'Price set', 'Acquisition cost (the accepted offer) plus repairs and margin.'],
  ]
  const ready = checks.every(([ok]) => ok)

  async function publish() {
    setBusy(true)
    try {
      const { data } = await apiClient.post(`/admin/inventory/${vehicle.id}/publish`, { inspected: true }, { loadingText: 'Publishing…', quietErrors: true })
      toast.success('Published. The car is now in the public showroom.')
      onPublished(data)
    } catch (err) {
      toast.error(apiError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3">
      <p className="flex gap-2 rounded-xl bg-sky-50 p-3 text-xs text-sky-900">
        <Info size={14} className="mt-0.5 shrink-0" />
        <span><strong>For inspection:</strong> bought from a seller{vehicle.acquisition_lead_id ? <> (<Link to="/admin/acquisition-leads" className="underline">lead #{vehicle.acquisition_lead_id}</Link>)</> : ''}. Buyers can’t see it until you publish it.</span>
      </p>
      <ul className="space-y-2">
        {checks.map(([ok, label, hint], i) => (
          <li key={label} className={`flex gap-3 rounded-xl border p-3 transition-colors ${ok ? 'border-green-200 bg-green-50/60' : 'border-slate-200'}`}>
            {i === 0 ? (
              <input type="checkbox" checked={inspected} onChange={(e) => setInspected(e.target.checked)} aria-label="Inspected in person" className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <span className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${ok ? 'bg-green-600 text-white' : 'bg-slate-200'}`}>{ok && <Check size={11} strokeWidth={3} />}</span>
            )}
            <span className="text-sm"><span className="block font-semibold text-slate-900">{label}</span><span className="text-xs text-slate-500">{hint}</span></span>
          </li>
        ))}
      </ul>
      <button type="button" onClick={publish} disabled={!ready || busy} className="rdg-btn w-full"><Eye size={16} /> Publish to showroom</button>
      {!ready && <p className="text-center text-xs text-slate-500">Complete the checklist to publish.</p>}
    </div>
  )
}

function Section({ title, children }) {
  return (
    <section>
      <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">{title}</h4>
      {children}
    </section>
  )
}

function MiniBtn({ label, onClick, children }) {
  return <button type="button" title={label} aria-label={label} onClick={onClick} className="rounded bg-white/90 p-1 text-slate-700 hover:bg-white">{children}</button>
}
