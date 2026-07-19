'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export default function AuthCallbackPage() {
  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    const handle = async () => {
      const query = new URLSearchParams(window.location.search)
      const hash = window.location.hash
      const next = query.get('next') ?? '/caixa'

      // PKCE flow: code em query param
      const code = query.get('code')
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code)
        if (!error) {
          router.replace(next)
          return
        }
      }

      // Implicit flow: tokens no hash
      if (hash) {
        const params = new URLSearchParams(hash.slice(1))
        const accessToken = params.get('access_token')
        const refreshToken = params.get('refresh_token')
        const error = params.get('error')
        const errorCode = params.get('error_code')

        if (error) {
          if (errorCode === 'otp_expired') {
            router.replace('/login?erro=link_expirado')
          } else {
            router.replace('/login?erro=link_invalido')
          }
          return
        }

        if (accessToken && refreshToken) {
          const { error: sessionError } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          })
          if (!sessionError) {
            router.replace(next)
            return
          }
        }
      }

      router.replace('/login?erro=link_invalido')
    }

    handle()
  }, [])

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4" style={{ backgroundColor: '#EFE9DC' }}>
      <span className="font-serif italic font-bold text-2xl" style={{ color: '#21201C' }}>
        Fatura<span style={{ color: '#A47C2B' }}>+</span>
      </span>
      <p className="text-sm" style={{ color: '#6B6558' }}>A validar o teu acesso...</p>
    </div>
  )
}
