'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { CRMObjetivo } from '../types'
import { fmtData, fmtEuro } from '../types'

const PRIMARY = '#0e4324'

const estadoCor: Record<string, string> = {
  em_curso: 'bg-blue-50 text-blue-700',
  concluido: 'bg-green-50 text-green-700',
  cancelado: 'bg-gray-100 text-gray-400',
}

const today = () => new Date().toISOString().split('T')[0]

export default function ObjetivosTab({ clienteId }: { clienteId: string }) {
  const supabase = createClient()
  const [objetivos, setObjetivos] = useState<CRMObjetivo[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editingAtual, setEditingAtual] = useState<string | null>(null)
  const [novoAtual, setNovoAtual] = useState('')
  const [form, setForm] = useState({ titulo: '', descricao: '', meta: '', atual: '0', prazo: '', estado: 'em_curso' })
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    supabase
      .from('crm_objetivos')
      .select('*')
      .eq('cliente_id', clienteId)
      .order('created_at', { ascending: false })
      .then(({ data }) => { setObjetivos(data ?? []); setLoading(false) })
  }, [clienteId])

  const handleAdd = async () => {
    if (!form.titulo.trim()) return
    setSaving(true)
    const { data, error } = await supabase
      .from('crm_objetivos')
      .insert({
        cliente_id: clienteId,
        titulo: form.titulo.trim(),
        descricao: form.descricao || null,
        meta: form.meta ? parseFloat(form.meta) : null,
        atual: parseFloat(form.atual) || 0,
        prazo: form.prazo || null,
        estado: form.estado,
      })
      .select().single()
    if (!error && data) {
      setObjetivos(prev => [data, ...prev])
      setShowForm(false)
      setForm({ titulo: '', descricao: '', meta: '', atual: '0', prazo: '', estado: 'em_curso' })
    }
    setSaving(false)
  }

  const handleEstado = async (id: string, estado: string) => {
    await supabase.from('crm_objetivos').update({ estado }).eq('id', id)
    setObjetivos(prev => prev.map(o => o.id === id ? { ...o, estado } : o))
  }

  const handleUpdateAtual = async (id: string) => {
    const val = parseFloat(novoAtual)
    if (isNaN(val)) return
    await supabase.from('crm_objetivos').update({ atual: val }).eq('id', id)
    setObjetivos(prev => prev.map(o => o.id === id ? { ...o, atual: val } : o))
    setEditingAtual(null)
    setNovoAtual('')
  }

  const handleDelete = async (id: string) => {
    await supabase.from('crm_objetivos').delete().eq('id', id)
    setObjetivos(prev => prev.filter(o => o.id !== id))
  }

  if (loading) return <div className="text-sm text-gray-400 py-8 text-center">A carregar...</div>

  return (
    <div className="max-w-2xl space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-700">Objetivos ({objetivos.length})</h3>
        <button
          onClick={() => setShowForm(p => !p)}
          className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg text-white"
          style={{ backgroundColor: PRIMARY }}
        >
          <span className="material-symbols-outlined text-[14px]">add</span>
          Novo objetivo
        </button>
      </div>

      {showForm && (
        <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3">
          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1">Título *</label>
            <input type="text" value={form.titulo} onChange={e => setForm(p => ({ ...p, titulo: e.target.value }))}
              placeholder="ex: Aumentar faturação para €5.000/mês"
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0e4324]/20" />
          </div>
          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1">Descrição</label>
            <textarea value={form.descricao} onChange={e => setForm(p => ({ ...p, descricao: e.target.value }))}
              rows={2} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0e4324]/20 resize-none" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-medium text-gray-600 block mb-1">Meta (€)</label>
              <input type="number" value={form.meta} onChange={e => setForm(p => ({ ...p, meta: e.target.value }))}
                placeholder="5000"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0e4324]/20" />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 block mb-1">Atual (€)</label>
              <input type="number" value={form.atual} onChange={e => setForm(p => ({ ...p, atual: e.target.value }))}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0e4324]/20" />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 block mb-1">Prazo</label>
              <input type="date" value={form.prazo} onChange={e => setForm(p => ({ ...p, prazo: e.target.value }))}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0e4324]/20" />
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <button onClick={() => setShowForm(false)} className="px-3 py-1.5 text-sm text-gray-500 hover:text-gray-700">Cancelar</button>
            <button onClick={handleAdd} disabled={saving || !form.titulo.trim()}
              className="px-4 py-1.5 rounded-lg text-sm font-semibold text-white disabled:opacity-50"
              style={{ backgroundColor: PRIMARY }}>
              {saving ? 'A guardar...' : 'Guardar'}
            </button>
          </div>
        </div>
      )}

      {objetivos.length === 0 && !showForm && (
        <div className="text-center py-10">
          <span className="material-symbols-outlined text-[40px] text-gray-200 block mb-2">flag</span>
          <p className="text-sm text-gray-400">Sem objetivos definidos</p>
        </div>
      )}

      <div className="space-y-3">
        {objetivos.map(o => {
          const pct = o.meta && o.meta > 0 ? Math.min(100, Math.round((o.atual / o.meta) * 100)) : null
          return (
            <div key={o.id} className="bg-white border border-gray-100 rounded-xl p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <p className="text-sm font-semibold text-gray-900">{o.titulo}</p>
                    <select
                      value={o.estado}
                      onChange={e => handleEstado(o.id, e.target.value)}
                      className={`text-[11px] font-medium px-2 py-0.5 rounded-full border-0 cursor-pointer ${estadoCor[o.estado] ?? 'bg-gray-100 text-gray-500'}`}
                    >
                      <option value="em_curso">em curso</option>
                      <option value="concluido">concluído</option>
                      <option value="cancelado">cancelado</option>
                    </select>
                  </div>
                  {o.descricao && <p className="text-xs text-gray-500 mb-2">{o.descricao}</p>}

                  {o.meta !== null && (
                    <div className="mb-2">
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2">
                          {editingAtual === o.id ? (
                            <div className="flex items-center gap-1">
                              <input
                                autoFocus
                                type="number"
                                value={novoAtual}
                                onChange={e => setNovoAtual(e.target.value)}
                                onKeyDown={e => { if (e.key === 'Enter') handleUpdateAtual(o.id); if (e.key === 'Escape') setEditingAtual(null) }}
                                className="w-24 border border-gray-200 rounded px-2 py-0.5 text-xs focus:outline-none"
                                placeholder={String(o.atual)}
                              />
                              <button onClick={() => handleUpdateAtual(o.id)} className="text-[#0e4324] text-xs font-medium">OK</button>
                              <button onClick={() => setEditingAtual(null)} className="text-gray-400 text-xs">✕</button>
                            </div>
                          ) : (
                            <button
                              onClick={() => { setEditingAtual(o.id); setNovoAtual(String(o.atual)) }}
                              className="text-xs text-gray-600 hover:text-[#0e4324] transition-colors"
                            >
                              {fmtEuro(o.atual)} <span className="text-gray-400">/ {fmtEuro(o.meta)}</span>
                            </button>
                          )}
                        </div>
                        {pct !== null && <span className="text-xs font-semibold text-gray-700">{pct}%</span>}
                      </div>
                      <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${pct ?? 0}%`, backgroundColor: PRIMARY }}
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-3">
                    {o.prazo && (
                      <span className="text-[11px] text-gray-400 flex items-center gap-1">
                        <span className="material-symbols-outlined text-[12px]">calendar_today</span>
                        {fmtData(o.prazo)}
                      </span>
                    )}
                  </div>
                </div>
                <button onClick={() => handleDelete(o.id)} className="text-gray-300 hover:text-red-400 transition-colors flex-shrink-0 mt-0.5">
                  <span className="material-symbols-outlined text-[18px]">delete</span>
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
