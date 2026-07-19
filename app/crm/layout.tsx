import type { Metadata } from 'next'
import { Lora, Poppins } from 'next/font/google'

export const metadata: Metadata = { title: 'CRM · Fatura+' }

const lora = Lora({ subsets: ['latin'], variable: '--font-lora', display: 'swap' })
const poppins = Poppins({ subsets: ['latin'], variable: '--font-poppins', weight: ['300', '400', '500', '600', '700'], display: 'swap' })

export default function CRMLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${lora.variable} ${poppins.variable} min-h-screen bg-gray-50`} style={{ fontFamily: 'var(--font-poppins), sans-serif' }}>
      {children}
    </div>
  )
}
