'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

const INK = '#21201C'
const GOLD = '#A47C2B'
const PAPER = '#EFE9DC'
const PAPER_CARD = '#F7F3E9'
const RULE = '#C9C0AC'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const erro = params.get('erro')
    if (erro === 'link_expirado') setNotice('O link expirou. Pede um novo email de confirmação.')
    else if (erro === 'link_invalido') setNotice('O link é inválido. Tenta novamente.')
    else if (erro === 'sem_acesso') setNotice('Não tens acesso. Contacta o administrador.')
  }, [])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    const { error } = await supabase.auth.signInWithPassword({ email, password })

    if (error) {
      if (error.message.toLowerCase().includes('email not confirmed')) {
        setError('Email não confirmado. Verifica a tua caixa de entrada.')
      } else if (error.message.toLowerCase().includes('invalid') || error.message.toLowerCase().includes('credentials')) {
        setError('Email ou password incorretos.')
      } else {
        setError(`Erro: ${error.message}`)
      }
      setLoading(false)
      return
    }

    router.push('/caixa')
    router.refresh()
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-6 py-12" style={{ backgroundColor: PAPER }}>
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <span className="font-serif italic font-bold text-3xl" style={{ color: INK, fontFamily: 'Georgia, serif' }}>
            Fatura<span style={{ color: GOLD }}>+</span>
          </span>
          <p className="text-sm mt-2" style={{ color: '#6B6558' }}>Entra para veres o teu livro de caixa</p>
        </div>

        <div className="rounded p-6" style={{ backgroundColor: PAPER_CARD, border: `1.5px solid ${INK}` }}>
          {notice && (
            <div className="text-sm px-4 py-3 rounded mb-4" style={{ backgroundColor: '#F1E2DD', color: '#9C3B2E', border: '1px solid #9C3B2E' }}>
              {notice}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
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
                placeholder="••••••••"
                required
                autoComplete="current-password"
              />
              <div className="text-right mt-1.5">
                <Link href="/recuperar-password" className="text-xs hover:opacity-80" style={{ color: GOLD }}>
                  Esqueceste a password?
                </Link>
              </div>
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
              {loading ? 'A entrar...' : 'Entrar'}
            </button>
          </form>

          <p className="text-center text-sm mt-6" style={{ color: '#6B6558' }}>
            Ainda não tens conta?{' '}
            <Link href="/registo" className="font-semibold hover:opacity-80" style={{ color: GOLD }}>
              Criar conta
            </Link>
          </p>
        </div>

        <p className="text-center text-xs mt-8" style={{ color: '#6B6558' }}>
          © 2026 Fatura+ ·{' '}
          <Link href="/privacidade" className="hover:opacity-80">Privacidade</Link>
          {' '}·{' '}
          <Link href="/termos" className="hover:opacity-80">Termos</Link>
        </p>
      </div>
    </div>
  )
}
