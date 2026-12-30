'use client'

import { useState } from 'react'
import { Lock, User, AlertCircle, HardDrive } from 'lucide-react'

export interface ClientAuthUser {
  id: string
  username: string
  email: string
  fullName: string
  role: string
  permissions: string[]
  branchId: string | null
  branchName: string | null
}

interface LoginScreenProps {
  onSuccess: (user: ClientAuthUser) => void
}

export default function LoginScreen({ onSuccess }: LoginScreenProps) {
  const [username, setUsername] = useState('admin')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Unable to sign in.')
      } else {
        onSuccess(data.user)
      }
    } catch {
      setError('Cannot reach local ERP server. Please retry.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center space-y-2.5">
          <div className="w-11 h-11 rounded-xl bg-slate-900 flex items-center justify-center shadow-sm">
            <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none">
              <path
                d="M12 3L4 6.5V12.5C4 16.9 7.4 20.6 12 22C16.6 20.6 20 16.9 20 12.5V6.5L12 3Z"
                stroke="#F8FAFC"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path
                d="M9 12.2L11.1 14.3L15.3 9.8"
                stroke="#2DD4BF"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              SiraO Security ERP
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Sign in to your local operations workspace
            </p>
          </div>
        </div>

        {/* Login Card */}
        <form onSubmit={handleSubmit} className="erp-card p-6 sm:p-7 space-y-5">
          {error && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200/80 text-red-700 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700" htmlFor="username">
                Username or Email
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  autoComplete="username"
                  placeholder="admin"
                  className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700" htmlFor="password">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-10 erp-btn-primary text-sm disabled:opacity-60"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        {/* Offline Storage Indicator */}
        <div className="flex items-center justify-center gap-2 text-xs text-slate-400">
          <HardDrive className="w-3.5 h-3.5 text-teal-600" />
          <span>Offline Desktop Mode &middot; Local SQLite Database</span>
        </div>
      </div>
    </div>
  )
}
