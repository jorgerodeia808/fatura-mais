'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { CRMLink } from '../types'

const PRIMARY = '#0e4324'

export default function LinksTab({ clienteId }: { clienteId: string }) {
  const supabase = createClient()
  const [links, setLinks] = useState<CRMLink[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ titulo: '', url: '', descricao: '' })
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    supabase
      .from('crm_links')
      .select('*')
      .eq('cliente_id', clienteId)
      .order('created_at', { ascending: false })
      .then(({ data }) => { setLinks(data ?? []); setLoading(false) })
  }, [clienteId])

  const handleAdd = async () => {
    if (!form.titulo.trim() || !form.url.trim()) return
    setSaving(true)
    const url = form.url.startsWith('http') ? form.url : `https://${form.url}`
    const { data, error } = await supabase
      .from('crm_links')
      .insert({ cliente_id: clienteId, titulo: form.titulo.trim(), url, descricao: form.descricao || null })
      .select().single()
    if (!error && data) {
      setLinks(prev => [data, ...prev])
      setShowForm(false)
      setForm({ titulo: '', url: '', descricao: '' })
    }
    setSaving(false)
  }

  const handleDelete = async (id: string) => {
    await supabase.from('crm_links').delete().eq('id', id)
    setLinks(prev => prev.filter(l => l.id !== id))
  }

  if (loading) return <div className="text-sm text-gray-400 py-8 text-center">A carregar...</div>

  return (
    <div className="max-w-2xl space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-700">Links úteis ({links.length})</h3>
        <button
          onClick={() => setShowForm(p => !p)}
          className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg text-white"
          style={{ backgroundColor: PRIMARY }}
        >
          <span className="material-symbols-outlined text-[14px]">add</span>
          Novo link
        </button>
      </div>

      {showForm && (
        <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3">
          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1">Título *</label>
            <input type="text" value={form.titulo} onChange={e => setForm(p => ({ ...p, titulo: e.target.value }))}
              placeholder="ex: Instagram do cliente"
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0e4324]/20" />
          </div>
          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1">URL *</label>
            <input type="url" value={form.url} onChange={e => setForm(p => ({ ...p, url: e.target.value }))}
              placeholder="https://..."
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0e4324]/20" />
          </div>
          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1">Descrição</label>
            <input type="text" value={form.descricao} onChange={e => setForm(p => ({ ...p, descricao: e.target.value }))}
              placeholder="Nota rápida..."
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0e4324]/20" />
          </div>
          <div className="flex gap-2 justify-end">
            <button onClick={() => setShowForm(false)} className="px-3 py-1.5 text-sm text-gray-500 hover:text-gray-700">Cancelar</button>
            <button onClick={handleAdd} disabled={saving || !form.titulo.trim() || !form.url.trim()}
              className="px-4 py-1.5 rounded-lg text-sm font-semibold text-white disabled:opacity-50"
              style={{ backgroundColor: PRIMARY }}>
              {saving ? 'A guardar...' : 'Guardar'}
            </button>
          </div>
        </div>
      )}

      {links.length === 0 && !showForm && (
        <div className="text-center py-10">
          <span className="material-symbols-outlined text-[40px] text-gray-200 block mb-2">link</span>
          <p className="text-sm text-gray-400">Sem links guardados</p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-2">
        {links.map(l => (
          <div key={l.id} className="bg-white border border-gray-100 rounded-xl p-3 flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gray-50 flex items-center justify-center flex-shrink-0">
              <span className="material-symbols-outlined text-[18px] text-gray-400">link</span>
            </div>
            <div className="flex-1 min-w-0">
              <a href={l.url} target="_blank" rel="noopener noreferrer"
                className="text-sm font-medium text-[#0e4324] hover:underline truncate block">
                {l.titulo}
              </a>
              {l.descricao && <p className="text-xs text-gray-400 truncate">{l.descricao}</p>}
              <p className="text-[11px] text-gray-300 truncate">{l.url}</p>
            </div>
            <button onClick={() => handleDelete(l.id)} className="text-gray-300 hover:text-red-400 transition-colors flex-shrink-0">
              <span className="material-symbols-outlined text-[18px]">delete</span>
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
