export const dynamic = 'force-dynamic'

import { createAdminClient } from '@/lib/supabase/admin'
import LogoutButton from '@/components/LogoutButton'

const INK = '#21201C'
const GOLD = '#A47C2B'
const PAPER = '#EFE9DC'
const PAPER_CARD = '#F7F3E9'
const RULE = '#C9C0AC'
const GREEN = '#3B6E4E'
const RED = '#9C3B2E'

interface Totais {
  count: number
  totalIn: number
  totalOut: number
}

function formatEUR(n: number) {
  return n.toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '€'
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export default async function AdminPage() {
  const admin = createAdminClient()

  const [{ data: usersData }, { data: movimentos }] = await Promise.all([
    admin.auth.admin.listUsers({ perPage: 1000 }),
    admin.from('movimentos').select('user_id, tipo, valor'),
  ])

  const totaisPorUser = new Map<string, Totais>()
  for (const m of movimentos ?? []) {
    const t = totaisPorUser.get(m.user_id) ?? { count: 0, totalIn: 0, totalOut: 0 }
    t.count += 1
    if (m.tipo === 'in') t.totalIn += Number(m.valor)
    else t.totalOut += Number(m.valor)
    totaisPorUser.set(m.user_id, t)
  }

  const users = (usersData?.users ?? []).sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  )

  const totalUtilizadores = users.length
  const totalRegistos = movimentos?.length ?? 0

  return (
    <div style={{ minHeight: '100vh', background: PAPER, color: INK, fontFamily: "'IBM Plex Mono', monospace" }}>
      <div style={{ maxWidth: 960, margin: '0 auto', padding: '16px 20px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
        <span style={{ color: '#6B6558' }}>Painel admin</span>
        <div style={{ display: 'flex', gap: 16 }}>
          <a href="/caixa" style={{ color: GOLD, fontWeight: 600, textDecoration: 'none' }}>O meu livro de caixa</a>
          <LogoutButton style={{ background: 'none', border: 'none', color: GOLD, fontFamily: "'IBM Plex Mono', monospace", fontSize: 12, fontWeight: 600, cursor: 'pointer', padding: 0 }} />
        </div>
      </div>

      <div style={{ maxWidth: 960, margin: '0 auto', padding: '24px 20px 90px' }}>
        <header style={{ textAlign: 'center', marginBottom: 32 }}>
          <span style={{ fontSize: 11, letterSpacing: 3, textTransform: 'uppercase', color: GOLD, fontWeight: 600 }}>Fatura+</span>
          <h1 style={{ fontFamily: "Georgia, serif", fontSize: 28, fontWeight: 600, margin: '4px 0 0' }}>Utilizadores</h1>
        </header>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 0, marginBottom: 24, border: `1.5px solid ${INK}`, borderRadius: 2 }}>
          <div style={{ background: PAPER_CARD, padding: '16px 12px', textAlign: 'center', borderRight: `1px dashed ${RULE}` }}>
            <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: 1.2, color: '#6B6558', marginBottom: 8 }}>Utilizadores</div>
            <div style={{ fontSize: 19, fontWeight: 600 }}>{totalUtilizadores}</div>
          </div>
          <div style={{ background: PAPER_CARD, padding: '16px 12px', textAlign: 'center' }}>
            <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: 1.2, color: '#6B6558', marginBottom: 8 }}>Registos totais</div>
            <div style={{ fontSize: 19, fontWeight: 600 }}>{totalRegistos}</div>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 14, paddingBottom: 8, borderBottom: `2px solid ${INK}` }}>
          <h2 style={{ fontFamily: 'Georgia, serif', fontWeight: 600, fontSize: 18, margin: 0 }}>Todos os utilizadores</h2>
          <a
            href="/api/admin/export"
            style={{
              padding: '8px 14px', borderRadius: 2, border: `1.5px solid ${GREEN}`, background: '#E3EBE2',
              color: GREEN, fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: 600,
              textDecoration: 'none',
            }}
          >
            Exportar tudo (Excel)
          </a>
        </div>

        {users.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '44px 20px', color: '#6B6558', fontSize: 13, border: `1px dashed ${RULE}`, fontStyle: 'italic' }}>
            Ainda não há utilizadores registados.
          </div>
        ) : (
          <div>
            {users.map((u) => {
              const t = totaisPorUser.get(u.id) ?? { count: 0, totalIn: 0, totalOut: 0 }
              const saldo = t.totalIn - t.totalOut
              return (
                <div key={u.id} style={{ background: PAPER_CARD, borderBottom: `1px dashed ${RULE}`, padding: '13px 4px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 600 }}>{u.email}</div>
                    <div style={{ fontSize: 11, color: '#6B6558' }}>
                      registado em {formatDate(u.created_at)} · {t.count} registo{t.count !== 1 ? 's' : ''}
                    </div>
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: saldo >= 0 ? GREEN : RED }}>
                    {formatEUR(saldo)}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
