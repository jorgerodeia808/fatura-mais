'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { CRMReuniao } from '../types'
import { fmtData } from '../types'

const PRIMARY = '#0e4324'

const estadoCor: Record<string, string> = {
  agendada: 'bg-blue-50 text-blue-700',
  realizada: 'bg-green-50 text-green-700',
  cancelada: 'bg-red-50 text-red-500',
}

const today = () => new Date().toISOString().split('T')[0]

export default function ReunioesTab({ clienteId }: { clienteId: string }) {
  const supabase = createClient()
  const [reunioes, setReunioes] = useState<CRMReuniao[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ data: today(), hora: '', assunto: '', notas: '', estado: 'agendada' })
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    supabase
      .from('crm_reunioes')
      .select('*')
      .eq('cliente_id', clienteId)
      .order('data', { ascending: false })
      .then(({ data }) => { setReunioes(data ?? []); setLoading(false) })
  }, [clienteId])

  const handleAdd = async () => {
    if (!form.data) return
    setSaving(true)
    const { data, error } = await supabase
      .from('crm_reunioes')
      .insert({ cliente_id: clienteId, ...form, hora: form.hora || null, assunto: form.assunto || null, notas: form.notas || null })
      .select().single()
    if (!error && data) {
      setReunioes(prev => [data, ...prev])
      setShowForm(false)
      setForm({ data: today(), hora: '', assunto: '', notas: '', estado: 'agendada' })
    }
    setSaving(false)
  }

  const handleEstado = async (id: string, estado: string) => {
    await supabase.from('crm_reunioes').update({ estado }).eq('id', id)
    setReunioes(prev => prev.map(r => r.id === id ? { ...r, estado } : r))
  }

  const handleDelete = async (id: string) => {
    await supabase.from('crm_reunioes').delete().eq('id', id)
    setReunioes(prev => prev.filter(r => r.id !== id))
  }

  if (loading) return <div className="text-sm text-gray-400 py-8 text-center">A carregar...</div>

  return (
    <div className="max-w-2xl space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-700">Reuniões ({reunioes.length})</h3>
        <button
          onClick={() => setShowForm(p => !p)}
          className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg text-white"
          style={{ backgroundColor: PRIMARY }}
        >
          <span className="material-symbols-outlined text-[14px]">add</span>
          Nova reunião
        </button>
      </div>

      {showForm && (
        <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-gray-600 block mb-1">Data *</label>
              <input type="date" value={form.data} onChange={e => setForm(p => ({ ...p, data: e.target.value }))}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0e4324]/20" />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 block mb-1">Hora</label>
              <input type="time" value={form.hora} onChange={e => setForm(p => ({ ...p, hora: e.target.value }))}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0e4324]/20" />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1">Assunto</label>
            <input type="text" value={form.assunto} onChange={e => setForm(p => ({ ...p, assunto: e.target.value }))}
              placeholder="Tema da reunião..."
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0e4324]/20" />
          </div>
          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1">Notas</label>
            <textarea value={form.notas} onChange={e => setForm(p => ({ ...p, notas: e.target.value }))}
              rows={2} placeholder="Resumo, próximos passos..."
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0e4324]/20 resize-none" />
          </div>
          <div className="flex gap-2 justify-end">
            <button onClick={() => setShowForm(false)} className="px-3 py-1.5 text-sm text-gray-500 hover:text-gray-700">Cancelar</button>
            <button onClick={handleAdd} disabled={saving || !form.data}
              className="px-4 py-1.5 rounded-lg text-sm font-semibold text-white disabled:opacity-50"
              style={{ backgroundColor: PRIMARY }}>
              {saving ? 'A guardar...' : 'Guardar'}
            </button>
          </div>
        </div>
      )}

      {reunioes.length === 0 && !showForm && (
        <div className="text-center py-10">
          <span className="material-symbols-outlined text-[40px] text-gray-200 block mb-2">event</span>
          <p className="text-sm text-gray-400">Sem reuniões registadas</p>
        </div>
      )}

      <div className="space-y-2">
        {reunioes.map(r => (
          <div key={r.id} className="bg-white border border-gray-100 rounded-xl p-4 flex items-start gap-3">
            <div className="text-center bg-gray-50 rounded-lg px-2.5 py-1.5 flex-shrink-0 min-w-[52px]">
              <p className="text-[10px] text-gray-400 uppercase leading-none">
                {new Date(r.data + 'T12:00:00').toLocaleDateString('pt-PT', { month: 'short' })}
              </p>
              <p className="text-lg font-bold text-gray-800 leading-tight">
                {new Date(r.data + 'T12:00:00').getDate()}
              </p>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                {r.assunto && <p className="text-sm font-medium text-gray-900">{r.assunto}</p>}
                {r.hora && <p className="text-xs text-gray-400">{r.hora.slice(0, 5)}</p>}
                <select
                  value={r.estado}
                  onChange={e => handleEstado(r.id, e.target.value)}
                  className={`text-[11px] font-medium px-2 py-0.5 rounded-full border-0 cursor-pointer ${estadoCor[r.estado] ?? 'bg-gray-100 text-gray-500'}`}
                >
                  <option value="agendada">agendada</option>
                  <option value="realizada">realizada</option>
                  <option value="cancelada">cancelada</option>
                </select>
              </div>
              {r.notas && <p className="text-xs text-gray-500 mt-1">{r.notas}</p>}
            </div>
            <button onClick={() => handleDelete(r.id)} className="text-gray-300 hover:text-red-400 transition-colors flex-shrink-0">
              <span className="material-symbols-outlined text-[18px]">delete</span>
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
