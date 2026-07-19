'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import type {
  CRMPessoalMes, CRMPessoalCartao, CRMPessoalCredito,
  CRMPessoalPoupanca, CRMPessoalDespesa, CRMPessoalDivida, CRMPessoalDividaHist
} from '../types'
import { MESES, fmtEuro, fmtPct, fmtData, PRIMARY, GOLD } from '../types'

const ANO = new Date().getFullYear()
const MES = new Date().getMonth() + 1

type SubTab = 'resumo' | 'meses' | 'cartoes' | 'creditos' | 'poupancas' | 'despesas' | 'dividas'

// ── Alertas ──────────────────────────────────────────────────
function calcAlertas(
  meses: CRMPessoalMes[], cartoes: CRMPessoalCartao[],
  creditos: CRMPessoalCredito[], poupancas: CRMPessoalPoupanca[]
) {
  const alertas: { tipo: 'erro' | 'aviso' | 'ok'; msg: string }[] = []
  const mesAtual = meses.find(m => m.ano === ANO && m.mes === MES)
  const mesAnterior = meses.find(m => {
    const prevMes = MES === 1 ? 12 : MES - 1
    const prevAno = MES === 1 ? ANO - 1 : ANO
    return m.ano === prevAno && m.mes === prevMes
  })

  if (mesAtual) {
    const totalDespesas = mesAtual.despesas
    if (mesAtual.receita < totalDespesas) alertas.push({ tipo: 'erro', msg: 'Mês no vermelho — despesas superam o rendimento' })
    if (mesAtual.poupanca < (mesAnterior?.poupanca ?? 0)) alertas.push({ tipo: 'aviso', msg: 'Poupança mensal abaixo do mês anterior' })
  }

  cartoes.filter(c => c.ativo).forEach(c => {
    const pct = c.limite > 0 ? (c.saldo_usado / c.limite) * 100 : 0
    if (pct >= 90) alertas.push({ tipo: 'erro', msg: `Cartão "${c.nome}" acima de 90% do limite (${fmtPct(pct)})` })
    else if (pct >= 70) alertas.push({ tipo: 'aviso', msg: `Cartão "${c.nome}" acima de 70% do limite (${fmtPct(pct)})` })
  })

  return alertas
}

// ── Cálculos ──────────────────────────────────────────────────
function calcResumo(
  meses: CRMPessoalMes[], cartoes: CRMPessoalCartao[],
  creditos: CRMPessoalCredito[], poupancas: CRMPessoalPoupanca[]
) {
  const mesAtual = meses.find(m => m.ano === ANO && m.mes === MES)
  const rendimento = mesAtual?.receita ?? 0
  const totalPrestacoes = creditos.filter(c => c.estado === 'ativo').reduce((s, c) => s + c.prestacao_mensal, 0)
  const totalJurosCartoes = cartoes.filter(c => c.ativo).reduce((s, c) => s + (c.saldo_usado * c.taxa_juros / 100), 0)
  const totalDividaCartoes = cartoes.filter(c => c.ativo).reduce((s, c) => s + c.saldo_usado, 0)
  const totalDividaCreditos = creditos.filter(c => c.estado === 'ativo').reduce((s, c) => s + (c.valor_total - c.valor_pago), 0)
  const totalPoupancas = poupancas.reduce((s, p) => s + p.valor_atual, 0)
  const pctComprometido = rendimento > 0 ? (totalPrestacoes / rendimento) * 100 : 0
  const taxaPoupanca = rendimento > 0 && mesAtual ? (mesAtual.poupanca / rendimento) * 100 : 0

  return {
    rendimento, totalPrestacoes, totalJurosCartoes,
    totalDividaCartoes, totalDividaCreditos, totalPoupancas,
    pctComprometido, taxaPoupanca,
  }
}

const SUB_TABS: { id: SubTab; label: string }[] = [
  { id: 'resumo', label: 'Resumo' },
  { id: 'meses', label: 'Meses' },
  { id: 'cartoes', label: 'Cartões' },
  { id: 'creditos', label: 'Créditos' },
  { id: 'poupancas', label: 'Poupanças' },
  { id: 'despesas', label: 'Despesas' },
  { id: 'dividas', label: 'Dívidas' },
]

export default function PessoalTab({ clienteId }: { clienteId: string }) {
  const supabase = createClient()
  const [sub, setSub] = useState<SubTab>('resumo')
  const [loading, setLoading] = useState(true)

  const [meses, setMeses] = useState<CRMPessoalMes[]>([])
  const [cartoes, setCartoes] = useState<CRMPessoalCartao[]>([])
  const [creditos, setCreditos] = useState<CRMPessoalCredito[]>([])
  const [poupancas, setPoupancas] = useState<CRMPessoalPoupanca[]>([])
  const [despesas, setDespesas] = useState<CRMPessoalDespesa[]>([])
  const [dividas, setDividas] = useState<CRMPessoalDivida[]>([])
  const [hist, setHist] = useState<Record<string, CRMPessoalDividaHist[]>>({})

  // Forms
  const [mesForm, setMesForm] = useState({ ano: ANO, mes: MES, receita: '', despesas: '', poupanca: '', notas: '' })
  const [cartaoForm, setCartaoForm] = useState({ nome: '', limite: '', saldo_usado: '', taxa_juros: '' })
  const [creditoForm, setCreditoForm] = useState({ nome: '', valor_total: '', prestacao_mensal: '', taxa_juros: '', data_inicio: '' })
  const [poupancaForm, setPoupancaForm] = useState({ nome: '', valor_atual: '', objetivo: '', data_objetivo: '' })
  const [despForm, setDespForm] = useState({ nome: '', valor: '', data: new Date().toISOString().split('T')[0], categoria: '' })
  const [dividaForm, setDividaForm] = useState({ nome: '', valor_total: '', prazo: '' })
  const [pagForm, setPagForm] = useState<Record<string, { valor: string; data: string; notas: string }>>({})

  const [showForms, setShowForms] = useState<Record<string, boolean>>({})
  const [expandedDivida, setExpandedDivida] = useState<string | null>(null)
  const [saving, setSaving] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([
      supabase.from('crm_pessoal_meses').select('*').eq('cliente_id', clienteId).order('ano', { ascending: false }).order('mes', { ascending: false }),
      supabase.from('crm_pessoal_cartoes').select('*').eq('cliente_id', clienteId).order('nome'),
      supabase.from('crm_pessoal_creditos').select('*').eq('cliente_id', clienteId).order('created_at', { ascending: false }),
      supabase.from('crm_pessoal_poupancas').select('*').eq('cliente_id', clienteId).order('nome'),
      supabase.from('crm_pessoal_despesas').select('*').eq('cliente_id', clienteId).order('data', { ascending: false }),
      supabase.from('crm_pessoal_dividas').select('*').eq('cliente_id', clienteId).order('created_at', { ascending: false }),
    ]).then(([m, c, cr, p, d, dv]) => {
      setMeses(m.data ?? [])
      setCartoes(c.data ?? [])
      setCreditos(cr.data ?? [])
      setPoupancas(p.data ?? [])
      setDespesas(d.data ?? [])
      setDividas(dv.data ?? [])
      setLoading(false)
    })
  }, [clienteId])

  const toggleForm = (key: string) => setShowForms(p => ({ ...p, [key]: !p[key] }))

  // ── Handlers ────────────────────────────────────────────────

  const saveMes = async () => {
    setSaving('mes')
    const payload = { cliente_id: clienteId, ano: mesForm.ano, mes: mesForm.mes, receita: +mesForm.receita || 0, despesas: +mesForm.despesas || 0, poupanca: +mesForm.poupanca || 0, notas: mesForm.notas || null }
    const ex = meses.find(m => m.ano === mesForm.ano && m.mes === mesForm.mes)
    if (ex) {
      const { data } = await supabase.from('crm_pessoal_meses').update(payload).eq('id', ex.id).select().single()
      if (data) setMeses(p => p.map(m => m.id === data.id ? data : m))
    } else {
      const { data } = await supabase.from('crm_pessoal_meses').insert(payload).select().single()
      if (data) setMeses(p => [data, ...p].sort((a, b) => b.ano !== a.ano ? b.ano - a.ano : b.mes - a.mes))
    }
    setSaving(null)
  }

  const saveCartao = async () => {
    setSaving('cartao')
    const { data } = await supabase.from('crm_pessoal_cartoes').insert({ cliente_id: clienteId, nome: cartaoForm.nome.trim(), limite: +cartaoForm.limite, saldo_usado: +cartaoForm.saldo_usado || 0, taxa_juros: +cartaoForm.taxa_juros || 0 }).select().single()
    if (data) { setCartoes(p => [...p, data].sort((a, b) => a.nome.localeCompare(b.nome))); setCartaoForm({ nome: '', limite: '', saldo_usado: '', taxa_juros: '' }); toggleForm('cartao') }
    setSaving(null)
  }

  const updateCartao = async (id: string, field: string, value: number | boolean) => {
    await supabase.from('crm_pessoal_cartoes').update({ [field]: value }).eq('id', id)
    setCartoes(p => p.map(c => c.id === id ? { ...c, [field]: value } : c))
  }

  const deleteCartao = async (id: string) => {
    await supabase.from('crm_pessoal_cartoes').delete().eq('id', id)
    setCartoes(p => p.filter(c => c.id !== id))
  }

  const saveCredito = async () => {
    setSaving('credito')
    const { data } = await supabase.from('crm_pessoal_creditos').insert({ cliente_id: clienteId, nome: creditoForm.nome.trim(), valor_total: +creditoForm.valor_total, prestacao_mensal: +creditoForm.prestacao_mensal, taxa_juros: +creditoForm.taxa_juros || 0, data_inicio: creditoForm.data_inicio || null }).select().single()
    if (data) { setCreditos(p => [data, ...p]); setCreditoForm({ nome: '', valor_total: '', prestacao_mensal: '', taxa_juros: '', data_inicio: '' }); toggleForm('credito') }
    setSaving(null)
  }

  const updateCreditoPago = async (id: string, valor_pago: number) => {
    const cr = creditos.find(c => c.id === id)
    if (!cr) return
    const estado = valor_pago >= cr.valor_total ? 'pago' : 'ativo'
    await supabase.from('crm_pessoal_creditos').update({ valor_pago, estado }).eq('id', id)
    setCreditos(p => p.map(c => c.id === id ? { ...c, valor_pago, estado } : c))
  }

  const deleteCredito = async (id: string) => {
    await supabase.from('crm_pessoal_creditos').delete().eq('id', id)
    setCreditos(p => p.filter(c => c.id !== id))
  }

  const savePoupanca = async () => {
    setSaving('poupanca')
    const { data } = await supabase.from('crm_pessoal_poupancas').insert({ cliente_id: clienteId, nome: poupancaForm.nome.trim(), valor_atual: +poupancaForm.valor_atual || 0, objetivo: poupancaForm.objetivo ? +poupancaForm.objetivo : null, data_objetivo: poupancaForm.data_objetivo || null }).select().single()
    if (data) { setPoupancas(p => [...p, data].sort((a, b) => a.nome.localeCompare(b.nome))); setPoupancaForm({ nome: '', valor_atual: '', objetivo: '', data_objetivo: '' }); toggleForm('poupanca') }
    setSaving(null)
  }

  const updatePoupanca = async (id: string, valor_atual: number) => {
    await supabase.from('crm_pessoal_poupancas').update({ valor_atual }).eq('id', id)
    setPoupancas(p => p.map(c => c.id === id ? { ...c, valor_atual } : c))
  }

  const deletePoupanca = async (id: string) => {
    await supabase.from('crm_pessoal_poupancas').delete().eq('id', id)
    setPoupancas(p => p.filter(c => c.id !== id))
  }

  const saveDesp = async () => {
    setSaving('desp')
    const { data } = await supabase.from('crm_pessoal_despesas').insert({ cliente_id: clienteId, nome: despForm.nome.trim(), valor: +despForm.valor, data: despForm.data, categoria: despForm.categoria || null }).select().single()
    if (data) { setDespesas(p => [data, ...p]); setDespForm({ nome: '', valor: '', data: new Date().toISOString().split('T')[0], categoria: '' }); toggleForm('desp') }
    setSaving(null)
  }

  const deleteDesp = async (id: string) => {
    await supabase.from('crm_pessoal_despesas').delete().eq('id', id)
    setDespesas(p => p.filter(d => d.id !== id))
  }

  const saveDivida = async () => {
    setSaving('divida')
    const { data } = await supabase.from('crm_pessoal_dividas').insert({ cliente_id: clienteId, nome: dividaForm.nome.trim(), valor_total: +dividaForm.valor_total, prazo: dividaForm.prazo || null }).select().single()
    if (data) { setDividas(p => [data, ...p]); setDividaForm({ nome: '', valor_total: '', prazo: '' }); toggleForm('divida') }
    setSaving(null)
  }

  const loadHist = async (dividaId: string) => {
    if (hist[dividaId]) return
    const { data } = await supabase.from('crm_pessoal_dividas_hist').select('*').eq('divida_id', dividaId).order('data', { ascending: false })
    setHist(p => ({ ...p, [dividaId]: data ?? [] }))
  }

  const savePagamento = async (dividaId: string) => {
    const pag = pagForm[dividaId]
    if (!pag?.valor || !pag?.data) return
    setSaving(dividaId)
    const valor = +pag.valor
    const { data: h } = await supabase.from('crm_pessoal_dividas_hist').insert({ divida_id: dividaId, valor, data: pag.data, notas: pag.notas || null }).select().single()
    if (h) {
      setHist(p => ({ ...p, [dividaId]: [h, ...(p[dividaId] ?? [])] }))
      const d = dividas.find(d => d.id === dividaId)
      if (d) {
        const novoValorPago = d.valor_pago + valor
        const estado = novoValorPago >= d.valor_total ? 'paga' : 'ativa'
        await supabase.from('crm_pessoal_dividas').update({ valor_pago: novoValorPago, estado }).eq('id', dividaId)
        setDividas(p => p.map(d => d.id === dividaId ? { ...d, valor_pago: novoValorPago, estado } : d))
      }
      setPagForm(p => ({ ...p, [dividaId]: { valor: '', data: new Date().toISOString().split('T')[0], notas: '' } }))
    }
    setSaving(null)
  }

  if (loading) return <div className="text-sm text-gray-400 py-8 text-center">A carregar...</div>

  const alertas = calcAlertas(meses, cartoes, creditos, poupancas)
  const resumo = calcResumo(meses, cartoes, creditos, poupancas)

  return (
    <div className="max-w-3xl space-y-4">
      {/* Alertas */}
      {alertas.length > 0 && (
        <div className="space-y-2">
          {alertas.map((a, i) => (
            <div key={i} className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium ${a.tipo === 'erro' ? 'bg-red-50 text-red-700 border border-red-100' : 'bg-amber-50 text-amber-700 border border-amber-100'}`}>
              <span className="material-symbols-outlined text-[16px]">{a.tipo === 'erro' ? 'error' : 'warning'}</span>
              {a.msg}
            </div>
          ))}
        </div>
      )}

      {/* Sub-tabs */}
      <div className="flex gap-1 bg-gray-100 rounded-xl p-1 flex-wrap">
        {SUB_TABS.map(t => (
          <button key={t.id} onClick={() => setSub(t.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${sub === t.id ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* ── RESUMO ── */}
      {sub === 'resumo' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: 'Rendimento (mês atual)', value: fmtEuro(resumo.rendimento), icon: 'payments', color: 'text-green-700' },
              { label: 'Prestações mensais', value: fmtEuro(resumo.totalPrestacoes), icon: 'credit_card', color: 'text-red-600' },
              { label: 'Juros mensais (cartões)', value: fmtEuro(resumo.totalJurosCartoes), icon: 'percent', color: 'text-orange-600' },
              { label: 'Total poupanças', value: fmtEuro(resumo.totalPoupancas), icon: 'savings', color: 'text-blue-700' },
              { label: 'Dívida total (cartões)', value: fmtEuro(resumo.totalDividaCartoes), icon: 'credit_card_off', color: 'text-red-500' },
              { label: 'Dívida total (créditos)', value: fmtEuro(resumo.totalDividaCreditos), icon: 'account_balance', color: 'text-red-500' },
            ].map(card => (
              <div key={card.label} className="bg-white border border-gray-100 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-1">
                  <span className="material-symbols-outlined text-[18px] text-gray-400">{card.icon}</span>
                  <p className="text-xs text-gray-500">{card.label}</p>
                </div>
                <p className={`text-xl font-bold ${card.color}`}>{card.value}</p>
              </div>
            ))}
          </div>

          <div className="bg-white border border-gray-100 rounded-xl p-4 space-y-3">
            <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Rácios</p>
            {[
              { label: '% ordenado comprometido em créditos', value: resumo.pctComprometido, warning: 35, danger: 50 },
              { label: 'Taxa de poupança mensal', value: resumo.taxaPoupanca, warning: 0, danger: -1, invert: true },
            ].map(r => (
              <div key={r.label}>
                <div className="flex justify-between mb-1">
                  <span className="text-xs text-gray-600">{r.label}</span>
                  <span className={`text-xs font-bold ${r.invert ? (r.value >= 20 ? 'text-green-700' : r.value >= 10 ? 'text-amber-600' : 'text-red-500') : (r.value >= r.danger ? 'text-red-500' : r.value >= r.warning ? 'text-amber-600' : 'text-green-700')}`}>
                    {fmtPct(r.value)}
                  </span>
                </div>
                <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div className="h-full rounded-full transition-all"
                    style={{ width: `${Math.min(100, r.value)}%`, backgroundColor: r.invert ? (r.value >= 20 ? '#16a34a' : r.value >= 10 ? '#d97706' : '#dc2626') : (r.value >= (r.danger ?? 50) ? '#dc2626' : r.value >= (r.warning ?? 35) ? '#d97706' : '#16a34a') }} />
                </div>
              </div>
            ))}
          </div>

          {/* Projeção dívidas */}
          {creditos.filter(c => c.estado === 'ativo').length > 0 && (
            <div className="bg-white border border-gray-100 rounded-xl p-4">
              <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-3">Projeção de pagamento</p>
              {creditos.filter(c => c.estado === 'ativo').map(cr => {
                const restante = cr.valor_total - cr.valor_pago
                const jurosMensal = restante * (cr.taxa_juros / 100)
                const pagamentoLiquido = cr.prestacao_mensal - jurosMensal
                const mesesRestantes = pagamentoLiquido > 0 ? Math.ceil(restante / pagamentoLiquido) : null
                const dataFim = mesesRestantes ? new Date(Date.now() + mesesRestantes * 30 * 24 * 60 * 60 * 1000) : null
                return (
                  <div key={cr.id} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
                    <div>
                      <p className="text-sm font-medium text-gray-800">{cr.nome}</p>
                      <p className="text-xs text-gray-400">{fmtEuro(restante)} em dívida</p>
                    </div>
                    <div className="text-right">
                      {mesesRestantes ? (
                        <>
                          <p className="text-sm font-semibold text-gray-800">{mesesRestantes} meses</p>
                          <p className="text-xs text-gray-400">{dataFim?.toLocaleDateString('pt-PT', { month: 'short', year: 'numeric' })}</p>
                        </>
                      ) : <p className="text-xs text-gray-400">Indefinido</p>}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* ── MESES ── */}
      {sub === 'meses' && (
        <div className="space-y-4">
          <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3">
            <p className="text-xs font-semibold text-gray-600">Registar mês</p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-gray-500 block mb-1">Ano</label>
                <input type="number" value={mesForm.ano} onChange={e => setMesForm(p => ({ ...p, ano: +e.target.value || ANO }))}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" />
              </div>
              <div>
                <label className="text-xs text-gray-500 block mb-1">Mês</label>
                <select value={mesForm.mes} onChange={e => setMesForm(p => ({ ...p, mes: +e.target.value }))}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none">
                  {MESES.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {[['receita', 'Rendimento (€)'], ['despesas', 'Despesas (€)'], ['poupanca', 'Poupança (€)']].map(([k, l]) => (
                <div key={k}>
                  <label className="text-xs text-gray-500 block mb-1">{l}</label>
                  <input type="number" step="0.01" value={(mesForm as unknown as Record<string, string>)[k]} onChange={e => setMesForm(p => ({ ...p, [k]: e.target.value }))}
                    placeholder="0.00" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" />
                </div>
              ))}
            </div>
            <button onClick={saveMes} disabled={saving === 'mes'}
              className="px-4 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-50" style={{ backgroundColor: PRIMARY }}>
              {saving === 'mes' ? 'A guardar...' : meses.find(m => m.ano === mesForm.ano && m.mes === mesForm.mes) ? 'Atualizar' : 'Guardar'}
            </button>
          </div>
          {meses.length === 0 ? <p className="text-sm text-gray-400 text-center py-6">Sem dados</p> : (
            <table className="w-full text-sm">
              <thead><tr className="text-xs text-gray-400 border-b border-gray-100">
                <th className="text-left pb-2 font-medium">Mês</th>
                <th className="text-right pb-2 font-medium">Rendimento</th>
                <th className="text-right pb-2 font-medium">Despesas</th>
                <th className="text-right pb-2 font-medium">Poupança</th>
                <th className="text-right pb-2 font-medium">Saldo</th>
                <th className="pb-2" />
              </tr></thead>
              <tbody className="divide-y divide-gray-50">
                {meses.map(m => {
                  const saldo = m.receita - m.despesas
                  return (
                    <tr key={m.id} className="hover:bg-gray-50">
                      <td className="py-2 font-medium">{MESES[m.mes - 1]} {m.ano}</td>
                      <td className="py-2 text-right text-green-700">{fmtEuro(m.receita)}</td>
                      <td className="py-2 text-right text-red-500">{fmtEuro(m.despesas)}</td>
                      <td className="py-2 text-right text-blue-700">{fmtEuro(m.poupanca)}</td>
                      <td className={`py-2 text-right font-semibold ${saldo >= 0 ? 'text-green-700' : 'text-red-500'}`}>{fmtEuro(saldo)}</td>
                      <td className="py-2 text-right">
                        <button onClick={() => { supabase.from('crm_pessoal_meses').delete().eq('id', m.id); setMeses(p => p.filter(x => x.id !== m.id)) }}
                          className="text-gray-300 hover:text-red-400"><span className="material-symbols-outlined text-[16px]">delete</span></button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ── CARTÕES ── */}
      {sub === 'cartoes' && (
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <p className="text-xs text-gray-500">Juros mensais totais: <span className="font-semibold text-orange-600">{fmtEuro(resumo.totalJurosCartoes)}</span></p>
            <button onClick={() => toggleForm('cartao')} className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg text-white" style={{ backgroundColor: PRIMARY }}>
              <span className="material-symbols-outlined text-[14px]">add</span>Novo cartão
            </button>
          </div>
          {showForms.cartao && (
            <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-xs text-gray-600 block mb-1">Nome *</label>
                  <input value={cartaoForm.nome} onChange={e => setCartaoForm(p => ({ ...p, nome: e.target.value }))} placeholder="ex: Visa Millennium" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" /></div>
                <div><label className="text-xs text-gray-600 block mb-1">Limite (€) *</label>
                  <input type="number" value={cartaoForm.limite} onChange={e => setCartaoForm(p => ({ ...p, limite: e.target.value }))} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" /></div>
                <div><label className="text-xs text-gray-600 block mb-1">Saldo usado (€)</label>
                  <input type="number" value={cartaoForm.saldo_usado} onChange={e => setCartaoForm(p => ({ ...p, saldo_usado: e.target.value }))} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" /></div>
                <div><label className="text-xs text-gray-600 block mb-1">Taxa juros mensal (%)</label>
                  <input type="number" step="0.01" value={cartaoForm.taxa_juros} onChange={e => setCartaoForm(p => ({ ...p, taxa_juros: e.target.value }))} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" /></div>
              </div>
              <div className="flex gap-2 justify-end">
                <button onClick={() => toggleForm('cartao')} className="px-3 py-1.5 text-sm text-gray-500">Cancelar</button>
                <button onClick={saveCartao} disabled={saving === 'cartao' || !cartaoForm.nome || !cartaoForm.limite}
                  className="px-4 py-1.5 rounded-lg text-sm font-semibold text-white disabled:opacity-50" style={{ backgroundColor: PRIMARY }}>
                  {saving === 'cartao' ? '...' : 'Guardar'}
                </button>
              </div>
            </div>
          )}
          {cartoes.length === 0 && !showForms.cartao && <p className="text-sm text-gray-400 text-center py-6">Sem cartões</p>}
          {cartoes.map(c => {
            const pct = c.limite > 0 ? (c.saldo_usado / c.limite) * 100 : 0
            const juros = c.saldo_usado * c.taxa_juros / 100
            const alertColor = pct >= 90 ? '#dc2626' : pct >= 70 ? '#d97706' : PRIMARY
            return (
              <div key={c.id} className="bg-white border border-gray-100 rounded-xl p-4">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <p className="text-sm font-semibold text-gray-900">{c.nome}</p>
                    <p className="text-xs text-gray-400">Limite: {fmtEuro(c.limite)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => updateCartao(c.id, 'ativo', !c.ativo)}
                      className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${c.ativo ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-400'}`}>
                      {c.ativo ? 'ativo' : 'inativo'}
                    </button>
                    <button onClick={() => deleteCartao(c.id)} className="text-gray-300 hover:text-red-400">
                      <span className="material-symbols-outlined text-[18px]">delete</span>
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3 mb-3 text-center">
                  <div>
                    <p className="text-xs text-gray-400">Saldo usado</p>
                    <p className="text-sm font-bold text-gray-800">{fmtEuro(c.saldo_usado)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400">Disponível</p>
                    <p className="text-sm font-bold text-green-700">{fmtEuro(c.limite - c.saldo_usado)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400">Juros/mês</p>
                    <p className="text-sm font-bold text-orange-600">{fmtEuro(juros)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 mb-1">
                  <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, pct)}%`, backgroundColor: alertColor }} />
                  </div>
                  <span className="text-xs font-semibold" style={{ color: alertColor }}>{fmtPct(pct)}</span>
                </div>
                <div className="flex items-center gap-2 mt-2">
                  <label className="text-xs text-gray-500">Atualizar saldo:</label>
                  <input type="number" step="0.01" defaultValue={c.saldo_usado}
                    onBlur={e => updateCartao(c.id, 'saldo_usado', +e.target.value)}
                    className="w-28 border border-gray-200 rounded px-2 py-1 text-xs focus:outline-none" />
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* ── CRÉDITOS ── */}
      {sub === 'creditos' && (
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <p className="text-xs text-gray-500">Prestações mensais: <span className="font-semibold text-red-600">{fmtEuro(resumo.totalPrestacoes)}</span></p>
            <button onClick={() => toggleForm('credito')} className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg text-white" style={{ backgroundColor: PRIMARY }}>
              <span className="material-symbols-outlined text-[14px]">add</span>Novo crédito
            </button>
          </div>
          {showForms.credito && (
            <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-xs text-gray-600 block mb-1">Nome *</label>
                  <input value={creditoForm.nome} onChange={e => setCreditoForm(p => ({ ...p, nome: e.target.value }))} placeholder="ex: Crédito pessoal BPI" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" /></div>
                <div><label className="text-xs text-gray-600 block mb-1">Valor total (€) *</label>
                  <input type="number" value={creditoForm.valor_total} onChange={e => setCreditoForm(p => ({ ...p, valor_total: e.target.value }))} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" /></div>
                <div><label className="text-xs text-gray-600 block mb-1">Prestação mensal (€) *</label>
                  <input type="number" value={creditoForm.prestacao_mensal} onChange={e => setCreditoForm(p => ({ ...p, prestacao_mensal: e.target.value }))} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" /></div>
                <div><label className="text-xs text-gray-600 block mb-1">Taxa juros mensal (%)</label>
                  <input type="number" step="0.01" value={creditoForm.taxa_juros} onChange={e => setCreditoForm(p => ({ ...p, taxa_juros: e.target.value }))} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" /></div>
                <div><label className="text-xs text-gray-600 block mb-1">Data início</label>
                  <input type="date" value={creditoForm.data_inicio} onChange={e => setCreditoForm(p => ({ ...p, data_inicio: e.target.value }))} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" /></div>
              </div>
              <div className="flex gap-2 justify-end">
                <button onClick={() => toggleForm('credito')} className="px-3 py-1.5 text-sm text-gray-500">Cancelar</button>
                <button onClick={saveCredito} disabled={saving === 'credito' || !creditoForm.nome || !creditoForm.valor_total || !creditoForm.prestacao_mensal}
                  className="px-4 py-1.5 rounded-lg text-sm font-semibold text-white disabled:opacity-50" style={{ backgroundColor: PRIMARY }}>
                  {saving === 'credito' ? '...' : 'Guardar'}
                </button>
              </div>
            </div>
          )}
          {creditos.length === 0 && !showForms.credito && <p className="text-sm text-gray-400 text-center py-6">Sem créditos</p>}
          {creditos.map(cr => {
            const restante = cr.valor_total - cr.valor_pago
            const pct = cr.valor_total > 0 ? (cr.valor_pago / cr.valor_total) * 100 : 0
            const jurosMensal = restante * (cr.taxa_juros / 100)
            const pagLiquido = cr.prestacao_mensal - jurosMensal
            const mesesRestantes = pagLiquido > 0 ? Math.ceil(restante / pagLiquido) : null
            return (
              <div key={cr.id} className="bg-white border border-gray-100 rounded-xl p-4">
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <p className="text-sm font-semibold text-gray-900">{cr.nome}</p>
                    {cr.data_inicio && <p className="text-xs text-gray-400">Desde {fmtData(cr.data_inicio)}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${cr.estado === 'pago' ? 'bg-green-100 text-green-700' : 'bg-red-50 text-red-600'}`}>{cr.estado}</span>
                    <button onClick={() => deleteCredito(cr.id)} className="text-gray-300 hover:text-red-400"><span className="material-symbols-outlined text-[18px]">delete</span></button>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3 text-center mb-3">
                  <div><p className="text-xs text-gray-400">Prestação</p><p className="text-sm font-bold text-red-600">{fmtEuro(cr.prestacao_mensal)}</p></div>
                  <div><p className="text-xs text-gray-400">Restante</p><p className="text-sm font-bold text-gray-800">{fmtEuro(restante)}</p></div>
                  <div><p className="text-xs text-gray-400">Prazo estimado</p><p className="text-sm font-bold text-gray-800">{mesesRestantes ? `${mesesRestantes}m` : '—'}</p></div>
                </div>
                <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden mb-2">
                  <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: PRIMARY }} />
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-xs text-gray-500">Valor já pago:</label>
                  <input type="number" step="0.01" defaultValue={cr.valor_pago}
                    onBlur={e => updateCreditoPago(cr.id, +e.target.value)}
                    className="w-28 border border-gray-200 rounded px-2 py-1 text-xs focus:outline-none" />
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* ── POUPANÇAS ── */}
      {sub === 'poupancas' && (
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <p className="text-xs text-gray-500">Total poupado: <span className="font-semibold text-blue-700">{fmtEuro(resumo.totalPoupancas)}</span></p>
            <button onClick={() => toggleForm('poupanca')} className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg text-white" style={{ backgroundColor: PRIMARY }}>
              <span className="material-symbols-outlined text-[14px]">add</span>Nova poupança
            </button>
          </div>
          {showForms.poupanca && (
            <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-xs text-gray-600 block mb-1">Nome *</label>
                  <input value={poupancaForm.nome} onChange={e => setPoupancaForm(p => ({ ...p, nome: e.target.value }))} placeholder="ex: Fundo emergência" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" /></div>
                <div><label className="text-xs text-gray-600 block mb-1">Valor atual (€)</label>
                  <input type="number" value={poupancaForm.valor_atual} onChange={e => setPoupancaForm(p => ({ ...p, valor_atual: e.target.value }))} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" /></div>
                <div><label className="text-xs text-gray-600 block mb-1">Objetivo (€)</label>
                  <input type="number" value={poupancaForm.objetivo} onChange={e => setPoupancaForm(p => ({ ...p, objetivo: e.target.value }))} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" /></div>
                <div><label className="text-xs text-gray-600 block mb-1">Data objetivo</label>
                  <input type="date" value={poupancaForm.data_objetivo} onChange={e => setPoupancaForm(p => ({ ...p, data_objetivo: e.target.value }))} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" /></div>
              </div>
              <div className="flex gap-2 justify-end">
                <button onClick={() => toggleForm('poupanca')} className="px-3 py-1.5 text-sm text-gray-500">Cancelar</button>
                <button onClick={savePoupanca} disabled={saving === 'poupanca' || !poupancaForm.nome}
                  className="px-4 py-1.5 rounded-lg text-sm font-semibold text-white disabled:opacity-50" style={{ backgroundColor: PRIMARY }}>
                  {saving === 'poupanca' ? '...' : 'Guardar'}
                </button>
              </div>
            </div>
          )}
          {poupancas.length === 0 && !showForms.poupanca && <p className="text-sm text-gray-400 text-center py-6">Sem poupanças</p>}
          {poupancas.map(p => {
            const pct = p.objetivo && p.objetivo > 0 ? Math.min(100, (p.valor_atual / p.objetivo) * 100) : null
            return (
              <div key={p.id} className="bg-white border border-gray-100 rounded-xl p-4">
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <p className="text-sm font-semibold text-gray-900">{p.nome}</p>
                    {p.data_objetivo && <p className="text-xs text-gray-400">Objetivo: {fmtData(p.data_objetivo)}</p>}
                  </div>
                  <button onClick={() => deletePoupanca(p.id)} className="text-gray-300 hover:text-red-400"><span className="material-symbols-outlined text-[18px]">delete</span></button>
                </div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xl font-bold text-blue-700">{fmtEuro(p.valor_atual)}</span>
                  {p.objetivo && <span className="text-sm text-gray-400">/ {fmtEuro(p.objetivo)}</span>}
                </div>
                {pct !== null && (
                  <>
                    <div className="h-2 bg-gray-100 rounded-full overflow-hidden mb-1">
                      <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: GOLD }} />
                    </div>
                    <p className="text-xs text-right text-gray-400">{fmtPct(pct)}</p>
                  </>
                )}
                <div className="flex items-center gap-2 mt-2">
                  <label className="text-xs text-gray-500">Atualizar valor:</label>
                  <input type="number" step="0.01" defaultValue={p.valor_atual}
                    onBlur={e => updatePoupanca(p.id, +e.target.value)}
                    className="w-28 border border-gray-200 rounded px-2 py-1 text-xs focus:outline-none" />
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* ── DESPESAS ── */}
      {sub === 'despesas' && (
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-semibold text-gray-700">Despesas</h3>
            <button onClick={() => toggleForm('desp')} className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg text-white" style={{ backgroundColor: PRIMARY }}>
              <span className="material-symbols-outlined text-[14px]">add</span>Nova
            </button>
          </div>
          {showForms.desp && (
            <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-xs text-gray-600 block mb-1">Nome *</label>
                  <input value={despForm.nome} onChange={e => setDespForm(p => ({ ...p, nome: e.target.value }))} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" /></div>
                <div><label className="text-xs text-gray-600 block mb-1">Valor (€) *</label>
                  <input type="number" step="0.01" value={despForm.valor} onChange={e => setDespForm(p => ({ ...p, valor: e.target.value }))} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" /></div>
                <div><label className="text-xs text-gray-600 block mb-1">Data *</label>
                  <input type="date" value={despForm.data} onChange={e => setDespForm(p => ({ ...p, data: e.target.value }))} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" /></div>
                <div><label className="text-xs text-gray-600 block mb-1">Categoria</label>
                  <input value={despForm.categoria} onChange={e => setDespForm(p => ({ ...p, categoria: e.target.value }))} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" /></div>
              </div>
              <div className="flex gap-2 justify-end">
                <button onClick={() => toggleForm('desp')} className="px-3 py-1.5 text-sm text-gray-500">Cancelar</button>
                <button onClick={saveDesp} disabled={saving === 'desp' || !despForm.nome || !despForm.valor}
                  className="px-4 py-1.5 rounded-lg text-sm font-semibold text-white disabled:opacity-50" style={{ backgroundColor: PRIMARY }}>
                  {saving === 'desp' ? '...' : 'Guardar'}
                </button>
              </div>
            </div>
          )}
          {despesas.length === 0 && !showForms.desp ? <p className="text-sm text-gray-400 text-center py-6">Sem despesas</p> : (
            <table className="w-full text-sm">
              <thead><tr className="text-xs text-gray-400 border-b border-gray-100">
                <th className="text-left pb-2 font-medium">Nome</th>
                <th className="text-left pb-2 font-medium">Categoria</th>
                <th className="text-left pb-2 font-medium">Data</th>
                <th className="text-right pb-2 font-medium">Valor</th>
                <th className="pb-2" />
              </tr></thead>
              <tbody className="divide-y divide-gray-50">
                {despesas.map(d => (
                  <tr key={d.id} className="hover:bg-gray-50">
                    <td className="py-2 font-medium text-gray-900">{d.nome}</td>
                    <td className="py-2 text-gray-500">{d.categoria ?? '—'}</td>
                    <td className="py-2 text-gray-500">{new Date(d.data + 'T12:00:00').toLocaleDateString('pt-PT')}</td>
                    <td className="py-2 text-right text-red-600 font-medium">{fmtEuro(d.valor)}</td>
                    <td className="py-2 text-right"><button onClick={() => deleteDesp(d.id)} className="text-gray-300 hover:text-red-400"><span className="material-symbols-outlined text-[16px]">delete</span></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ── DÍVIDAS ── */}
      {sub === 'dividas' && (
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-semibold text-gray-700">Dívidas</h3>
            <button onClick={() => toggleForm('divida')} className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg text-white" style={{ backgroundColor: PRIMARY }}>
              <span className="material-symbols-outlined text-[14px]">add</span>Nova
            </button>
          </div>
          {showForms.divida && (
            <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-xs text-gray-600 block mb-1">Nome *</label>
                  <input value={dividaForm.nome} onChange={e => setDividaForm(p => ({ ...p, nome: e.target.value }))} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" /></div>
                <div><label className="text-xs text-gray-600 block mb-1">Valor total (€) *</label>
                  <input type="number" value={dividaForm.valor_total} onChange={e => setDividaForm(p => ({ ...p, valor_total: e.target.value }))} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" /></div>
                <div><label className="text-xs text-gray-600 block mb-1">Prazo</label>
                  <input type="date" value={dividaForm.prazo} onChange={e => setDividaForm(p => ({ ...p, prazo: e.target.value }))} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" /></div>
              </div>
              <div className="flex gap-2 justify-end">
                <button onClick={() => toggleForm('divida')} className="px-3 py-1.5 text-sm text-gray-500">Cancelar</button>
                <button onClick={saveDivida} disabled={saving === 'divida' || !dividaForm.nome || !dividaForm.valor_total}
                  className="px-4 py-1.5 rounded-lg text-sm font-semibold text-white disabled:opacity-50" style={{ backgroundColor: PRIMARY }}>
                  {saving === 'divida' ? '...' : 'Guardar'}
                </button>
              </div>
            </div>
          )}
          {dividas.length === 0 && !showForms.divida && <p className="text-sm text-gray-400 text-center py-6">Sem dívidas</p>}
          {dividas.map(d => {
            const pct = d.valor_total > 0 ? Math.min(100, (d.valor_pago / d.valor_total) * 100) : 0
            const isExpanded = expandedDivida === d.id
            const pag = pagForm[d.id] ?? { valor: '', data: new Date().toISOString().split('T')[0], notas: '' }
            return (
              <div key={d.id} className="bg-white border border-gray-100 rounded-xl overflow-hidden">
                <div className="p-4">
                  <div className="flex justify-between items-start gap-3 mb-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="text-sm font-semibold text-gray-900">{d.nome}</p>
                        <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${d.estado === 'paga' ? 'bg-green-100 text-green-700' : 'bg-red-50 text-red-600'}`}>{d.estado}</span>
                      </div>
                      {d.prazo && <p className="text-xs text-gray-400">Prazo: {fmtData(d.prazo)}</p>}
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold">{fmtEuro(d.valor_total - d.valor_pago)} <span className="text-xs font-normal text-gray-400">em falta</span></p>
                      <p className="text-xs text-gray-400">{fmtEuro(d.valor_pago)} / {fmtEuro(d.valor_total)}</p>
                    </div>
                  </div>
                  <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden mb-3">
                    <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: pct >= 100 ? '#16a34a' : PRIMARY }} />
                  </div>
                  <div className="flex justify-between">
                    <button onClick={() => { setExpandedDivida(isExpanded ? null : d.id); if (!isExpanded) loadHist(d.id) }}
                      className="text-xs text-gray-500 hover:text-gray-700 flex items-center gap-1">
                      <span className="material-symbols-outlined text-[14px]">{isExpanded ? 'expand_less' : 'expand_more'}</span>
                      {isExpanded ? 'Fechar' : 'Pagamentos'}
                    </button>
                    <button onClick={() => { supabase.from('crm_pessoal_dividas').delete().eq('id', d.id); setDividas(p => p.filter(x => x.id !== d.id)) }} className="text-gray-300 hover:text-red-400"><span className="material-symbols-outlined text-[18px]">delete</span></button>
                  </div>
                </div>
                {isExpanded && (
                  <div className="border-t border-gray-100 bg-gray-50 p-4 space-y-3">
                    <div className="flex gap-2 items-end flex-wrap">
                      <div><label className="text-xs text-gray-500 block mb-1">Valor (€)</label>
                        <input type="number" step="0.01" value={pag.valor} onChange={e => setPagForm(p => ({ ...p, [d.id]: { ...pag, valor: e.target.value } }))} className="w-24 border border-gray-200 rounded-lg px-2 py-1.5 text-sm focus:outline-none" /></div>
                      <div><label className="text-xs text-gray-500 block mb-1">Data</label>
                        <input type="date" value={pag.data} onChange={e => setPagForm(p => ({ ...p, [d.id]: { ...pag, data: e.target.value } }))} className="border border-gray-200 rounded-lg px-2 py-1.5 text-sm focus:outline-none" /></div>
                      <div className="flex-1"><label className="text-xs text-gray-500 block mb-1">Notas</label>
                        <input value={pag.notas} onChange={e => setPagForm(p => ({ ...p, [d.id]: { ...pag, notas: e.target.value } }))} className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-sm focus:outline-none" /></div>
                      <button onClick={() => savePagamento(d.id)} disabled={saving === d.id || !pag.valor}
                        className="px-3 py-1.5 rounded-lg text-sm font-semibold text-white disabled:opacity-50" style={{ backgroundColor: PRIMARY }}>
                        {saving === d.id ? '...' : 'Registar'}
                      </button>
                    </div>
                    {(hist[d.id] ?? []).length === 0 ? <p className="text-xs text-gray-400">Sem pagamentos</p> : (
                      <div className="space-y-1">
                        {(hist[d.id] ?? []).map(h => (
                          <div key={h.id} className="flex justify-between text-xs py-1 border-b border-gray-100 last:border-0">
                            <span className="text-gray-500">{new Date(h.data + 'T12:00:00').toLocaleDateString('pt-PT')}</span>
                            {h.notas && <span className="text-gray-400 flex-1 mx-3 truncate">{h.notas}</span>}
                            <span className="font-semibold text-green-700">{fmtEuro(h.valor)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
