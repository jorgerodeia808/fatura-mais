import type { Metadata, Viewport } from 'next'
import { Inter, Noto_Serif } from 'next/font/google'
import { Analytics } from '@vercel/analytics/react'
import CookieBanner from '@/components/CookieBanner'
import './globals.css'

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
})

const notoSerif = Noto_Serif({
  subsets: ['latin'],
  variable: '--font-noto-serif',
  weight: ['400', '600', '700'],
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'Fatura+ · Livro de Caixa',
  description: 'Controlo financeiro simples — entradas, saídas e histórico.',
  manifest: '/manifest.json',
  icons: {
    icon: '/icons/icon.svg',
    apple: '/icons/icon-192.png',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Fatura+',
  },
  openGraph: {
    title: 'Fatura+ · Livro de Caixa',
    description: 'Controlo financeiro simples — entradas, saídas e histórico.',
    url: 'https://fatura-mais.pt',
    siteName: 'Fatura+',
    locale: 'pt_PT',
    type: 'website',
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: '#21201C',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="pt" className={`${inter.variable} ${notoSerif.variable}`}>
      <body className="min-h-screen antialiased">
        {children}
        <Analytics />
        <CookieBanner />
      </body>
    </html>
  )
}
