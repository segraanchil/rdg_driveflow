import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Check, Banknote, StickyNote, ArrowLeft, XCircle, Hourglass, Repeat } from 'lucide-react'
import apiClient, { backendUrl } from '../../api/client'
import PageLoader from '../../components/ui/PageLoader'
import { ProgressSteps } from '../../components/ui/kit'
import { useConfirm } from '../../components/ui/Modal'
import { toast } from '../../lib/toast'
import { peso, apiError } from '../../lib/format'
import PesoInput from '../../components/ui/PesoInput'

const STEPS = [
  ['submitted', 'Submitted'],
  ['under_appraisal', 'Under appraisal'],
  ['offer_made', 'Offer made'],
  ['accepted', 'Accepted'],
]

/** Seller's appraisal tracker ("Track Appraisal Status"), including the dealership's offer. */
export default function AppraisalStatus() {
  const { id } = useParams()
  const [lead, setLead] = useState(null)
  const [confirm, confirmUi] = useConfirm()
  const [countering, setCountering] = useState(false)
  const [counter, setCounter] = useState({ amount: '', note: '' })
  const [counterError, setCounterError] = useState(null)

  async function respond(decision) {
    const ok = await confirm({
      title: decision === 'accept' ? 'Accept this offer?' : 'Decline this offer?',
      message: decision === 'accept' ? `You’re accepting ${peso(lead.offer_amount)}. Our staff will call you to schedule the inspection and hand-over.` : 'We’ll let our appraiser know. You can submit the car again later.',
      confirmLabel: decision === 'accept' ? 'Accept offer' : 'Decline offer',
      tone: decision === 'accept' ? undefined : 'danger',
    })
    if (!ok) return
    const { data } = await apiClient.post(`/seller/acquisition-leads/${id}/respond`, { decision })
    setLead(data)
    toast.success(decision === 'accept' ? 'Offer accepted. We’ll contact you soon.' : 'Offer declined.')
  }

  async function sendCounter(e) {
    e.preventDefault()
    setCounterError(null)
    if (Number(counter.amount) < 10000) return setCounterError('Enter the full amount in pesos, e.g. 450,000.')
    try {
      const { data } = await apiClient.post(`/seller/acquisition-leads/${id}/respond`, { decision: 'counter', counter_amount: counter.amount, counter_note: counter.note || null }, { quietErrors: true, loadingText: 'Sending your counter offer…' })
      setLead(data); setCountering(false)
      toast.success('Counter offer sent. We’ll reply soon.')
    } catch (err) {
      setCounterError(apiError(err, 'Could not send your counter offer.'))
    }
  }

  const [missing, setMissing] = useState(false)
  useEffect(() => {
    apiClient.get(`/seller/acquisition-leads/${id}`).then(({ data }) => setLead(data)).catch(() => setMissing(true))
  }, [id])

  if (missing) {
    return (
      <div className="rdg-card mx-auto max-w-md p-10 text-center">
        <p className="font-bold text-slate-900">We couldn’t find that submission.</p>
        <Link to="/my-leads" className="rdg-btn mt-5">My submissions</Link>
      </div>
    )
  }
  if (!lead) return <PageLoader />

  const specs = lead.vehicle_specs ?? {}
  const declined = lead.status === 'declined'
  const current = STEPS.findIndex(([key]) => key === (lead.status === 'counter_offered' ? 'offer_made' : lead.status))

  return (
    <div className="mx-auto max-w-2xl">
      <Link to="/my-leads" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 hover:underline"><ArrowLeft size={15} /> My submissions</Link>
      <h1 className="mb-1">Appraisal Status</h1>
      <p className="mb-6 text-sm text-slate-500">{specs.year} {specs.make} {specs.model} · {Number(specs.mileage ?? 0).toLocaleString()} km</p>

      <div className="rdg-card p-6">
        {declined ? (
          <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-4 text-slate-600">
            <XCircle className="shrink-0 text-slate-400" /> {lead.closed_by === 'seller' ? 'You declined our offer. You’re welcome to submit the car again any time.' : 'The dealership decided not to acquire this vehicle. Thank you for your submission.'}
          </div>
        ) : (
          <ProgressSteps steps={STEPS} current={current} complete={lead.status === 'accepted'} />
        )}

        {lead.offer_amount && (
          <div className="mt-6 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 p-5 text-white">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-50"><Banknote size={14} /> Our offer</p>
            <p className="text-3xl font-extrabold">₱{Number(lead.offer_amount).toLocaleString()}</p>
            {lead.status === 'offer_made' ? (
              <div className="mt-4 flex flex-wrap gap-2">
                <button onClick={() => respond('accept')} className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-sm font-bold text-slate-900 hover:bg-slate-100"><Check size={16} /> Accept offer</button>
                <button onClick={() => { setCountering((v) => !v); setCounter((c) => ({ ...c, amount: c.amount || String(lead.vehicle_specs?.asking_price ?? '') })) }} className="inline-flex items-center gap-1.5 rounded-lg border border-white/40 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10"><Repeat size={15} /> Counter offer</button>
                <button onClick={() => respond('decline')} className="inline-flex items-center gap-1.5 rounded-lg border border-white/40 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10">Decline</button>
              </div>
            ) : lead.status === 'counter_offered' ? (
              <p className="mt-1 text-sm text-slate-200">Waiting for our reply to your counter offer of ₱{Number(lead.counter_amount).toLocaleString()}.</p>
            ) : (
              <p className="mt-1 text-sm text-slate-200">{lead.status === 'accepted' ? 'You accepted this offer. Our team will contact you for the inspection and hand-over.' : 'Our team will contact you about the next steps.'}</p>
            )}
          </div>
        )}
        {lead.status === 'offer_made' && countering && (
          <form onSubmit={sendCounter} className="mt-4 rounded-xl border border-slate-200 p-4">
            <p className="mb-1 text-sm font-bold text-slate-900">Ask for another price</p>
            <p className="mb-3 text-xs text-slate-500">Tell us the price you would accept. Our staff will accept it, send a new offer, or let you know if they can’t.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block"><span className="rdg-label is-required">Your price</span><PesoInput required min={10000} max={100000000} value={counter.amount} onChange={(v) => setCounter((c) => ({ ...c, amount: v }))} placeholder="450,000" /></label>
              <label className="block"><span className="rdg-label">Note (optional)</span><textarea rows={2} maxLength={500} value={counter.note} onChange={(e) => setCounter((c) => ({ ...c, note: e.target.value }))} className="w-full text-sm" placeholder="e.g. New tires were just installed." /></label>
            </div>
            {counterError && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{counterError}</p>}
            <div className="mt-3 flex gap-2"><button className="rdg-btn px-4 py-2 text-sm">Send counter offer</button><button type="button" onClick={() => setCountering(false)} className="rdg-btn-ghost px-4 py-2 text-sm">Cancel</button></div>
          </form>
        )}
        {lead.status === 'counter_offered' && (
          <div className="mt-4 flex gap-3 rounded-xl bg-violet-50 p-4 text-sm text-violet-900">
            <Hourglass size={18} className="mt-0.5 shrink-0" />
            <div><p className="font-bold">You asked for ₱{Number(lead.counter_amount).toLocaleString()}</p><p>Our offer was ₱{Number(lead.offer_amount).toLocaleString()}.{lead.counter_note ? ` Your note: “${lead.counter_note}”` : ''} We’ll email you when we reply.</p></div>
          </div>
        )}
        {lead.admin_notes && (
          <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
            <p className="mb-1 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-400"><StickyNote size={13} /> Notes from our appraiser</p>
            {lead.admin_notes}
          </div>
        )}

        {(lead.photos_path ?? []).length > 0 && (
          <div className="mt-6">
            <p className="rdg-label">Your photos</p>
            <div className="grid grid-cols-4 gap-2">
              {lead.photos_path.map((p, i) => (
                <figure key={p} className="min-w-0">
                  <img src={backendUrl(`/storage/${p}`)} alt={lead.photo_labels?.[i] ?? ''} loading="lazy" className="aspect-square w-full rounded-lg object-cover" />
                  {lead.photo_labels?.[i] && <figcaption className="mt-0.5 truncate text-[11px] text-slate-500">{lead.photo_labels[i]}</figcaption>}
                </figure>
              ))}
            </div>
          </div>
        )}
      </div>
      {confirmUi}
    </div>
  )
}
