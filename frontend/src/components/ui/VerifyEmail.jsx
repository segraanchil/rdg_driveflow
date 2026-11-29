import { useEffect, useState } from 'react'
import { AlertCircle, BadgeCheck, MailCheck, RefreshCw, Send } from 'lucide-react'
import apiClient from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { toast } from '../../lib/toast'

const WAIT = 60 // seconds before "Send again"

/**
 * Email status for buyers and sellers. Unverified: a button that emails a new verification link,
 * then a countdown before it can be sent again and an "I've clicked the link" check.
 * `compact` is the small chip-style version (My Garage header); otherwise a full-width banner.
 */
export default function VerifyEmail({ compact = false }) {
  const { user, refreshUser } = useAuth()
  const [sentTo, setSentTo] = useState(null)
  const [wait, setWait] = useState(0)

  useEffect(() => {
    if (wait <= 0) return undefined
    const id = setTimeout(() => setWait((w) => w - 1), 1000)
    return () => clearTimeout(id)
  }, [wait])

  if (!user || !['buyer', 'seller'].includes(user.role)) return null

  if (user.email_verified_at) {
    return <span className="rdg-chip bg-emerald-50 text-emerald-700"><BadgeCheck size={13} /> Email verified</span>
  }

  async function send() {
    try {
      const { data } = await apiClient.post('/auth/verify-email/resend', null, { loadingText: 'Sending the email…', quietErrors: true })
      if (data.verified) {
        await refreshUser()
        toast.success('Your email is already verified.')
        return
      }
      setSentTo(user.email)
      setWait(WAIT)
      toast.success('Verification email sent. Check your inbox.')
    } catch (e) {
      toast.error(e.response?.status === 429 ? 'You’ve asked for a few emails already. Please wait 10 minutes, then try again.' : (e.response?.data?.message ?? 'We couldn’t send the email. Please try again.'))
    }
  }

  async function check() {
    const { data } = await apiClient.get('/auth/me', { silent: true })
    if (data.user?.email_verified_at) {
      await refreshUser()
      toast.success('Email verified. Thank you!')
    } else {
      toast.info('Not verified yet. Open the link in the email first (check spam too).')
    }
  }

  const sendButton = (
    <button type="button" onClick={send} disabled={wait > 0} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-black disabled:cursor-not-allowed disabled:bg-slate-300">
      <Send size={13} /> {wait > 0 ? `Send again in ${wait}s` : sentTo ? 'Send again' : 'Verify my email'}
    </button>
  )

  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className="rdg-chip bg-amber-50 text-amber-700"><AlertCircle size={13} /> Email not verified yet</span>
        {sendButton}
        {sentTo && (
          <button type="button" onClick={check} className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 underline-offset-2 hover:text-slate-900 hover:underline">
            <RefreshCw size={12} /> I clicked the link
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700"><MailCheck size={20} /></span>
      {/* The text keeps at least 14rem; on phones the buttons drop below it instead of squeezing it */}
      <div className="min-w-0 flex-1 basis-56">
        <p className="font-bold text-slate-900">Verify your email</p>
        <p className="text-sm text-slate-600">
          {sentTo
            ? <>We sent a link to <strong>{sentTo}</strong>. Open it within 1 hour (check spam too), then come back here.</>
            : <>Confirm <strong>{user.email}</strong> so we can send you updates about your reservations and documents.</>}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2 max-sm:w-full max-sm:pl-[3.25rem] max-sm:justify-start">
        {sentTo && (
          <button type="button" onClick={check} className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:underline">
            <RefreshCw size={12} /> I clicked the link
          </button>
        )}
        {sendButton}
      </div>
    </div>
  )
}
