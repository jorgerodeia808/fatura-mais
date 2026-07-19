'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { CRMCliente, CRMEmpresaMes, CRMPessoalMes, CRMEmpresaClientesMes, CRMPessoalCredito, CRMPessoalCartao } from '../types'
import { MESES, fmtEuro, fmtPct, PRIMARY, GOLD } from '../types'

interface Props {
  empresa: CRMCliente
  pessoal: CRMCliente
}

function KpiCard({ label, value, sub, color }: { label: string; value: string; sub?: string; color?: string }) {
  return (
    <div className="bg-white border border-gray-100 rounded-xl p-4">
      <p className="text-xs text-gray-400 font-medium mb-1">{label}</p>
      <p className="text-lg font-bold" style={{ color: color ?? '#111827' }}>{value}</p>
      {sub && <p className="text-[11px] text-gray-400 mt-0.5">{sub}</p>}
    </div>
  )
}

export default function CombinedTab({ empresa, pessoal }: Props) {
  const supabase = createClient()
  const [loading, setLoading] = useState(true)

  const [empMeses, setEmpMeses] = useState<CRMEmpresaMes[]>([])
  const [pesMeses, setPesMeses] = useState<CRMPessoalMes[]>([])
  const [cliMes, setCliMes] = useState<CRMEmpresaClientesMes[]>([])
  const [creditos, setCreditos] = useState<CRMPessoalCredito[]>([])
  const [cartoes, setCartoes] = useState<CRMPessoalCartao[]>([])

  useEffect(() => {
    Promise.all([
      supabase.from('crm_empresa_meses').select('*').eq('cliente_id', empresa.id).order('ano', { ascending: false }).order('mes', { ascending: false }).limit(12),
      supabase.from('crm_pessoal_meses').select('*').eq('cliente_id', pessoal.id).order('ano', { ascending: false }).order('mes', { ascending: false }).limit(12),
      supabase.from('crm_empresa_clientes_mes').select('*').eq('cliente_id', empresa.id).order('ano', { ascending: false }).order('mes', { ascending: false }).limit(6),
      supabase.from('crm_pessoal_creditos').select('*').eq('cliente_id', pessoal.id).eq('estado', 'ativo'),
      supabase.from('crm_pessoal_cartoes').select('*').eq('cliente_id', pessoal.id).eq('ativo', true),
    ]).then(([em, pm, cm, cr, ca]) => {
      setEmpMeses(em.data ?? [])
      setPesMeses(pm.data ?? [])
      setCliMes(cm.data ?? [])
      setCreditos(cr.data ?? [])
      setCartoes(ca.data ?? [])
      setLoading(false)
    })
  }, [empresa.id, pessoal.id])

  if (loading) return <div className="text-sm text-gray-400 py-8 text-center">A carregar...</div>

  const empRecente = empMeses[0] ?? null
  const pesRecente = pesMeses[0] ?? null

  // Business contribution to personal: how much of personal income comes from business
  const rendimentoPessoal = pesRecente?.receita ?? 0
  const lucroEmpresa = empRecente ? empRecente.receita - empRecente.despesas : 0
  const contribPct = rendimentoPessoal > 0 && lucroEmpresa > 0
    ? Math.min((lucroEmpresa / rendimentoPessoal) * 100, 100) : 0

  // Personal committed expenses
  const prestacoesMensais = creditos.reduce((s, c) => s + c.prestacao_mensal, 0)
  const jurosMensaisCartoes = cartoes.reduce((s, c) => s + (c.saldo_usado * c.taxa_juros / 100 / 12), 0)
  const totalComprometido = prestacoesMensais + jurosMensaisCartoes
  const pctComprometido = rendimentoPessoal > 0 ? (totalComprometido / rendimentoPessoal) * 100 : 0
  const saldoLivre = rendimentoPessoal - totalComprometido - (pesRecente?.despesas ?? 0)

  // Salary sufficiency: does business generate enough to cover personal commitments?
  const salarySufficiency = lucroEmpresa > 0 ? ((lucroEmpresa - totalComprometido) / lucroEmpresa) * 100 : null

  // Combined months for evolution table
  const monthKeys = Array.from(new Set([
    ...empMeses.map(m => `${m.ano}-${String(m.mes).padStart(2, '0')}`),
    ...pesMeses.map(m => `${m.ano}-${String(m.mes).padStart(2, '0')}`),
  ])).sort((a, b) => b.localeCompare(a)).slice(0, 6)

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center gap-2">
        <span className="material-symbols-outlined text-[18px]" style={{ color: GOLD }}>hub</span>
        <div>
          <p className="text-sm font-semibold text-gray-800">Vista combinada</p>
          <p className="text-xs text-gray-400">{empresa.nome} · {pessoal.nome}</p>
        </div>
      </div>

      {/* Alerts */}
      {pctComprometido > 50 && (
        <div className="flex items-start gap-2 px-3 py-2 rounded-lg text-sm bg-amber-50 text-amber-700 border border-amber-100">
          <span className="material-symbols-outlined text-[16px] mt-0.5 flex-shrink-0">info</span>
          <span>{fmtPct(pctComprometido)} do rendimento pessoal está comprometido com créditos e cartões.</span>
        </div>
      )}
      {saldoLivre < 0 && (
        <div className="flex items-start gap-2 px-3 py-2 rounded-lg text-sm bg-red-50 text-red-700 border border-red-100">
          <span className="material-symbols-outlined text-[16px] mt-0.5 flex-shrink-0">warning</span>
          <span>Saldo livre negativo ({fmtEuro(saldoLivre)}) — receita pessoal insuficiente para cobrir compromissos e despesas.</span>
        </div>
      )}

      {/* KPIs combinados */}
      {(empRecente || pesRecente) ? (
        <>
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Snapshot do mês mais recente</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {empRecente && (
                <KpiCard
                  label="Receita negócio"
                  value={fmtEuro(empRecente.receita)}
                  color={PRIMARY}
                  sub={`Lucro: ${fmtEuro(lucroEmpresa)}`}
                />
              )}
              {pesRecente && (
                <KpiCard
                  label="Rendimento pessoal"
                  value={fmtEuro(rendimentoPessoal)}
                  sub={`Despesas: ${fmtEuro(pesRecente.despesas)}`}
                />
              )}
              {contribPct > 0 && (
                <KpiCard
                  label="Contribuição negócio"
                  value={fmtPct(contribPct)}
                  color={contribPct >= 50 ? '#059669' : '#d97706'}
                  sub="do rendimento pessoal"
                />
              )}
              <KpiCard
                label="Comprometido (créditos)"
                value={fmtEuro(totalComprometido)}
                color={pctComprometido > 50 ? '#dc2626' : '#d97706'}
                sub={`${fmtPct(pctComprometido)} do rendimento`}
              />
              <KpiCard
                label="Saldo livre estimado"
                value={fmtEuro(saldoLivre)}
                color={saldoLivre >= 0 ? '#059669' : '#dc2626'}
              />
              {salarySufficiency !== null && (
                <KpiCard
                  label="Folga após compromissos"
                  value={fmtPct(Math.max(0, salarySufficiency))}
                  color={salarySufficiency >= 30 ? '#059669' : salarySufficiency >= 0 ? '#d97706' : '#dc2626'}
                  sub="do lucro do negócio"
                />
              )}
            </div>
          </div>

          {/* Evolução combinada */}
          {monthKeys.length > 1 && (
            <div className="bg-white border border-gray-100 rounded-xl p-4">
              <p className="text-xs font-semibold text-gray-500 mb-3 uppercase tracking-wide">Evolução combinada</p>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-gray-400 border-b border-gray-50">
                      <th className="text-left pb-2 font-medium">Mês</th>
                      <th className="text-right pb-2 font-medium">Rec. negócio</th>
                      <th className="text-right pb-2 font-medium">Lucro</th>
                      <th className="text-right pb-2 font-medium">Rend. pessoal</th>
                      <th className="text-right pb-2 font-medium">Desp. pessoal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {monthKeys.map((k, idx) => {
                      const [ano, mes] = k.split('-')
                      const em = empMeses.find(m => m.ano === parseInt(ano) && m.mes === parseInt(mes))
                      const pm = pesMeses.find(m => m.ano === parseInt(ano) && m.mes === parseInt(mes))
                      const lucro = em ? em.receita - em.despesas : null
                      return (
                        <tr key={k} className={`border-b border-gray-50 ${idx === 0 ? 'font-semibold' : ''}`}>
                          <td className="py-1.5 text-gray-800">{MESES[parseInt(mes) - 1]} {ano}</td>
                          <td className="py-1.5 text-right text-green-700">{em ? fmtEuro(em.receita) : '—'}</td>
                          <td className={`py-1.5 text-right ${lucro === null ? 'text-gray-300' : lucro >= 0 ? 'text-green-700' : 'text-red-500'}`}>
                            {lucro !== null ? fmtEuro(lucro) : '—'}
                          </td>
                          <td className="py-1.5 text-right text-gray-700">{pm ? fmtEuro(pm.receita) : '—'}</td>
                          <td className="py-1.5 text-right text-red-500">{pm ? fmtEuro(pm.despesas) : '—'}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Clientes do negócio */}
          {cliMes.length > 0 && (
            <div className="bg-white border border-gray-100 rounded-xl p-4">
              <p className="text-xs font-semibold text-gray-500 mb-3 uppercase tracking-wide">Clientes do negócio</p>
              <div className="space-y-2">
                {cliMes.slice(0, 4).map(c => {
                  const total = c.novos + c.recorrentes
                  const taxa = total > 0 ? (c.recorrentes / total) * 100 : 0
                  return (
                    <div key={c.id} className="flex items-center gap-3">
                      <span className="text-xs text-gray-500 w-16 flex-shrink-0">{MESES[c.mes - 1]} {c.ano}</span>
                      <div className="flex-1 bg-gray-100 rounded-full h-2">
                        <div className="h-2 rounded-full" style={{ width: `${taxa}%`, backgroundColor: taxa >= 60 ? '#059669' : taxa >= 40 ? '#d97706' : '#dc2626' }} />
                      </div>
                      <span className="text-xs font-medium text-gray-600 w-20 text-right">{total} clientes · {fmtPct(taxa)}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="text-center py-12 text-gray-400">
          <span className="material-symbols-outlined text-[48px] text-gray-200 block mb-2">hub</span>
          <p className="text-sm">Adiciona dados mensais a ambos os clientes para ver a vista combinada.</p>
        </div>
      )}
    </div>
  )
}
