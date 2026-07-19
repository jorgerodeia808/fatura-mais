import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const pathname = request.nextUrl.pathname
  const publicPaths = ['/login', '/registo', '/auth/callback', '/auth/relay', '/recuperar-password', '/privacidade', '/termos']
  const isPublic = publicPaths.some((p) => pathname.startsWith(p))

  const ADMIN_EMAILS = (process.env.ADMIN_EMAILS ?? 'jorgerodeia808@gmail.com')
    .split(',').map((e) => e.trim().toLowerCase())
  const isAdminUser = !!user?.email && ADMIN_EMAILS.includes(user.email.toLowerCase())

  // Não autenticado a tentar aceder a rota protegida → login
  if (!user && !isPublic) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  // Autenticado a tentar aceder a login/registo → destino certo
  if (user && (pathname.startsWith('/login') || pathname.startsWith('/registo'))) {
    const url = request.nextUrl.clone()
    url.search = ''
    url.pathname = isAdminUser ? '/admin' : '/caixa'
    return NextResponse.redirect(url)
  }

  // Área de admin — só emails na allowlist
  if (pathname.startsWith('/admin') && !isAdminUser) {
    const url = request.nextUrl.clone()
    url.pathname = '/caixa'
    return NextResponse.redirect(url)
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
