'use client'

import { useState } from 'react'
import Link from 'next/link'
import { CheckCircle2, ArrowLeft, ShieldCheck } from 'lucide-react'

export default function OnlineApplyPage() {
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reference, setReference] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    const fd = new FormData(e.currentTarget)
    try {
      const res = await fetch('/api/public/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          forename: fd.get('forename'),
          surname: fd.get('surname'),
          contact: fd.get('contact'),
          email: fd.get('email'),
          siaNumber: fd.get('siaNumber'),
          siaType: fd.get('siaType'),
          postcode: fd.get('postcode'),
          address: fd.get('address'),
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Unable to submit application.')
      } else {
        setReference(data.reference)
      }
    } catch {
      setError('Network error while submitting application.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-4 py-10">
      <div className="w-full max-w-xl space-y-5">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
          </Link>
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
            <img src="/logo.png" alt="SiraO" className="w-6 h-6 rounded-md object-cover" />
            SiraO Careers
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="bg-slate-900 px-6 py-5 border-b-2 border-teal-500">
            <div className="flex items-center gap-2.5 text-white">
              <ShieldCheck className="w-5 h-5 text-teal-400" />
              <h1 className="text-lg font-semibold tracking-tight">Security Officer Application</h1>
            </div>
            <p className="text-xs text-slate-300 mt-1">
              Submit your details directly to our HR vetting &amp; recruitment team.
            </p>
          </div>

          {reference ? (
            <div className="p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-teal-50 text-teal-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h2 className="text-base font-semibold text-slate-900">Application Received</h2>
              <p className="text-xs text-slate-600">
                Your reference ID is{' '}
                <strong className="font-mono text-slate-900 bg-slate-100 px-2 py-0.5 rounded">
                  {reference}
                </strong>
                . Our HR team will review your screening details shortly.
              </p>
              <Link href="/" className="erp-btn-primary inline-flex mt-2">
                Return to Portal
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {error && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
                  {error}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700">First Name *</label>
                  <input name="forename" required className="w-full h-10 px-3 text-sm border rounded-lg" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700">Last Name *</label>
                  <input name="surname" required className="w-full h-10 px-3 text-sm border rounded-lg" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700">Mobile / Contact *</label>
                  <input name="contact" required className="w-full h-10 px-3 text-sm font-mono border rounded-lg" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700">Email</label>
                  <input name="email" type="email" className="w-full h-10 px-3 text-sm border rounded-lg" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700">SIA Licence Number</label>
                  <input name="siaNumber" className="w-full h-10 px-3 text-sm font-mono border rounded-lg" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700">Licence Type</label>
                  <select name="siaType" className="w-full h-10 px-3 text-sm bg-white border rounded-lg">
                    <option>Door Supervision</option>
                    <option>Security Guarding</option>
                    <option>CCTV (PSS)</option>
                    <option>Close Protection</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700">Postcode</label>
                  <input name="postcode" className="w-full h-10 px-3 text-sm font-mono border rounded-lg" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700">Address</label>
                  <input name="address" className="w-full h-10 px-3 text-sm border rounded-lg" />
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full h-10 erp-btn-primary text-sm disabled:opacity-60"
              >
                {submitting ? 'Submitting Application...' : 'Submit Application'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
