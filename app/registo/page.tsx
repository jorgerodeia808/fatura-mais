'use client'

import { useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

const INK = '#21201C'
const GOLD = '#A47C2B'
const PAPER = '#EFE9DC'
const PAPER_CARD = '#F7F3E9'
const RULE = '#C9C0AC'

export default function RegistoPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmar, setConfirmar] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const supabase = createClient()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (password.length < 6) {
      setError('A password tem de ter pelo menos 6 caracteres.')
      return
    }
    if (password !== confirmar) {
      setError('As passwords não coincidem.')
      return
    }

    setLoading(true)
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    })

    if (error) {
      if (error.message.toLowerCase().includes('already registered') || error.message.toLowerCase().includes('already exists')) {
        setError('Já existe uma conta com este email. Tenta entrar.')
      } else {
        setError(`Erro: ${error.message}`)
      }
      setLoading(false)
      return
    }

    setSuccess(true)
    setLoading(false)
  }

  if (success) {
    return (
      <div className="flex min-h-screen items-center justify-center px-6 py-12" style={{ backgroundColor: PAPER }}>
        <div className="w-full max-w-sm text-center rounded p-8" style={{ backgroundColor: PAPER_CARD, border: `1.5px solid ${INK}` }}>
          <h2 className="font-semibold text-lg mb-2" style={{ color: INK }}>Confirma o teu email</h2>
          <p className="text-sm" style={{ color: '#6B6558' }}>
            Enviámos um link de confirmação para <strong>{email}</strong>. Clica no link para ativares a conta.
          </p>
          <Link href="/login" className="inline-block mt-6 text-sm font-semibold hover:opacity-80" style={{ color: GOLD }}>
            Voltar ao login
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-6 py-12" style={{ backgroundColor: PAPER }}>
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <span className="font-serif italic font-bold text-3xl" style={{ color: INK, fontFamily: 'Georgia, serif' }}>
            Fatura<span style={{ color: GOLD }}>+</span>
          </span>
          <p className="text-sm mt-2" style={{ color: '#6B6558' }}>Cria a tua conta gratuita</p>
        </div>

        <div className="rounded p-6" style={{ backgroundColor: PAPER_CARD, border: `1.5px solid ${INK}` }}>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs uppercase tracking-wide mb-1.5" style={{ color: '#6B6558' }}>Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2.5 rounded text-sm outline-none"
                style={{ border: `1px solid ${RULE}`, backgroundColor: PAPER, color: INK }}
                placeholder="o.teu@email.com"
                required
                autoComplete="email"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wide mb-1.5" style={{ color: '#6B6558' }}>Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2.5 rounded text-sm outline-none"
                style={{ border: `1px solid ${RULE}`, backgroundColor: PAPER, color: INK }}
                placeholder="mínimo 6 caracteres"
                required
                autoComplete="new-password"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wide mb-1.5" style={{ color: '#6B6558' }}>Confirmar password</label>
              <input
                type="password"
                value={confirmar}
                onChange={(e) => setConfirmar(e.target.value)}
                className="w-full px-3 py-2.5 rounded text-sm outline-none"
                style={{ border: `1px solid ${RULE}`, backgroundColor: PAPER, color: INK }}
                placeholder="••••••••"
                required
                autoComplete="new-password"
              />
            </div>

            {error && (
              <div className="text-sm px-4 py-3 rounded" style={{ backgroundColor: '#F1E2DD', color: '#9C3B2E', border: '1px solid #9C3B2E' }}>
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded font-semibold text-sm uppercase tracking-wide transition-all disabled:opacity-60"
              style={{ backgroundColor: INK, color: PAPER }}
            >
              {loading ? 'A criar conta...' : 'Criar conta'}
            </button>
          </form>

          <p className="text-center text-sm mt-6" style={{ color: '#6B6558' }}>
            Já tens conta?{' '}
            <Link href="/login" className="font-semibold hover:opacity-80" style={{ color: GOLD }}>
              Entrar
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
