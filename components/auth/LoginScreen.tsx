'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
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

const TELEMETRY_NODES = [
  { top: '14%', left: '12%', delay: '0s', duration: '6.5s', size: 'w-2 h-2', color: 'bg-teal-500' },
  { top: '26%', left: '84%', delay: '1.2s', duration: '7.2s', size: 'w-2.5 h-2.5', color: 'bg-sky-500' },
  { top: '72%', left: '16%', delay: '2.4s', duration: '6.8s', size: 'w-2 h-2', color: 'bg-indigo-400' },
  { top: '80%', left: '82%', delay: '0.8s', duration: '7.6s', size: 'w-2 h-2', color: 'bg-teal-400' },
  { top: '44%', left: '8%', delay: '3.1s', duration: '8s', size: 'w-1.5 h-1.5', color: 'bg-teal-600' },
  { top: '56%', left: '91%', delay: '1.9s', duration: '6.2s', size: 'w-1.5 h-1.5', color: 'bg-sky-400' },
  { top: '18%', left: '54%', delay: '2.7s', duration: '7.4s', size: 'w-1.5 h-1.5', color: 'bg-teal-500' },
  { top: '88%', left: '46%', delay: '0.4s', duration: '6.9s', size: 'w-2 h-2', color: 'bg-sky-500' },
]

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
    <div className="relative min-h-screen overflow-hidden bg-[#F8FAFC] flex flex-col items-center justify-center p-4">
      {/* ANIMATED SECURITY OPERATIONS BACKDROP */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        {/* Subtle Architectural Grid */}
        <div
          className="absolute inset-0 opacity-[0.45]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(148, 163, 184, 0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.16) 1px, transparent 1px)',
            backgroundSize: '44px 44px',
            maskImage: 'radial-gradient(ellipse 75% 70% at 50% 50%, #000 45%, transparent 100%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 75% 70% at 50% 50%, #000 45%, transparent 100%)',
          }}
        />

        {/* Drifting Ambient Gradient Orbs */}
        <div
          className="login-orb-a absolute -top-28 -left-24 w-[30rem] h-[30rem] rounded-full blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(20, 184, 166, 0.22) 0%, rgba(15, 118, 110, 0.06) 55%, transparent 75%)',
          }}
        />
        <div
          className="login-orb-b absolute -bottom-32 -right-24 w-[34rem] h-[34rem] rounded-full blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(56, 189, 248, 0.2) 0%, rgba(99, 102, 241, 0.08) 55%, transparent 75%)',
          }}
        />
        <div
          className="login-orb-a absolute top-1/3 right-1/4 w-[22rem] h-[22rem] rounded-full blur-3xl"
          style={{
            animationDelay: '-7s',
            background:
              'radial-gradient(circle, rgba(15, 118, 110, 0.12) 0%, rgba(45, 212, 191, 0.04) 60%, transparent 78%)',
          }}
        />

        {/* Centered Security Radar & Concentric Pulse Rings */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[44rem] h-[44rem] flex items-center justify-center">
          {/* Static concentric guide rings */}
          <div className="absolute w-[24rem] h-[24rem] rounded-full border border-teal-600/10" />
          <div className="absolute w-[34rem] h-[34rem] rounded-full border border-slate-400/15 border-dashed" />
          <div className="absolute w-[44rem] h-[44rem] rounded-full border border-slate-400/10" />

          {/* Expanding pulse rings */}
          <div className="login-pulse-ring absolute w-[26rem] h-[26rem] rounded-full border border-teal-500/25" />
          <div
            className="login-pulse-ring absolute w-[26rem] h-[26rem] rounded-full border border-sky-500/20"
            style={{ animationDelay: '2.75s' }}
          />

          {/* Slow rotating radar sweep */}
          <div
            className="login-radar-spin absolute w-[34rem] h-[34rem] rounded-full opacity-35"
            style={{
              background:
                'conic-gradient(from 0deg, transparent 0deg, transparent 290deg, rgba(20, 184, 166, 0.22) 355deg, rgba(15, 118, 110, 0.35) 360deg)',
              maskImage: 'radial-gradient(circle, transparent 18%, black 19%, black 100%)',
              WebkitMaskImage: 'radial-gradient(circle, transparent 18%, black 19%, black 100%)',
            }}
          />
        </div>

        {/* Soft Vertical Telemetry Scan Line */}
        <div
          className="login-scan-line absolute inset-x-0 top-0 h-px"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, rgba(20, 184, 166, 0.35) 50%, transparent 100%)',
          }}
        />

        {/* Floating Live Site Telemetry Beacons */}
        {TELEMETRY_NODES.map((node, i) => (
          <div
            key={i}
            className="login-node-float absolute flex items-center justify-center"
            style={{
              top: node.top,
              left: node.left,
              animationDelay: node.delay,
              animationDuration: node.duration,
            }}
          >
            <span className={`${node.size} rounded-full ${node.color} shadow-sm`} />
            <span
              className={`absolute w-5 h-5 rounded-full ${node.color} opacity-20 blur-[2px]`}
            />
          </div>
        ))}
      </div>

      {/* FOREGROUND LOGIN CONTENT */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
        className="relative z-10 w-full max-w-md space-y-6"
      >
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center space-y-2.5">
          <img
            src="/logo.png"
            alt="SiraO Security ERP"
            className="w-14 h-14 rounded-2xl object-cover shadow-lg shadow-slate-900/20 ring-4 ring-white/85"
          />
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
        <form
          onSubmit={handleSubmit}
          className="bg-white/85 backdrop-blur-md border border-slate-200/90 rounded-2xl shadow-xl shadow-slate-900/5 p-6 sm:p-7 space-y-5"
        >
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
                  className="w-full h-10 pl-9 pr-3 text-sm bg-white/90 border border-slate-300 rounded-lg"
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
                  className="w-full h-10 pl-9 pr-3 text-sm bg-white/90 border border-slate-300 rounded-lg"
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
        <div className="flex flex-col items-center gap-2 text-xs text-slate-500">
          <a
            href="/apply"
            className="font-medium text-teal-700 hover:text-teal-900 hover:underline"
          >
            Looking for a role? Submit an Online Application →
          </a>
          <div className="flex items-center gap-2">
            <HardDrive className="w-3.5 h-3.5 text-teal-600" />
            <span>Offline Desktop Mode &middot; Local SQLite Database</span>
          </div>
        </div>
      </motion.div>
    </div>
  )
}
