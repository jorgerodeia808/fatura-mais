'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import type {
  CRMEmpresaMes, CRMEmpresaServico, CRMEmpresaDespesaFixa,
  CRMEmpresaDespesaVariavel, CRMEmpresaClientesMes, CRMEmpresaServicoMes,
  CRMObjetivo,
} from '../types'
import { MESES, MESES_FULL, fmtEuro, fmtPct, PRIMARY, GOLD, diasUteisNoMes } from '../types'

const ANO_ATUAL = new Date().getFullYear()
const MES_ATUAL = new Date().getMonth() + 1
const CREAM = '#faf8f3'
const CARD_SHADOW = { boxShadow: '0 1px 10px rgba(0,0,0,0.07)' }

type SubTab = 'resumo' | 'meses' | 'clientes' | 'servicos_mes' | 'fixas' | 'variaveis'

// ── Sub-components ─────────────────────────────────────────────

interface MetricCardProps {
  label: string
  value: string
  sub?: string
  delta?: number | null
  deltaUnit?: 'pct' | 'pp'
  deltaInverted?: boolean
  gold?: boolean
  wide?: boolean
}

function MetricCard({ label, value, sub, delta, deltaUnit = 'pct', deltaInverted = false, gold = false, wide = false }: MetricCardProps) {
  const effectiveSign = deltaInverted ? -(delta ?? 0) : (delta ?? 0)
  const isGood = effectiveSign > 0.05
  const isBad = effectiveSign < -0.05
  const arrow = isGood ? '↑' : isBad ? '↓' : '→'
  const deltaColor = isGood ? '#059669' : isBad ? '#dc2626' : '#9ca3af'

  return (
    <div
      className={`rounded-2xl p-5 flex flex-col gap-1.5 ${wide ? 'col-span-2' : ''}`}
      style={{ backgroundColor: CREAM, ...CARD_SHADOW }}
    >
      <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400"
        style={{ fontFamily: 'var(--font-poppins, sans-serif)' }}>
        {label}
      </p>
      <p className="text-[1.6rem] font-bold leading-none"
        style={{ fontFamily: 'var(--font-lora, serif)', color: gold ? GOLD : '#111827' }}>
        {value}
      </p>
      {sub && <p className="text-[11px] text-gray-400">{sub}</p>}
      {delta !== null && delta !== undefined && (
        <div className="flex items-center gap-1 mt-0.5">
          <span className="text-xs font-semibold" style={{ color: deltaColor }}>
            {arrow} {Math.abs(delta).toFixed(1)}{deltaUnit === 'pp' ? ' pp' : '%'}
          </span>
          <span className="text-[11px] text-gray-400">vs mês ant.</span>
        </div>
      )}
    </div>
  )
}

function InsightRow({ icon, text, type }: { icon: string; text: string; type: 'positive' | 'info' | 'neutral' }) {
  const color = type === 'positive' ? '#059669' : type === 'neutral' ? '#d97706' : PRIMARY
  return (
    <div className="flex items-start gap-3 py-2.5 border-b border-gray-100 last:border-0">
      <span className="material-symbols-outlined text-[18px] flex-shrink-0 mt-0.5" style={{ color }}>
        {icon}
      </span>
      <p className="text-sm text-gray-700 leading-snug">{text}</p>
    </div>
  )
}

function AlertBanner({ tipo, msg }: { tipo: 'danger' | 'warning' | 'success'; msg: string }) {
  const styles = {
    danger: { bg: '#fef2f2', border: '#fecaca', text: '#991b1b', icon: 'warning' },
    warning: { bg: '#fffbeb', border: '#fde68a', text: '#92400e', icon: 'info' },
    success: { bg: '#f0fdf4', border: '#bbf7d0', text: '#166534', icon: 'check_circle' },
  }[tipo]
  return (
    <div className="flex items-start gap-3 px-4 py-3 rounded-xl border text-sm"
      style={{ backgroundColor: styles.bg, borderColor: styles.border, color: styles.text }}>
      <span className="material-symbols-outlined text-[17px] flex-shrink-0 mt-0.5">{styles.icon}</span>
      <span>{msg}</span>
    </div>
  )
}

// ── Main component ─────────────────────────────────────────────

export default function EmpresaTab({ clienteId }: { clienteId: string }) {
  const supabase = createClient()
  const [sub, setSub] = useState<SubTab>('resumo')

  const [meses, setMeses] = useState<CRMEmpresaMes[]>([])
  const [servicos, setServicos] = useState<CRMEmpresaServico[]>([])
  const [fixas, setFixas] = useState<CRMEmpresaDespesaFixa[]>([])
  const [variaveis, setVariaveis] = useState<CRMEmpresaDespesaVariavel[]>([])
  const [clientesMes, setClientesMes] = useState<CRMEmpresaClientesMes[]>([])
  const [servicosMes, setServicosMes] = useState<CRMEmpresaServicoMes[]>([])
  const [objetivos, setObjetivos] = useState<CRMObjetivo[]>([])
  const [loading, setLoading] = useState(true)

  const [mesForm, setMesForm] = useState({ ano: ANO_ATUAL, mes: MES_ATUAL, receita: '', despesas: '', notas: '' })
  const [savingMes, setSavingMes] = useState(false)
  const [cliForm, setCliForm] = useState({ ano: ANO_ATUAL, mes: MES_ATUAL, novos: '', recorrentes: '' })
  const [savingCli, setSavingCli] = useState(false)
  const [svcMesForm, setSvcMesForm] = useState({ ano: ANO_ATUAL, mes: MES_ATUAL, tipo: '', quantidade: '', valor_unitario: '' })
  const [showSvcMesForm, setShowSvcMesForm] = useState(false)
  const [savingSvcMes, setSavingSvcMes] = useState(false)
  const [svcForm, setSvcForm] = useState({ nome: '', preco: '', descricao: '' })
  const [showSvcForm, setShowSvcForm] = useState(false)
  const [savingSvc, setSavingSvc] = useState(false)
  const [fixaForm, setFixaForm] = useState({ nome: '', valor: '', categoria: '' })
  const [showFixaForm, setShowFixaForm] = useState(false)
  const [savingFixa, setSavingFixa] = useState(false)
  const [varForm, setVarForm] = useState({ nome: '', valor: '', data: new Date().toISOString().split('T')[0], categoria: '' })
  const [showVarForm, setShowVarForm] = useState(false)
  const [savingVar, setSavingVar] = useState(false)

  useEffect(() => {
    Promise.all([
      supabase.from('crm_empresa_meses').select('*').eq('cliente_id', clienteId).order('ano', { ascending: false }).order('mes', { ascending: false }),
      supabase.from('crm_empresa_servicos').select('*').eq('cliente_id', clienteId).order('nome'),
      supabase.from('crm_empresa_despesas_fixas').select('*').eq('cliente_id', clienteId).order('nome'),
      supabase.from('crm_empresa_despesas_variaveis').select('*').eq('cliente_id', clienteId).order('data', { ascending: false }),
      supabase.from('crm_empresa_clientes_mes').select('*').eq('cliente_id', clienteId).order('ano', { ascending: false }).order('mes', { ascending: false }),
      supabase.from('crm_empresa_servicos_mes').select('*').eq('cliente_id', clienteId).order('ano', { ascending: false }).order('mes', { ascending: false }),
      supabase.from('crm_objetivos').select('*').eq('cliente_id', clienteId).neq('estado', 'concluido'),
    ]).then(([m, s, f, v, c, sm, ob]) => {
      setMeses(m.data ?? [])
      setServicos(s.data ?? [])
      setFixas(f.data ?? [])
      setVariaveis(v.data ?? [])
      setClientesMes(c.data ?? [])
      setServicosMes(sm.data ?? [])
      setObjetivos(ob.data ?? [])
      setLoading(false)
    })
  }, [clienteId])

  // ── Calculations ──────────────────────────────────────────────
  const totalFixas = fixas.filter(f => f.ativo).reduce((s, f) => s + f.valor, 0)
  const mesMaisRecente = meses[0] ?? null
  const mesAnterior = meses[1] ?? null
  const cliMaisRecente = clientesMes[0] ?? null
  const cliAnterior = clientesMes[1] ?? null

  const lucroAtual = mesMaisRecente ? mesMaisRecente.receita - mesMaisRecente.despesas : 0
  const lucroAnterior = mesAnterior ? mesAnterior.receita - mesAnterior.despesas : null

  const margemLiquida = mesMaisRecente && mesMaisRecente.receita > 0
    ? (lucroAtual / mesMaisRecente.receita) * 100 : 0
  const margemAnterior = mesAnterior && mesAnterior.receita > 0
    ? (lucroAnterior! / mesAnterior.receita) * 100 : null

  const totalClientes = cliMaisRecente ? cliMaisRecente.novos + cliMaisRecente.recorrentes : 0
  const taxaRecorrencia = totalClientes > 0 ? (cliMaisRecente!.recorrentes / totalClientes) * 100 : 0
  const taxaRecorrenciaAnterior = cliAnterior && (cliAnterior.novos + cliAnterior.recorrentes) > 0
    ? (cliAnterior.recorrentes / (cliAnterior.novos + cliAnterior.recorrentes)) * 100 : null

  const ticketMedio = mesMaisRecente && totalClientes > 0 ? mesMaisRecente.receita / totalClientes : 0
  const diasUteis = mesMaisRecente ? diasUteisNoMes(mesMaisRecente.ano, mesMaisRecente.mes) : diasUteisNoMes(ANO_ATUAL, MES_ATUAL)
  const breakevenDiario = diasUteis > 0 && totalFixas > 0 ? totalFixas / diasUteis : 0

  // Deltas vs mês anterior
  const deltaReceita = mesAnterior && mesAnterior.receita > 0
    ? ((mesMaisRecente!.receita - mesAnterior.receita) / mesAnterior.receita) * 100 : null
  const deltaDespesas = mesAnterior && mesAnterior.despesas > 0
    ? ((mesMaisRecente!.despesas - mesAnterior.despesas) / mesAnterior.despesas) * 100 : null
  const deltaLucro = lucroAnterior !== null && Math.abs(lucroAnterior) > 0
    ? ((lucroAtual - lucroAnterior) / Math.abs(lucroAnterior)) * 100 : null
  const deltaMargem = margemAnterior !== null ? margemLiquida - margemAnterior : null

  // Best month rank
  const rankPorReceita = [...meses].sort((a, b) => b.receita - a.receita)
  const rankAtual = mesMaisRecente ? rankPorReceita.findIndex(m => m.id === mesMaisRecente.id) + 1 : 0
  const isBestMonth = rankAtual === 1 && meses.length >= 3

  // Active objective with meta
  const activeObjetivo = objetivos.find(o => o.meta !== null && o.meta > 0) ?? null

  // Insights
  const insights: { icon: string; text: string; type: 'positive' | 'info' | 'neutral' }[] = []

  if (mesMaisRecente) {
    if (breakevenDiario > 0 && ticketMedio > 0) {
      const n = Math.ceil(breakevenDiario / ticketMedio)
      insights.push({ icon: 'calculate', text: `O breakeven diário é ${fmtEuro(breakevenDiario)} — precisas de cerca de ${n} atendimento${n > 1 ? 's' : ''}/dia ao ticket médio actual (${fmtEuro(ticketMedio)}).`, type: 'info' })
    } else if (breakevenDiario > 0) {
      insights.push({ icon: 'calculate', text: `O breakeven diário é ${fmtEuro(breakevenDiario)} por dia útil (${diasUteis} dias úteis neste mês).`, type: 'info' })
    }

    if (meses.length >= 3) {
      if (isBestMonth) {
        insights.push({ icon: 'emoji_events', text: `Este é o melhor mês de sempre desde que começaste o registo — ${fmtEuro(mesMaisRecente.receita)} de receita.`, type: 'positive' })
      } else if (rankAtual === meses.length) {
        insights.push({ icon: 'trending_down', text: `Este é o mês mais fraco dos ${meses.length} registados. Vale a pena analisar o que correu diferente.`, type: 'neutral' })
      }
    }

    if (totalFixas > 0 && mesMaisRecente.receita > 0) {
      const pctF = (totalFixas / mesMaisRecente.receita) * 100
      if (pctF > 60) {
        insights.push({ icon: 'percent', text: `As despesas fixas representam ${pctF.toFixed(0)}% da receita — peso elevado. Reduzir custos fixos aumentaria directamente a margem.`, type: 'neutral' })
      } else {
        insights.push({ icon: 'percent', text: `As despesas fixas representam ${pctF.toFixed(0)}% da receita mensal.`, type: 'info' })
      }
    }

    if (totalFixas > 0 && mesMaisRecente.receita >= totalFixas) {
      const folga = mesMaisRecente.receita - totalFixas
      insights.push({ icon: 'check_circle', text: `Cobriste todos os custos fixos e ainda sobram ${fmtEuro(folga)} antes de outras despesas variáveis.`, type: 'positive' })
    }

    if (meses.length >= 3) {
      const last3 = meses.slice(0, 3)
      if (last3[2].receita > 0) {
        const trend = ((last3[0].receita - last3[2].receita) / last3[2].receita) * 100
        if (Math.abs(trend) >= 5) {
          insights.push({ icon: trend > 0 ? 'trending_up' : 'trending_down', text: `Nos últimos 3 meses a receita ${trend > 0 ? 'cresceu' : 'caiu'} ${Math.abs(trend).toFixed(0)}% no total.`, type: trend > 0 ? 'positive' : 'neutral' })
        }
      }
    }
  }

  // Alerts
  const alerts: { tipo: 'danger' | 'warning' | 'success'; msg: string }[] = []
  if (mesMaisRecente && totalFixas > 0 && mesMaisRecente.receita < totalFixas) {
    alerts.push({ tipo: 'danger', msg: `${MESES[mesMaisRecente.mes - 1]} ${mesMaisRecente.ano} abaixo do breakeven — faltam ${fmtEuro(totalFixas - mesMaisRecente.receita)} para cobrir as despesas fixas.` })
  }
  if (mesAnterior && mesMaisRecente && mesAnterior.despesas > 0 && mesMaisRecente.despesas > mesAnterior.despesas * 1.1) {
    alerts.push({ tipo: 'warning', msg: `As despesas aumentaram ${fmtPct(((mesMaisRecente.despesas - mesAnterior.despesas) / mesAnterior.despesas) * 100)} face ao mês anterior.` })
  }
  if (taxaRecorrenciaAnterior !== null && taxaRecorrencia < taxaRecorrenciaAnterior - 10) {
    alerts.push({ tipo: 'warning', msg: `A taxa de recorrência caiu de ${fmtPct(taxaRecorrenciaAnterior)} para ${fmtPct(taxaRecorrencia)} — sinal de que menos clientes regressaram este mês.` })
  }
  if (isBestMonth) {
    alerts.push({ tipo: 'success', msg: `Melhor mês de sempre! ${fmtEuro(mesMaisRecente!.receita)} de receita — novo máximo histórico.` })
  }

  // ── CRUD ──────────────────────────────────────────────────────
  const handleSaveMes = async () => {
    setSavingMes(true)
    const payload = { cliente_id: clienteId, ano: mesForm.ano, mes: mesForm.mes, receita: parseFloat(mesForm.receita) || 0, despesas: parseFloat(mesForm.despesas) || 0, notas: mesForm.notas || null }
    const existing = meses.find(m => m.ano === mesForm.ano && m.mes === mesForm.mes)
    if (existing) {
      const { data } = await supabase.from('crm_empresa_meses').update(payload).eq('id', existing.id).select().single()
      if (data) setMeses(prev => prev.map(m => m.id === data.id ? data : m))
    } else {
      const { data } = await supabase.from('crm_empresa_meses').insert(payload).select().single()
      if (data) setMeses(prev => [data, ...prev].sort((a, b) => b.ano !== a.ano ? b.ano - a.ano : b.mes - a.mes))
    }
    setSavingMes(false)
  }
  const handleDeleteMes = async (id: string) => { await supabase.from('crm_empresa_meses').delete().eq('id', id); setMeses(prev => prev.filter(m => m.id !== id)) }

  const handleSaveCli = async () => {
    setSavingCli(true)
    const payload = { cliente_id: clienteId, ano: cliForm.ano, mes: cliForm.mes, novos: parseInt(cliForm.novos) || 0, recorrentes: parseInt(cliForm.recorrentes) || 0 }
    const existing = clientesMes.find(c => c.ano === cliForm.ano && c.mes === cliForm.mes)
    if (existing) {
      const { data } = await supabase.from('crm_empresa_clientes_mes').update(payload).eq('id', existing.id).select().single()
      if (data) setClientesMes(prev => prev.map(c => c.id === data.id ? data : c))
    } else {
      const { data } = await supabase.from('crm_empresa_clientes_mes').insert(payload).select().single()
      if (data) setClientesMes(prev => [data, ...prev].sort((a, b) => b.ano !== a.ano ? b.ano - a.ano : b.mes - a.mes))
    }
    setSavingCli(false)
  }
  const handleDeleteCli = async (id: string) => { await supabase.from('crm_empresa_clientes_mes').delete().eq('id', id); setClientesMes(prev => prev.filter(c => c.id !== id)) }

  const handleAddSvcMes = async () => {
    if (!svcMesForm.tipo.trim() || !svcMesForm.quantidade || !svcMesForm.valor_unitario) return
    setSavingSvcMes(true)
    const { data } = await supabase.from('crm_empresa_servicos_mes').insert({ cliente_id: clienteId, ano: svcMesForm.ano, mes: svcMesForm.mes, tipo: svcMesForm.tipo.trim(), quantidade: parseInt(svcMesForm.quantidade) || 0, valor_unitario: parseFloat(svcMesForm.valor_unitario) || 0 }).select().single()
    if (data) { setServicosMes(prev => [data, ...prev].sort((a, b) => b.ano !== a.ano ? b.ano - a.ano : b.mes - a.mes)); setShowSvcMesForm(false); setSvcMesForm(p => ({ ...p, tipo: '', quantidade: '', valor_unitario: '' })) }
    setSavingSvcMes(false)
  }
  const handleDeleteSvcMes = async (id: string) => { await supabase.from('crm_empresa_servicos_mes').delete().eq('id', id); setServicosMes(prev => prev.filter(s => s.id !== id)) }

  const handleAddSvc = async () => {
    if (!svcForm.nome.trim() || !svcForm.preco) return
    setSavingSvc(true)
    const { data } = await supabase.from('crm_empresa_servicos').insert({ cliente_id: clienteId, nome: svcForm.nome.trim(), preco: parseFloat(svcForm.preco), descricao: svcForm.descricao || null }).select().single()
    if (data) { setServicos(prev => [...prev, data].sort((a, b) => a.nome.localeCompare(b.nome))); setShowSvcForm(false); setSvcForm({ nome: '', preco: '', descricao: '' }) }
    setSavingSvc(false)
  }
  const handleToggleSvc = async (id: string, ativo: boolean) => { await supabase.from('crm_empresa_servicos').update({ ativo }).eq('id', id); setServicos(prev => prev.map(s => s.id === id ? { ...s, ativo } : s)) }
  const handleDeleteSvc = async (id: string) => { await supabase.from('crm_empresa_servicos').delete().eq('id', id); setServicos(prev => prev.filter(s => s.id !== id)) }

  const handleAddFixa = async () => {
    if (!fixaForm.nome.trim() || !fixaForm.valor) return
    setSavingFixa(true)
    const { data } = await supabase.from('crm_empresa_despesas_fixas').insert({ cliente_id: clienteId, nome: fixaForm.nome.trim(), valor: parseFloat(fixaForm.valor), categoria: fixaForm.categoria || null }).select().single()
    if (data) { setFixas(prev => [...prev, data].sort((a, b) => a.nome.localeCompare(b.nome))); setShowFixaForm(false); setFixaForm({ nome: '', valor: '', categoria: '' }) }
    setSavingFixa(false)
  }
  const handleToggleFixa = async (id: string, ativo: boolean) => { await supabase.from('crm_empresa_despesas_fixas').update({ ativo }).eq('id', id); setFixas(prev => prev.map(f => f.id === id ? { ...f, ativo } : f)) }
  const handleDeleteFixa = async (id: string) => { await supabase.from('crm_empresa_despesas_fixas').delete().eq('id', id); setFixas(prev => prev.filter(f => f.id !== id)) }

  const handleAddVar = async () => {
    if (!varForm.nome.trim() || !varForm.valor) return
    setSavingVar(true)
    const d = new Date(varForm.data + 'T12:00:00')
    const { data } = await supabase.from('crm_empresa_despesas_variaveis').insert({ cliente_id: clienteId, nome: varForm.nome.trim(), valor: parseFloat(varForm.valor), data: varForm.data, categoria: varForm.categoria || null, ano_ref: d.getFullYear(), mes_ref: d.getMonth() + 1 }).select().single()
    if (data) { setVariaveis(prev => [data, ...prev]); setShowVarForm(false); setVarForm({ nome: '', valor: '', data: new Date().toISOString().split('T')[0], categoria: '' }) }
    setSavingVar(false)
  }
  const handleDeleteVar = async (id: string) => { await supabase.from('crm_empresa_despesas_variaveis').delete().eq('id', id); setVariaveis(prev => prev.filter(v => v.id !== id)) }

  if (loading) return <div className="text-sm text-gray-400 py-10 text-center">A carregar...</div>

  const SUB_TABS: { id: SubTab; label: string }[] = [
    { id: 'resumo', label: 'Resumo' },
    { id: 'meses', label: 'Meses' },
    { id: 'clientes', label: 'Clientes/Mês' },
    { id: 'servicos_mes', label: 'Serviços/Mês' },
    { id: 'fixas', label: `Fixas (${fixas.length})` },
    { id: 'variaveis', label: `Variáveis (${variaveis.length})` },
  ]

  return (
    <div className="max-w-3xl space-y-5">
      {/* Sub-tab bar */}
      <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1 flex-wrap">
        {SUB_TABS.map(t => (
          <button key={t.id} onClick={() => setSub(t.id)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all whitespace-nowrap ${sub === t.id ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* ════════════════════════════════════════════════════════ */}
      {/* RESUMO                                                   */}
      {/* ════════════════════════════════════════════════════════ */}
      {sub === 'resumo' && (
        <div className="space-y-5">

          {/* Empty state */}
          {!mesMaisRecente ? (
            <div className="rounded-2xl flex flex-col items-center justify-center py-16 gap-4"
              style={{ backgroundColor: CREAM, ...CARD_SHADOW }}>
              <span className="material-symbols-outlined text-[52px]" style={{ color: GOLD }}>bar_chart</span>
              <div className="text-center">
                <p className="font-semibold text-gray-700 mb-1"
                  style={{ fontFamily: 'var(--font-lora, serif)', fontSize: '1.1rem' }}>
                  Ainda sem dados financeiros
                </p>
                <p className="text-sm text-gray-400">Regista o primeiro mês para começar a ver os teus insights</p>
              </div>
              <button onClick={() => setSub('meses')}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white"
                style={{ backgroundColor: PRIMARY }}>
                <span className="material-symbols-outlined text-[16px]">add</span>
                Registar primeiro mês
              </button>
            </div>
          ) : (
            <>
              {/* Header */}
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-bold text-gray-900" style={{ fontFamily: 'var(--font-lora, serif)', fontSize: '1.15rem' }}>
                    Resumo Financeiro
                  </h2>
                  <p className="text-sm text-gray-400 mt-0.5">
                    {MESES_FULL[mesMaisRecente.mes - 1]} {mesMaisRecente.ano} · dados mais recentes
                  </p>
                </div>
                {isBestMonth && (
                  <span className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full"
                    style={{ backgroundColor: GOLD + '22', color: GOLD }}>
                    <span className="material-symbols-outlined text-[14px]">emoji_events</span>
                    Melhor mês de sempre
                  </span>
                )}
              </div>

              {/* ── Bloco 1+2: Métricas com delta ── */}
              <div className="grid grid-cols-3 gap-3">
                <MetricCard
                  label="Receita"
                  value={fmtEuro(mesMaisRecente.receita)}
                  delta={deltaReceita}
                  gold
                />
                <MetricCard
                  label="Despesas"
                  value={fmtEuro(mesMaisRecente.despesas)}
                  delta={deltaDespesas}
                  deltaInverted
                />
                <MetricCard
                  label="Lucro Líquido"
                  value={fmtEuro(lucroAtual)}
                  delta={deltaLucro}
                  sub={`Margem ${fmtPct(margemLiquida)}`}
                />
                <MetricCard
                  label="Margem Líquida"
                  value={fmtPct(margemLiquida)}
                  delta={deltaMargem}
                  deltaUnit="pp"
                />
                {totalFixas > 0 && (
                  <MetricCard
                    label="Breakeven Mensal"
                    value={fmtEuro(totalFixas)}
                    sub={`${fixas.filter(f => f.ativo).length} despesas fixas ativas`}
                  />
                )}
                {breakevenDiario > 0 && (
                  <MetricCard
                    label="Breakeven Diário"
                    value={fmtEuro(breakevenDiario)}
                    sub={`${diasUteis} dias úteis este mês`}
                  />
                )}
              </div>

              {/* ── Bloco 3: Insights automáticos ── */}
              {insights.length > 0 && (
                <div className="rounded-2xl p-5" style={{ backgroundColor: CREAM, ...CARD_SHADOW }}>
                  <p className="text-[11px] font-semibold uppercase tracking-wider mb-3"
                    style={{ color: PRIMARY, fontFamily: 'var(--font-poppins, sans-serif)' }}>
                    Insights automáticos
                  </p>
                  <div>
                    {insights.map((ins, i) => <InsightRow key={i} {...ins} />)}
                  </div>
                </div>
              )}

              {/* ── Bloco 4: Taxa de recorrência ── */}
              {cliMaisRecente && (
                <div className="rounded-2xl p-5" style={{ backgroundColor: CREAM, ...CARD_SHADOW }}>
                  <p className="text-[11px] font-semibold uppercase tracking-wider mb-4"
                    style={{ color: PRIMARY, fontFamily: 'var(--font-poppins, sans-serif)' }}>
                    Taxa de Recorrência
                  </p>
                  <div className="flex items-center gap-6">
                    <div className="flex-shrink-0">
                      <p className="text-[2rem] font-bold leading-none"
                        style={{
                          fontFamily: 'var(--font-lora, serif)',
                          color: taxaRecorrencia >= 60 ? '#059669' : taxaRecorrencia >= 40 ? '#d97706' : '#dc2626',
                        }}>
                        {fmtPct(taxaRecorrencia)}
                      </p>
                      <p className="text-[11px] text-gray-400 mt-1">
                        {cliMaisRecente.recorrentes} rec. · {cliMaisRecente.novos} novos · {totalClientes} total
                      </p>
                      {taxaRecorrenciaAnterior !== null && (
                        <div className="flex items-center gap-1 mt-1.5">
                          <span className="text-xs font-semibold" style={{
                            color: taxaRecorrencia > taxaRecorrenciaAnterior ? '#059669' : taxaRecorrencia < taxaRecorrenciaAnterior ? '#dc2626' : '#9ca3af',
                          }}>
                            {taxaRecorrencia > taxaRecorrenciaAnterior ? '↑' : taxaRecorrencia < taxaRecorrenciaAnterior ? '↓' : '→'} {Math.abs(taxaRecorrencia - taxaRecorrenciaAnterior).toFixed(1)} pp
                          </span>
                          <span className="text-[11px] text-gray-400">vs mês anterior</span>
                        </div>
                      )}
                    </div>
                    <div className="flex-1">
                      <div className="flex justify-between text-[11px] text-gray-400 mb-2">
                        <span>Recorrentes</span>
                        <span>Novos</span>
                      </div>
                      <div className="h-2.5 rounded-full overflow-hidden" style={{ backgroundColor: '#e5e7eb' }}>
                        <div className="h-full rounded-full transition-all duration-500" style={{
                          width: `${taxaRecorrencia}%`,
                          backgroundColor: taxaRecorrencia >= 60 ? '#059669' : taxaRecorrencia >= 40 ? '#d97706' : '#dc2626',
                        }} />
                      </div>
                      {taxaRecorrenciaAnterior !== null && (
                        <div className="mt-2 h-1 rounded-full overflow-hidden" style={{ backgroundColor: '#e5e7eb' }}>
                          <div className="h-full rounded-full opacity-40" style={{
                            width: `${taxaRecorrenciaAnterior}%`,
                            backgroundColor: '#6b7280',
                          }} />
                        </div>
                      )}
                      {taxaRecorrenciaAnterior !== null && (
                        <p className="text-[10px] text-gray-400 mt-1">Linha cinza = mês anterior ({fmtPct(taxaRecorrenciaAnterior)})</p>
                      )}
                    </div>
                  </div>
                  {ticketMedio > 0 && (
                    <div className="mt-4 pt-4 border-t border-gray-100 flex items-center justify-between">
                      <span className="text-xs text-gray-400">Ticket médio este mês</span>
                      <span className="text-sm font-bold" style={{ fontFamily: 'var(--font-lora, serif)', color: GOLD }}>
                        {fmtEuro(ticketMedio)}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* ── Bloco 5: Alertas ── */}
              {alerts.length > 0 && (
                <div className="space-y-2">
                  {alerts.map((a, i) => <AlertBanner key={i} tipo={a.tipo} msg={a.msg} />)}
                </div>
              )}

              {/* ── Bloco 6: Objetivo em progresso ── */}
              {activeObjetivo && activeObjetivo.meta && activeObjetivo.meta > 0 && (
                <div className="rounded-2xl p-5" style={{ backgroundColor: CREAM, ...CARD_SHADOW }}>
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider mb-1"
                        style={{ color: PRIMARY, fontFamily: 'var(--font-poppins, sans-serif)' }}>
                        Objetivo em progresso
                      </p>
                      <p className="font-semibold text-gray-800" style={{ fontFamily: 'var(--font-lora, serif)' }}>
                        {activeObjetivo.titulo}
                      </p>
                    </div>
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full" style={{ backgroundColor: GOLD + '22', color: GOLD }}>
                      {fmtPct((activeObjetivo.atual / activeObjetivo.meta) * 100)}
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full overflow-hidden mb-2" style={{ backgroundColor: '#e5e7eb' }}>
                    <div className="h-full rounded-full transition-all duration-700"
                      style={{ width: `${Math.min((activeObjetivo.atual / activeObjetivo.meta) * 100, 100)}%`, backgroundColor: GOLD }} />
                  </div>
                  <div className="flex items-center justify-between text-xs text-gray-400">
                    <span>
                      {fmtEuro(activeObjetivo.atual)} de {fmtEuro(activeObjetivo.meta)}
                      {' · '}faltam {fmtEuro(Math.max(activeObjetivo.meta - activeObjetivo.atual, 0))}
                    </span>
                    {activeObjetivo.prazo && (
                      <span>prazo: {new Date(activeObjetivo.prazo + 'T12:00:00').toLocaleDateString('pt-PT', { month: 'short', year: 'numeric' })}</span>
                    )}
                  </div>
                </div>
              )}

              {/* Mini evolução (always-on if 2+ months) */}
              {meses.length > 1 && (
                <div className="rounded-2xl overflow-hidden" style={{ backgroundColor: CREAM, ...CARD_SHADOW }}>
                  <div className="px-5 py-3 border-b border-gray-100">
                    <p className="text-[11px] font-semibold uppercase tracking-wider"
                      style={{ color: PRIMARY, fontFamily: 'var(--font-poppins, sans-serif)' }}>
                      Histórico — últimos {Math.min(meses.length, 6)} meses
                    </p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-gray-100">
                          <th className="text-left px-5 py-2.5 font-medium text-gray-400">Mês</th>
                          <th className="text-right px-4 py-2.5 font-medium text-gray-400">Receita</th>
                          <th className="text-right px-4 py-2.5 font-medium text-gray-400">Despesas</th>
                          <th className="text-right px-4 py-2.5 font-medium text-gray-400">Lucro</th>
                          <th className="text-right px-5 py-2.5 font-medium text-gray-400">Margem</th>
                        </tr>
                      </thead>
                      <tbody>
                        {meses.slice(0, 6).map((m, idx) => {
                          const lucro = m.receita - m.despesas
                          const margem = m.receita > 0 ? (lucro / m.receita) * 100 : 0
                          return (
                            <tr key={m.id} className="border-b border-gray-50 last:border-0 hover:bg-white/60 transition-colors">
                              <td className={`px-5 py-2.5 ${idx === 0 ? 'font-semibold text-gray-900' : 'text-gray-600'}`}>
                                {MESES[m.mes - 1]} {m.ano}
                                {idx === 0 && <span className="ml-1.5 text-[9px] font-semibold px-1.5 py-0.5 rounded-full" style={{ backgroundColor: PRIMARY + '15', color: PRIMARY }}>atual</span>}
                              </td>
                              <td className="px-4 py-2.5 text-right font-medium text-green-700">{fmtEuro(m.receita)}</td>
                              <td className="px-4 py-2.5 text-right text-red-500">{fmtEuro(m.despesas)}</td>
                              <td className={`px-4 py-2.5 text-right font-semibold ${lucro >= 0 ? 'text-green-700' : 'text-red-500'}`}>{fmtEuro(lucro)}</td>
                              <td className={`px-5 py-2.5 text-right ${margem >= 20 ? 'text-green-700' : margem >= 0 ? 'text-amber-600' : 'text-red-500'}`}>{fmtPct(margem)}</td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ════════════════════════════════════════════════════════ */}
      {/* MESES                                                    */}
      {/* ════════════════════════════════════════════════════════ */}
      {sub === 'meses' && (
        <div className="space-y-4">
          <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
            <p className="text-xs font-semibold text-gray-600 mb-3">Registar mês</p>
            <div className="grid grid-cols-2 gap-3 mb-3">
              <div>
                <label className="text-xs font-medium text-gray-500 block mb-1">Ano</label>
                <input type="number" value={mesForm.ano} onChange={e => setMesForm(p => ({ ...p, ano: parseInt(e.target.value) || ANO_ATUAL }))}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 block mb-1">Mês</label>
                <select value={mesForm.mes} onChange={e => setMesForm(p => ({ ...p, mes: parseInt(e.target.value) }))}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none">
                  {MESES.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 mb-3">
              <div>
                <label className="text-xs font-medium text-gray-500 block mb-1">Receita (€)</label>
                <input type="number" step="0.01" value={mesForm.receita} onChange={e => setMesForm(p => ({ ...p, receita: e.target.value }))}
                  placeholder="0.00" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 block mb-1">Despesas totais (€)</label>
                <input type="number" step="0.01" value={mesForm.despesas} onChange={e => setMesForm(p => ({ ...p, despesas: e.target.value }))}
                  placeholder="0.00" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" />
              </div>
            </div>
            <div className="mb-3">
              <label className="text-xs font-medium text-gray-500 block mb-1">Notas</label>
              <input type="text" value={mesForm.notas} onChange={e => setMesForm(p => ({ ...p, notas: e.target.value }))}
                placeholder="Observações do mês..." className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" />
            </div>
            <button onClick={handleSaveMes} disabled={savingMes}
              className="px-4 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-50"
              style={{ backgroundColor: PRIMARY }}>
              {savingMes ? 'A guardar...' : meses.find(m => m.ano === mesForm.ano && m.mes === mesForm.mes) ? 'Atualizar' : 'Guardar mês'}
            </button>
          </div>
          {meses.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-6">Sem dados mensais</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-gray-400 border-b border-gray-100">
                    <th className="text-left pb-2 font-medium">Mês</th>
                    <th className="text-right pb-2 font-medium">Receita</th>
                    <th className="text-right pb-2 font-medium">Despesas</th>
                    <th className="text-right pb-2 font-medium">Lucro</th>
                    <th className="text-right pb-2 font-medium">Margem</th>
                    <th className="pb-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {meses.map(m => {
                    const lucro = m.receita - m.despesas
                    const margem = m.receita > 0 ? (lucro / m.receita) * 100 : 0
                    return (
                      <tr key={m.id} className="hover:bg-gray-50">
                        <td className="py-2 font-medium text-gray-900">{MESES[m.mes - 1]} {m.ano}</td>
                        <td className="py-2 text-right text-green-700">{fmtEuro(m.receita)}</td>
                        <td className="py-2 text-right text-red-500">{fmtEuro(m.despesas)}</td>
                        <td className={`py-2 text-right font-semibold ${lucro >= 0 ? 'text-green-700' : 'text-red-500'}`}>{fmtEuro(lucro)}</td>
                        <td className={`py-2 text-right text-xs ${margem >= 20 ? 'text-green-700' : margem >= 0 ? 'text-amber-600' : 'text-red-500'}`}>{fmtPct(margem)}</td>
                        <td className="py-2 text-right">
                          <button onClick={() => handleDeleteMes(m.id)} className="text-gray-300 hover:text-red-400">
                            <span className="material-symbols-outlined text-[16px]">delete</span>
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ════════════════════════════════════════════════════════ */}
      {/* CLIENTES/MÊS                                            */}
      {/* ════════════════════════════════════════════════════════ */}
      {sub === 'clientes' && (
        <div className="space-y-4">
          <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
            <p className="text-xs font-semibold text-gray-600 mb-3">Registar clientes do mês</p>
            <div className="grid grid-cols-2 gap-3 mb-3">
              <div>
                <label className="text-xs font-medium text-gray-500 block mb-1">Ano</label>
                <input type="number" value={cliForm.ano} onChange={e => setCliForm(p => ({ ...p, ano: parseInt(e.target.value) || ANO_ATUAL }))}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 block mb-1">Mês</label>
                <select value={cliForm.mes} onChange={e => setCliForm(p => ({ ...p, mes: parseInt(e.target.value) }))}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none">
                  {MESES.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 mb-3">
              <div>
                <label className="text-xs font-medium text-gray-500 block mb-1">Clientes novos</label>
                <input type="number" min="0" value={cliForm.novos} onChange={e => setCliForm(p => ({ ...p, novos: e.target.value }))}
                  placeholder="0" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 block mb-1">Clientes recorrentes</label>
                <input type="number" min="0" value={cliForm.recorrentes} onChange={e => setCliForm(p => ({ ...p, recorrentes: e.target.value }))}
                  placeholder="0" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" />
              </div>
            </div>
            <button onClick={handleSaveCli} disabled={savingCli}
              className="px-4 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-50"
              style={{ backgroundColor: PRIMARY }}>
              {savingCli ? 'A guardar...' : clientesMes.find(c => c.ano === cliForm.ano && c.mes === cliForm.mes) ? 'Atualizar' : 'Guardar'}
            </button>
          </div>
          {clientesMes.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-6">Sem dados de clientes</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-gray-400 border-b border-gray-100">
                    <th className="text-left pb-2 font-medium">Mês</th>
                    <th className="text-right pb-2 font-medium">Novos</th>
                    <th className="text-right pb-2 font-medium">Recorrentes</th>
                    <th className="text-right pb-2 font-medium">Total</th>
                    <th className="text-right pb-2 font-medium">Recorrência</th>
                    <th className="pb-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {clientesMes.map(c => {
                    const total = c.novos + c.recorrentes
                    const taxa = total > 0 ? (c.recorrentes / total) * 100 : 0
                    return (
                      <tr key={c.id} className="hover:bg-gray-50">
                        <td className="py-2 font-medium text-gray-900">{MESES[c.mes - 1]} {c.ano}</td>
                        <td className="py-2 text-right text-blue-600">{c.novos}</td>
                        <td className="py-2 text-right text-green-700">{c.recorrentes}</td>
                        <td className="py-2 text-right text-gray-700 font-medium">{total}</td>
                        <td className={`py-2 text-right text-xs font-medium ${taxa >= 60 ? 'text-green-700' : taxa >= 40 ? 'text-amber-600' : 'text-red-500'}`}>
                          {fmtPct(taxa)}
                        </td>
                        <td className="py-2 text-right">
                          <button onClick={() => handleDeleteCli(c.id)} className="text-gray-300 hover:text-red-400">
                            <span className="material-symbols-outlined text-[16px]">delete</span>
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ════════════════════════════════════════════════════════ */}
      {/* SERVIÇOS/MÊS                                            */}
      {/* ════════════════════════════════════════════════════════ */}
      {sub === 'servicos_mes' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-gray-700">Serviços por mês</p>
            <button onClick={() => setShowSvcMesForm(p => !p)}
              className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg text-white"
              style={{ backgroundColor: PRIMARY }}>
              <span className="material-symbols-outlined text-[14px]">add</span>Adicionar
            </button>
          </div>
          {showSvcMesForm && (
            <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-500 block mb-1">Ano</label>
                  <input type="number" value={svcMesForm.ano} onChange={e => setSvcMesForm(p => ({ ...p, ano: parseInt(e.target.value) || ANO_ATUAL }))}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500 block mb-1">Mês</label>
                  <select value={svcMesForm.mes} onChange={e => setSvcMesForm(p => ({ ...p, mes: parseInt(e.target.value) }))}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none">
                    {MESES.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1">Tipo *</label>
                  <input type="text" value={svcMesForm.tipo} onChange={e => setSvcMesForm(p => ({ ...p, tipo: e.target.value }))}
                    placeholder="ex: Corte" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1">Qtd. *</label>
                  <input type="number" min="0" value={svcMesForm.quantidade} onChange={e => setSvcMesForm(p => ({ ...p, quantidade: e.target.value }))}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1">Val. unit. (€) *</label>
                  <input type="number" step="0.01" value={svcMesForm.valor_unitario} onChange={e => setSvcMesForm(p => ({ ...p, valor_unitario: e.target.value }))}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" />
                </div>
              </div>
              <div className="flex gap-2 justify-end">
                <button onClick={() => setShowSvcMesForm(false)} className="px-3 py-1.5 text-sm text-gray-500">Cancelar</button>
                <button onClick={handleAddSvcMes} disabled={savingSvcMes}
                  className="px-4 py-1.5 rounded-lg text-sm font-semibold text-white disabled:opacity-50"
                  style={{ backgroundColor: PRIMARY }}>
                  {savingSvcMes ? 'A guardar...' : 'Guardar'}
                </button>
              </div>
            </div>
          )}
          {servicosMes.length === 0 && !showSvcMesForm ? (
            <p className="text-sm text-gray-400 text-center py-6">Sem dados de serviços</p>
          ) : (() => {
            const byMonth: Record<string, CRMEmpresaServicoMes[]> = {}
            servicosMes.forEach(s => { const k = `${s.ano}-${String(s.mes).padStart(2, '0')}`; if (!byMonth[k]) byMonth[k] = []; byMonth[k].push(s) })
            return Object.entries(byMonth).map(([k, items]) => {
              const [ano, mes] = k.split('-')
              const total = items.reduce((acc, s) => acc + s.quantidade * s.valor_unitario, 0)
              return (
                <div key={k} className="bg-white border border-gray-100 rounded-xl overflow-hidden">
                  <div className="px-4 py-2 bg-gray-50 border-b border-gray-100 flex justify-between">
                    <span className="text-xs font-semibold text-gray-700">{MESES[parseInt(mes) - 1]} {ano}</span>
                    <span className="text-xs font-semibold text-gray-700">{fmtEuro(total)}</span>
                  </div>
                  <table className="w-full text-sm">
                    <tbody className="divide-y divide-gray-50">
                      {items.map(s => (
                        <tr key={s.id} className="hover:bg-gray-50">
                          <td className="py-2 px-4 text-gray-800">{s.tipo}</td>
                          <td className="py-2 px-4 text-center text-gray-500 text-xs">{s.quantidade}×</td>
                          <td className="py-2 px-4 text-gray-400 text-xs">{fmtEuro(s.valor_unitario)}</td>
                          <td className="py-2 px-4 text-right font-medium text-gray-800">{fmtEuro(s.quantidade * s.valor_unitario)}</td>
                          <td className="py-2 px-4 text-right">
                            <button onClick={() => handleDeleteSvcMes(s.id)} className="text-gray-300 hover:text-red-400">
                              <span className="material-symbols-outlined text-[16px]">delete</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            })
          })()}
          {servicos.length > 0 && (
            <div className="pt-4 border-t border-gray-100">
              <p className="text-xs font-semibold text-gray-400 mb-3 uppercase tracking-wide">Catálogo de serviços</p>
              {servicos.map(s => (
                <div key={s.id} className={`bg-white border rounded-xl p-3 flex items-center gap-3 mb-2 ${!s.ativo ? 'opacity-50' : 'border-gray-100'}`}>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900">{s.nome}</p>
                    {s.descricao && <p className="text-xs text-gray-400">{s.descricao}</p>}
                  </div>
                  <p className="text-sm font-semibold text-gray-800">{fmtEuro(s.preco)}</p>
                  <button onClick={() => handleToggleSvc(s.id, !s.ativo)} className={`text-xs px-2 py-0.5 rounded-full font-medium ${s.ativo ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-400'}`}>{s.ativo ? 'ativo' : 'inativo'}</button>
                  <button onClick={() => handleDeleteSvc(s.id)} className="text-gray-300 hover:text-red-400"><span className="material-symbols-outlined text-[18px]">delete</span></button>
                </div>
              ))}
            </div>
          )}
          <button onClick={() => setShowSvcForm(p => !p)} className="flex items-center gap-1 text-xs font-medium text-gray-400 hover:text-gray-600">
            <span className="material-symbols-outlined text-[14px]">add</span>Adicionar serviço ao catálogo
          </button>
          {showSvcForm && (
            <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1">Nome *</label>
                  <input type="text" value={svcForm.nome} onChange={e => setSvcForm(p => ({ ...p, nome: e.target.value }))} placeholder="ex: Corte"
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1">Preço (€) *</label>
                  <input type="number" step="0.01" value={svcForm.preco} onChange={e => setSvcForm(p => ({ ...p, preco: e.target.value }))} placeholder="15.00"
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" />
                </div>
              </div>
              <div className="flex gap-2 justify-end">
                <button onClick={() => setShowSvcForm(false)} className="px-3 py-1.5 text-sm text-gray-500">Cancelar</button>
                <button onClick={handleAddSvc} disabled={savingSvc} className="px-4 py-1.5 rounded-lg text-sm font-semibold text-white disabled:opacity-50" style={{ backgroundColor: PRIMARY }}>
                  {savingSvc ? 'A guardar...' : 'Guardar'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ════════════════════════════════════════════════════════ */}
      {/* FIXAS                                                    */}
      {/* ════════════════════════════════════════════════════════ */}
      {sub === 'fixas' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs text-gray-500">Total mensal ativo: <span className="font-semibold text-gray-800">{fmtEuro(totalFixas)}</span></p>
            <button onClick={() => setShowFixaForm(p => !p)} className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg text-white" style={{ backgroundColor: PRIMARY }}>
              <span className="material-symbols-outlined text-[14px]">add</span>Nova
            </button>
          </div>
          {showFixaForm && (
            <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1">Nome *</label>
                  <input type="text" value={fixaForm.nome} onChange={e => setFixaForm(p => ({ ...p, nome: e.target.value }))} placeholder="ex: Renda"
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1">Valor/mês (€) *</label>
                  <input type="number" step="0.01" value={fixaForm.valor} onChange={e => setFixaForm(p => ({ ...p, valor: e.target.value }))} placeholder="500.00"
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 block mb-1">Categoria</label>
                <input type="text" value={fixaForm.categoria} onChange={e => setFixaForm(p => ({ ...p, categoria: e.target.value }))} placeholder="ex: Instalações"
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" />
              </div>
              <div className="flex gap-2 justify-end">
                <button onClick={() => setShowFixaForm(false)} className="px-3 py-1.5 text-sm text-gray-500">Cancelar</button>
                <button onClick={handleAddFixa} disabled={savingFixa} className="px-4 py-1.5 rounded-lg text-sm font-semibold text-white disabled:opacity-50" style={{ backgroundColor: PRIMARY }}>
                  {savingFixa ? 'A guardar...' : 'Guardar'}
                </button>
              </div>
            </div>
          )}
          {fixas.length === 0 && !showFixaForm ? (
            <p className="text-sm text-gray-400 text-center py-6">Sem despesas fixas</p>
          ) : fixas.map(f => (
            <div key={f.id} className={`bg-white border rounded-xl p-3 flex items-center gap-3 ${!f.ativo ? 'opacity-50' : 'border-gray-100'}`}>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900">{f.nome}</p>
                {f.categoria && <p className="text-xs text-gray-400">{f.categoria}</p>}
              </div>
              <p className="text-sm font-semibold text-red-600">{fmtEuro(f.valor)}</p>
              <button onClick={() => handleToggleFixa(f.id, !f.ativo)} className={`text-xs px-2 py-0.5 rounded-full font-medium ${f.ativo ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-400'}`}>{f.ativo ? 'ativo' : 'inativo'}</button>
              <button onClick={() => handleDeleteFixa(f.id)} className="text-gray-300 hover:text-red-400"><span className="material-symbols-outlined text-[18px]">delete</span></button>
            </div>
          ))}
        </div>
      )}

      {/* ════════════════════════════════════════════════════════ */}
      {/* VARIÁVEIS                                               */}
      {/* ════════════════════════════════════════════════════════ */}
      {sub === 'variaveis' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-gray-700">Despesas variáveis</p>
            <button onClick={() => setShowVarForm(p => !p)} className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg text-white" style={{ backgroundColor: PRIMARY }}>
              <span className="material-symbols-outlined text-[14px]">add</span>Nova
            </button>
          </div>
          {showVarForm && (
            <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1">Nome *</label>
                  <input type="text" value={varForm.nome} onChange={e => setVarForm(p => ({ ...p, nome: e.target.value }))} placeholder="ex: Material"
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1">Valor (€) *</label>
                  <input type="number" step="0.01" value={varForm.valor} onChange={e => setVarForm(p => ({ ...p, valor: e.target.value }))}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1">Data *</label>
                  <input type="date" value={varForm.data} onChange={e => setVarForm(p => ({ ...p, data: e.target.value }))}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1">Categoria</label>
                  <input type="text" value={varForm.categoria} onChange={e => setVarForm(p => ({ ...p, categoria: e.target.value }))}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" />
                </div>
              </div>
              <div className="flex gap-2 justify-end">
                <button onClick={() => setShowVarForm(false)} className="px-3 py-1.5 text-sm text-gray-500">Cancelar</button>
                <button onClick={handleAddVar} disabled={savingVar} className="px-4 py-1.5 rounded-lg text-sm font-semibold text-white disabled:opacity-50" style={{ backgroundColor: PRIMARY }}>
                  {savingVar ? 'A guardar...' : 'Guardar'}
                </button>
              </div>
            </div>
          )}
          {variaveis.length === 0 && !showVarForm ? (
            <p className="text-sm text-gray-400 text-center py-6">Sem despesas variáveis</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-gray-400 border-b border-gray-100">
                    <th className="text-left pb-2 font-medium">Nome</th>
                    <th className="text-left pb-2 font-medium">Categoria</th>
                    <th className="text-left pb-2 font-medium">Data</th>
                    <th className="text-right pb-2 font-medium">Valor</th>
                    <th className="pb-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {variaveis.map(v => (
                    <tr key={v.id} className="hover:bg-gray-50">
                      <td className="py-2 font-medium text-gray-900">{v.nome}</td>
                      <td className="py-2 text-gray-500">{v.categoria ?? '—'}</td>
                      <td className="py-2 text-gray-500">{new Date(v.data + 'T12:00:00').toLocaleDateString('pt-PT')}</td>
                      <td className="py-2 text-right text-red-600 font-medium">{fmtEuro(v.valor)}</td>
                      <td className="py-2 text-right">
                        <button onClick={() => handleDeleteVar(v.id)} className="text-gray-300 hover:text-red-400">
                          <span className="material-symbols-outlined text-[16px]">delete</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
