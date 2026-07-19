'use client'

import { useState, useEffect, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { PRIMARY, GOLD } from './types'

type Estado = 'enviado' | 'respondeu' | 'reuniao_marcada' | 'fechado' | 'sem_resposta'
type SubTab = 'dashboard' | 'abordagens' | 'versoes'

interface OutreachVersao { id: string; nome: string; conteudo: string; created_at: string }
interface OutreachLead {
  id: string; nome_negocio: string; setor: string | null; contacto: string | null
  data_envio: string; versao_id: string | null; estado: Estado; notas: string | null
  created_at: string
}

const CREAM = '#faf8f3'
const SHADOW = { boxShadow: '0 1px 10px rgba(0,0,0,0.07)' }

const ESTADOS: { value: Estado; label: string; color: string; bg: string }[] = [
  { value: 'enviado',         label: 'Enviado',          color: '#6b7280', bg: '#f3f4f6' },
  { value: 'respondeu',       label: 'Respondeu',        color: '#1d4ed8', bg: '#dbeafe' },
  { value: 'reuniao_marcada', label: 'Reunião marcada',  color: '#92400e', bg: '#fef3c7' },
  { value: 'fechado',         label: 'Fechado',          color: '#166534', bg: '#dcfce7' },
  { value: 'sem_resposta',    label: 'Sem resposta',     color: '#991b1b', bg: '#fee2e2' },
]

function estadoStyle(v: Estado) { return ESTADOS.find(e => e.value === v) ?? ESTADOS[0] }
function pct(n: number, d: number) { return d > 0 ? `${((n / d) * 100).toFixed(1)}%` : '—' }
function pctVal(n: number, d: number) { return d > 0 ? (n / d) * 100 : 0 }

const EMPTY_FORM = {
  nome_negocio: '', setor: '', contacto: '',
  data_envio: new Date().toISOString().split('T')[0],
  versao_id: '', estado: 'enviado' as Estado, notas: '',
}

export default function OutreachPanel() {
  const supabase = createClient()
  const [sub, setSub] = useState<SubTab>('dashboard')
  const [leads, setLeads] = useState<OutreachLead[]>([])
  const [versoes, setVersoes] = useState<OutreachVersao[]>([])
  const [loading, setLoading] = useState(true)

  const [modal, setModal] = useState<'novo' | 'editar' | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)

  const [versaoForm, setVersaoForm] = useState({ nome: '', conteudo: '' })
  const [showVersaoForm, setShowVersaoForm] = useState(false)
  const [savingVersao, setSavingVersao] = useState(false)

  const [searchQ, setSearchQ] = useState('')
  const [filterEstado, setFilterEstado] = useState<Estado | 'todos'>('todos')
  const [filterVersao, setFilterVersao] = useState('todos')

  useEffect(() => {
    Promise.all([
      supabase.from('crm_outreach_leads').select('*').order('data_envio', { ascending: false }),
      supabase.from('crm_outreach_versoes').select('*').order('created_at'),
    ]).then(([l, v]) => {
      setLeads(l.data ?? [])
      setVersoes(v.data ?? [])
      setLoading(false)
    })
  }, [])

  // ── Dashboard calculations ──────────────────────────────────
  const total      = leads.length
  const responded  = leads.filter(l => ['respondeu', 'reuniao_marcada', 'fechado'].includes(l.estado)).length
  const meetings   = leads.filter(l => ['reuniao_marcada', 'fechado'].includes(l.estado)).length
  const closed     = leads.filter(l => l.estado === 'fechado').length
  const noResponse = leads.filter(l => l.estado === 'sem_resposta').length

  const versaoPerf = useMemo(() => {
    const stats: Record<string, { nome: string; enviados: number; respondeu: number; reuniao: number; fechado: number }> = {
      __none__: { nome: '— Sem versão —', enviados: 0, respondeu: 0, reuniao: 0, fechado: 0 },
    }
    versoes.forEach(v => { stats[v.id] = { nome: v.nome, enviados: 0, respondeu: 0, reuniao: 0, fechado: 0 } })
    leads.forEach(l => {
      const key = l.versao_id ?? '__none__'
      if (!stats[key]) return
      stats[key].enviados++
      if (['respondeu', 'reuniao_marcada', 'fechado'].includes(l.estado)) stats[key].respondeu++
      if (['reuniao_marcada', 'fechado'].includes(l.estado)) stats[key].reuniao++
      if (l.estado === 'fechado') stats[key].fechado++
    })
    return Object.entries(stats)
      .filter(([, s]) => s.enviados > 0)
      .map(([id, s]) => ({
        id, ...s,
        responseRate: pctVal(s.respondeu, s.enviados),
        meetingRate:  pctVal(s.reuniao,   s.enviados),
        convRate:     pctVal(s.fechado,   s.enviados),
      }))
      .sort((a, b) => b.convRate - a.convRate || b.meetingRate - a.meetingRate || b.responseRate - a.responseRate)
  }, [leads, versoes])

  const bestVersaoId = versaoPerf.length > 0 && (versaoPerf[0].convRate > 0 || versaoPerf[0].meetingRate > 0)
    ? versaoPerf[0].id : null

  const filteredLeads = leads.filter(l => {
    const q = searchQ.toLowerCase()
    const matchSearch = l.nome_negocio.toLowerCase().includes(q) ||
      (l.setor ?? '').toLowerCase().includes(q) ||
      (l.contacto ?? '').toLowerCase().includes(q)
    const matchEstado = filterEstado === 'todos' || l.estado === filterEstado
    const matchVersao = filterVersao === 'todos'
      || (filterVersao === '__none__' ? !l.versao_id : l.versao_id === filterVersao)
    return matchSearch && matchEstado && matchVersao
  })

  // ── CRUD ─────────────────────────────────────────────────────
  const openNovo = () => { setForm(EMPTY_FORM); setEditingId(null); setModal('novo') }
  const openEditar = (lead: OutreachLead) => {
    setForm({ nome_negocio: lead.nome_negocio, setor: lead.setor ?? '', contacto: lead.contacto ?? '', data_envio: lead.data_envio, versao_id: lead.versao_id ?? '', estado: lead.estado, notas: lead.notas ?? '' })
    setEditingId(lead.id)
    setModal('editar')
  }

  const handleSave = async () => {
    if (!form.nome_negocio.trim()) return
    setSaving(true)
    const payload = { nome_negocio: form.nome_negocio.trim(), setor: form.setor || null, contacto: form.contacto || null, data_envio: form.data_envio, versao_id: form.versao_id || null, estado: form.estado, notas: form.notas || null }
    if (modal === 'novo') {
      const { data } = await supabase.from('crm_outreach_leads').insert(payload).select().single()
      if (data) setLeads(prev => [data as OutreachLead, ...prev])
    } else if (modal === 'editar' && editingId) {
      const { data } = await supabase.from('crm_outreach_leads').update(payload).eq('id', editingId).select().single()
      if (data) setLeads(prev => prev.map(l => l.id === data.id ? data as OutreachLead : l))
    }
    setSaving(false)
    setModal(null)
  }

  const handleDeleteLead = async (id: string) => {
    await supabase.from('crm_outreach_leads').delete().eq('id', id)
    setLeads(prev => prev.filter(l => l.id !== id))
  }

  const handleEstadoChange = async (id: string, estado: Estado) => {
    await supabase.from('crm_outreach_leads').update({ estado }).eq('id', id)
    setLeads(prev => prev.map(l => l.id === id ? { ...l, estado } : l))
  }

  const handleSaveVersao = async () => {
    if (!versaoForm.nome.trim() || !versaoForm.conteudo.trim()) return
    setSavingVersao(true)
    const { data } = await supabase.from('crm_outreach_versoes').insert({ nome: versaoForm.nome.trim(), conteudo: versaoForm.conteudo.trim() }).select().single()
    if (data) { setVersoes(prev => [...prev, data as OutreachVersao]); setShowVersaoForm(false); setVersaoForm({ nome: '', conteudo: '' }) }
    setSavingVersao(false)
  }

  const handleDeleteVersao = async (id: string) => {
    await supabase.from('crm_outreach_versoes').delete().eq('id', id)
    setVersoes(prev => prev.filter(v => v.id !== id))
    setLeads(prev => prev.map(l => l.versao_id === id ? { ...l, versao_id: null } : l))
  }

  if (loading) return <div className="text-sm text-gray-400 py-10 text-center">A carregar...</div>

  const FUNNEL = [
    { label: 'Enviados',           count: total,     color: '#6b7280' },
    { label: 'Responderam',        count: responded, color: '#1d4ed8' },
    { label: 'Reunião marcada',    count: meetings,  color: '#92400e' },
    { label: 'Fechado (cliente)',  count: closed,    color: '#166534' },
  ]

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="font-bold text-gray-900" style={{ fontFamily: 'var(--font-lora, serif)', fontSize: '1.2rem' }}>
              Outreach
            </h1>
            <p className="text-xs text-gray-400 mt-0.5">Rastreio de abordagens a potenciais clientes</p>
          </div>
          {sub === 'abordagens' && (
            <button onClick={openNovo}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold text-white"
              style={{ backgroundColor: PRIMARY }}>
              <span className="material-symbols-outlined text-[16px]">add</span>Nova abordagem
            </button>
          )}
          {sub === 'versoes' && (
            <button onClick={() => setShowVersaoForm(p => !p)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold text-white"
              style={{ backgroundColor: PRIMARY }}>
              <span className="material-symbols-outlined text-[16px]">add</span>Nova versão
            </button>
          )}
        </div>

        <div className="flex gap-1 -mb-4 border-b border-gray-100">
          {([
            { id: 'dashboard', label: 'Dashboard', icon: 'bar_chart' },
            { id: 'abordagens', label: `Abordagens (${leads.length})`, icon: 'send' },
            { id: 'versoes', label: `Versões de mensagem (${versoes.length})`, icon: 'description' },
          ] as const).map(t => (
            <button key={t.id} onClick={() => setSub(t.id)}
              className={`flex items-center gap-1.5 px-3 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                sub === t.id ? 'border-[#0e4324] text-[#0e4324]' : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}>
              <span className="material-symbols-outlined text-[15px]">{t.icon}</span>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-4xl space-y-5">

          {/* ══ DASHBOARD ══════════════════════════════════════════ */}
          {sub === 'dashboard' && (
            total === 0 ? (
              <div className="rounded-2xl flex flex-col items-center py-16 gap-4 text-center" style={{ backgroundColor: CREAM, ...SHADOW }}>
                <span className="material-symbols-outlined text-[52px]" style={{ color: GOLD }}>campaign</span>
                <div>
                  <p className="font-semibold text-gray-700" style={{ fontFamily: 'var(--font-lora, serif)', fontSize: '1.1rem' }}>
                    Nenhuma abordagem registada
                  </p>
                  <p className="text-sm text-gray-400 mt-1">Regista os teus primeiros contactos para começar a acompanhar a performance</p>
                </div>
                <button onClick={() => setSub('abordagens')}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white"
                  style={{ backgroundColor: PRIMARY }}>
                  <span className="material-symbols-outlined text-[16px]">send</span>
                  Ir para Abordagens
                </button>
              </div>
            ) : (
              <>
                {/* KPI Cards */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    { label: 'Total enviados',    value: String(total),          sub: 'abordagens',            color: GOLD     },
                    { label: 'Taxa de resposta',  value: pct(responded, total),  sub: `${responded} respostas`, color: '#059669' },
                    { label: 'Taxa de reunião',   value: pct(meetings, total),   sub: `${meetings} reuniões`,   color: PRIMARY   },
                    { label: 'Conversão cliente', value: pct(closed, total),     sub: `${closed} fechados`,     color: PRIMARY   },
                  ].map(k => (
                    <div key={k.label} className="rounded-2xl p-5" style={{ backgroundColor: CREAM, ...SHADOW }}>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-2"
                        style={{ fontFamily: 'var(--font-poppins, sans-serif)' }}>
                        {k.label}
                      </p>
                      <p className="text-[1.8rem] font-bold leading-none mb-1"
                        style={{ fontFamily: 'var(--font-lora, serif)', color: k.color }}>
                        {k.value}
                      </p>
                      <p className="text-[11px] text-gray-400">{k.sub}</p>
                    </div>
                  ))}
                </div>

                {/* Funnel */}
                <div className="rounded-2xl p-5" style={{ backgroundColor: CREAM, ...SHADOW }}>
                  <p className="text-[11px] font-semibold uppercase tracking-wider mb-5"
                    style={{ color: PRIMARY, fontFamily: 'var(--font-poppins, sans-serif)' }}>
                    Funil de conversão
                  </p>
                  <div className="space-y-3">
                    {FUNNEL.map(({ label, count, color }) => {
                      const width = total > 0 ? (count / total) * 100 : 0
                      return (
                        <div key={label} className="flex items-center gap-4">
                          <span className="text-xs text-gray-500 w-36 flex-shrink-0">{label}</span>
                          <div className="flex-1 h-6 rounded-lg overflow-hidden" style={{ backgroundColor: '#eee' }}>
                            <div className="h-full rounded-lg flex items-center pl-2.5 transition-all duration-700"
                              style={{ width: `${Math.max(width, 1.5)}%`, backgroundColor: color }}>
                              {width > 12 && (
                                <span className="text-[11px] text-white font-semibold">{count}</span>
                              )}
                            </div>
                          </div>
                          <div className="w-24 text-right flex-shrink-0">
                            <span className="text-sm font-semibold text-gray-700">{count}</span>
                            <span className="text-xs text-gray-400 ml-1">({pct(count, total)})</span>
                          </div>
                        </div>
                      )
                    })}
                    {noResponse > 0 && (
                      <div className="flex items-center gap-4 pt-2 border-t border-gray-100">
                        <span className="text-xs text-gray-400 w-36 flex-shrink-0">Sem resposta</span>
                        <div className="flex-1 h-3 rounded-lg overflow-hidden bg-red-50">
                          <div className="h-full rounded-lg bg-red-200" style={{ width: `${(noResponse / total) * 100}%` }} />
                        </div>
                        <div className="w-24 text-right flex-shrink-0">
                          <span className="text-xs text-red-400 font-medium">{noResponse} ({pct(noResponse, total)})</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Version Performance */}
                {versaoPerf.length > 0 && (
                  <div className="rounded-2xl overflow-hidden" style={{ backgroundColor: CREAM, ...SHADOW }}>
                    <div className="px-5 py-3.5 border-b border-gray-100 flex items-center justify-between">
                      <p className="text-[11px] font-semibold uppercase tracking-wider"
                        style={{ color: PRIMARY, fontFamily: 'var(--font-poppins, sans-serif)' }}>
                        Performance por versão de mensagem
                      </p>
                      {bestVersaoId && (
                        <span className="text-[11px] font-medium" style={{ color: GOLD }}>
                          ★ melhor versão destacada
                        </span>
                      )}
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-gray-100 bg-white/50">
                            <th className="text-left px-5 py-3 font-medium text-gray-400 text-xs">Versão</th>
                            <th className="text-right px-4 py-3 font-medium text-gray-400 text-xs">Env.</th>
                            <th className="text-right px-4 py-3 font-medium text-gray-400 text-xs">Resp.</th>
                            <th className="text-right px-4 py-3 font-medium text-gray-400 text-xs">Reun.</th>
                            <th className="text-right px-4 py-3 font-medium text-gray-400 text-xs">Fech.</th>
                            <th className="text-right px-4 py-3 font-medium text-gray-400 text-xs">Taxa resp.</th>
                            <th className="text-right px-5 py-3 font-medium text-gray-400 text-xs">Conversão</th>
                          </tr>
                        </thead>
                        <tbody>
                          {versaoPerf.map(v => {
                            const isBest = v.id === bestVersaoId
                            return (
                              <tr key={v.id}
                                className={`border-b border-gray-50 last:border-0 transition-colors ${isBest ? '' : 'hover:bg-white/60'}`}
                                style={isBest ? { backgroundColor: GOLD + '0f' } : {}}>
                                <td className="px-5 py-3.5 font-medium text-gray-800 text-sm">
                                  <div className="flex items-center gap-2">
                                    {isBest && <span style={{ color: GOLD }}>★</span>}
                                    {v.nome}
                                  </div>
                                </td>
                                <td className="px-4 py-3.5 text-right text-gray-500">{v.enviados}</td>
                                <td className="px-4 py-3.5 text-right text-blue-600 font-medium">{v.respondeu}</td>
                                <td className="px-4 py-3.5 text-right font-medium" style={{ color: '#92400e' }}>{v.reuniao}</td>
                                <td className="px-4 py-3.5 text-right text-green-700 font-medium">{v.fechado}</td>
                                <td className="px-4 py-3.5 text-right text-gray-500 text-xs">{pct(v.respondeu, v.enviados)}</td>
                                <td className="px-5 py-3.5 text-right font-bold text-xs" style={{ color: v.convRate > 0 ? PRIMARY : '#9ca3af' }}>
                                  {pct(v.fechado, v.enviados)}
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </>
            )
          )}

          {/* ══ ABORDAGENS ═════════════════════════════════════════ */}
          {sub === 'abordagens' && (
            <>
              {/* Filter bar */}
              <div className="flex gap-2 flex-wrap">
                <div className="relative flex-1 min-w-48">
                  <span className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-[15px] text-gray-400">search</span>
                  <input type="text" placeholder="Pesquisar negócio, setor, contacto..." value={searchQ} onChange={e => setSearchQ(e.target.value)}
                    className="w-full pl-8 pr-3 py-2 text-sm rounded-lg border border-gray-200 bg-gray-50 focus:outline-none" />
                </div>
                <select value={filterEstado} onChange={e => setFilterEstado(e.target.value as Estado | 'todos')}
                  className="border border-gray-200 rounded-lg px-3 py-2 text-sm bg-gray-50 focus:outline-none text-gray-600">
                  <option value="todos">Todos os estados</option>
                  {ESTADOS.map(e => <option key={e.value} value={e.value}>{e.label}</option>)}
                </select>
                <select value={filterVersao} onChange={e => setFilterVersao(e.target.value)}
                  className="border border-gray-200 rounded-lg px-3 py-2 text-sm bg-gray-50 focus:outline-none text-gray-600">
                  <option value="todos">Todas as versões</option>
                  <option value="__none__">Sem versão</option>
                  {versoes.map(v => <option key={v.id} value={v.id}>{v.nome}</option>)}
                </select>
              </div>

              {filteredLeads.length === 0 ? (
                <div className="text-center py-10 text-gray-400">
                  <span className="material-symbols-outlined text-[40px] text-gray-200 block mb-2">send</span>
                  <p className="text-sm">
                    {leads.length === 0
                      ? 'Nenhuma abordagem registada. Clica em "+ Nova abordagem".'
                      : 'Nenhum resultado para os filtros aplicados.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredLeads.map(lead => {
                    const versao = versoes.find(v => v.id === lead.versao_id)
                    const estilo = estadoStyle(lead.estado)
                    return (
                      <div key={lead.id}
                        className="bg-white border border-gray-100 rounded-xl p-4 flex items-start gap-4 hover:border-gray-200 transition-colors">
                        <div className="w-9 h-9 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0"
                          style={{ backgroundColor: PRIMARY }}>
                          {lead.nome_negocio.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-semibold text-gray-900">{lead.nome_negocio}</p>
                            {lead.setor && <span className="text-xs text-gray-400">{lead.setor}</span>}
                          </div>
                          <div className="flex items-center gap-3 mt-1 flex-wrap">
                            {lead.contacto && (
                              <span className="text-xs text-gray-400 flex items-center gap-1">
                                <span className="material-symbols-outlined text-[12px]">alternate_email</span>
                                {lead.contacto}
                              </span>
                            )}
                            <span className="text-xs text-gray-400">
                              {new Date(lead.data_envio + 'T12:00:00').toLocaleDateString('pt-PT', { day: '2-digit', month: 'short', year: 'numeric' })}
                            </span>
                            {versao && (
                              <span className="text-xs px-1.5 py-0.5 rounded font-medium"
                                style={{ backgroundColor: GOLD + '22', color: GOLD }}>
                                {versao.nome}
                              </span>
                            )}
                          </div>
                          {lead.notas && (
                            <p className="text-xs text-gray-400 mt-1.5 italic truncate max-w-md">{lead.notas}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <select
                            value={lead.estado}
                            onChange={e => handleEstadoChange(lead.id, e.target.value as Estado)}
                            className="text-xs font-semibold px-2.5 py-1.5 rounded-full border-0 cursor-pointer focus:outline-none appearance-none"
                            style={{ backgroundColor: estilo.bg, color: estilo.color }}>
                            {ESTADOS.map(e => <option key={e.value} value={e.value}>{e.label}</option>)}
                          </select>
                          <button onClick={() => openEditar(lead)} className="text-gray-300 hover:text-gray-500 transition-colors">
                            <span className="material-symbols-outlined text-[18px]">edit</span>
                          </button>
                          <button onClick={() => handleDeleteLead(lead.id)} className="text-gray-300 hover:text-red-400 transition-colors">
                            <span className="material-symbols-outlined text-[18px]">delete</span>
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </>
          )}

          {/* ══ VERSÕES ════════════════════════════════════════════ */}
          {sub === 'versoes' && (
            <>
              {showVersaoForm && (
                <div className="rounded-2xl p-5 border border-gray-200 space-y-4" style={{ backgroundColor: CREAM }}>
                  <div>
                    <label className="text-xs font-medium text-gray-600 block mb-1">Nome da versão *</label>
                    <input type="text" value={versaoForm.nome} onChange={e => setVersaoForm(p => ({ ...p, nome: e.target.value }))}
                      placeholder='ex: Versão A — breakeven'
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0e4324]/20" />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-gray-600 block mb-1">Texto da mensagem *</label>
                    <textarea value={versaoForm.conteudo} onChange={e => setVersaoForm(p => ({ ...p, conteudo: e.target.value }))}
                      rows={7} placeholder="Escreve aqui o texto completo da mensagem de abordagem..."
                      className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none resize-none leading-relaxed focus:ring-2 focus:ring-[#0e4324]/20" />
                    <p className="text-[11px] text-gray-400 mt-1 text-right">{versaoForm.conteudo.length} caracteres</p>
                  </div>
                  <div className="flex gap-2 justify-end">
                    <button onClick={() => setShowVersaoForm(false)} className="px-4 py-2 text-sm text-gray-500 hover:text-gray-700">
                      Cancelar
                    </button>
                    <button onClick={handleSaveVersao}
                      disabled={savingVersao || !versaoForm.nome.trim() || !versaoForm.conteudo.trim()}
                      className="px-5 py-2 rounded-xl text-sm font-semibold text-white disabled:opacity-50"
                      style={{ backgroundColor: PRIMARY }}>
                      {savingVersao ? 'A guardar...' : 'Guardar versão'}
                    </button>
                  </div>
                </div>
              )}

              {versoes.length === 0 && !showVersaoForm ? (
                <div className="rounded-2xl flex flex-col items-center py-14 gap-3 text-center" style={{ backgroundColor: CREAM, ...SHADOW }}>
                  <span className="material-symbols-outlined text-[48px]" style={{ color: GOLD }}>description</span>
                  <div>
                    <p className="font-semibold text-gray-700" style={{ fontFamily: 'var(--font-lora, serif)' }}>Sem versões de mensagem</p>
                    <p className="text-sm text-gray-400 mt-1">Cria versões para comparar qual mensagem converte melhor</p>
                  </div>
                  <button onClick={() => setShowVersaoForm(true)}
                    className="mt-1 px-5 py-2.5 rounded-xl text-sm font-semibold text-white"
                    style={{ backgroundColor: PRIMARY }}>
                    Criar primeira versão
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {versoes.map(v => {
                    const leadsCount  = leads.filter(l => l.versao_id === v.id).length
                    const closedCount = leads.filter(l => l.versao_id === v.id && l.estado === 'fechado').length
                    const isBest = v.id === bestVersaoId
                    const convRate = pct(closedCount, leadsCount)
                    return (
                      <div key={v.id} className="rounded-2xl p-5" style={{
                        backgroundColor: CREAM, ...SHADOW,
                        ...(isBest && leadsCount > 0 ? { outline: `2px solid ${GOLD}55` } : {}),
                      }}>
                        <div className="flex items-start justify-between gap-4 mb-4">
                          <div>
                            <div className="flex items-center gap-2">
                              {isBest && leadsCount > 0 && <span className="text-sm" style={{ color: GOLD }}>★</span>}
                              <h3 className="font-bold text-gray-900" style={{ fontFamily: 'var(--font-lora, serif)', fontSize: '1rem' }}>
                                {v.nome}
                              </h3>
                            </div>
                            <div className="flex items-center gap-3 mt-1 text-xs text-gray-400">
                              <span>{leadsCount} enviados</span>
                              {closedCount > 0 && <span className="text-green-700 font-medium">{closedCount} fechados · {convRate} conversão</span>}
                              {leadsCount === 0 && <span className="italic">ainda sem abordagens associadas</span>}
                            </div>
                          </div>
                          <button onClick={() => handleDeleteVersao(v.id)} className="text-gray-300 hover:text-red-400 flex-shrink-0 transition-colors">
                            <span className="material-symbols-outlined text-[18px]">delete</span>
                          </button>
                        </div>
                        <div className="bg-white rounded-xl p-4 border border-gray-100">
                          <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">{v.conteudo}</p>
                        </div>
                        <p className="text-[11px] text-gray-400 mt-2.5">
                          Criada em {new Date(v.created_at).toLocaleDateString('pt-PT', { day: '2-digit', month: 'long', year: 'numeric' })}
                          {' · '}{v.conteudo.length} caracteres
                        </p>
                      </div>
                    )
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* ── Modal novo/editar lead ─────────────────────────────── */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg mx-4 p-6">
            <h2 className="font-bold text-gray-900 mb-5"
              style={{ fontFamily: 'var(--font-lora, serif)', fontSize: '1.1rem' }}>
              {modal === 'novo' ? 'Nova abordagem' : 'Editar abordagem'}
            </h2>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-medium text-gray-600 block mb-1">Nome do negócio *</label>
                <input autoFocus type="text" value={form.nome_negocio} onChange={e => setForm(p => ({ ...p, nome_negocio: e.target.value }))}
                  placeholder="ex: Barbearia do João"
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0e4324]/20" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1">Setor</label>
                  <input type="text" value={form.setor} onChange={e => setForm(p => ({ ...p, setor: e.target.value }))}
                    placeholder="ex: Barbearia"
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1">Perfil / Contacto</label>
                  <input type="text" value={form.contacto} onChange={e => setForm(p => ({ ...p, contacto: e.target.value }))}
                    placeholder="@handle ou número"
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1">Data de envio</label>
                  <input type="date" value={form.data_envio} onChange={e => setForm(p => ({ ...p, data_envio: e.target.value }))}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1">Estado</label>
                  <select value={form.estado} onChange={e => setForm(p => ({ ...p, estado: e.target.value as Estado }))}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none">
                    {ESTADOS.map(e => <option key={e.value} value={e.value}>{e.label}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 block mb-1">Versão da mensagem utilizada</label>
                <select value={form.versao_id} onChange={e => setForm(p => ({ ...p, versao_id: e.target.value }))}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none">
                  <option value="">— Sem versão —</option>
                  {versoes.map(v => <option key={v.id} value={v.id}>{v.nome}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 block mb-1">Notas</label>
                <textarea value={form.notas} onChange={e => setForm(p => ({ ...p, notas: e.target.value }))}
                  rows={2} placeholder="Contexto ou observações sobre este contacto..."
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none resize-none" />
              </div>
            </div>
            <div className="flex gap-2 mt-5">
              <button onClick={() => setModal(null)}
                className="flex-1 py-2.5 rounded-lg border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50">
                Cancelar
              </button>
              <button onClick={handleSave} disabled={saving || !form.nome_negocio.trim()}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-50"
                style={{ backgroundColor: PRIMARY }}>
                {saving ? 'A guardar...' : 'Guardar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
