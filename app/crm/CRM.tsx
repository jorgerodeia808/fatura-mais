'use client'

import { useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { CRMCliente } from './types'
import { NICHOS, ESTADOS_CLIENTE, TIPOS_CLIENTE, PRIMARY, GOLD } from './types'
import ClienteDetalhe from './ClienteDetalhe'
import OutreachPanel from './OutreachPanel'

const estadoBadge: Record<string, string> = {
  ativo: 'bg-green-100 text-green-700',
  prospeto: 'bg-amber-100 text-amber-700',
  inativo: 'bg-gray-100 text-gray-500',
}

const tipoBadge: Record<string, string> = {
  empresa: 'bg-blue-50 text-blue-700',
  pessoal: 'bg-purple-50 text-purple-700',
}

function initials(nome: string) {
  return nome.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase()
}

const emptyForm = {
  nome: '', email: '', telefone: '', nicho: 'barbeiro', plano: '',
  estado: 'ativo', tipo: 'empresa', linked_id: '', notas: '',
}

export default function CRM({ clientesIniciais }: { clientesIniciais: CRMCliente[] }) {
  const supabase = createClient()
  const [mode, setMode] = useState<'clientes' | 'outreach'>('clientes')
  const [clientes, setClientes] = useState<CRMCliente[]>(clientesIniciais)
  const [selected, setSelected] = useState<CRMCliente | null>(null)
  const [search, setSearch] = useState('')
  const [filterTipo, setFilterTipo] = useState<'todos' | 'empresa' | 'pessoal'>('todos')
  const [modal, setModal] = useState<'novo' | 'editar' | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const filtered = clientes.filter(c => {
    const matchSearch = c.nome.toLowerCase().includes(search.toLowerCase()) ||
      (c.email ?? '').toLowerCase().includes(search.toLowerCase())
    const matchTipo = filterTipo === 'todos' || c.tipo === filterTipo
    return matchSearch && matchTipo
  })

  const openNovo = () => { setForm(emptyForm); setModal('novo') }

  const openEditar = (c: CRMCliente) => {
    setForm({
      nome: c.nome, email: c.email ?? '', telefone: c.telefone ?? '',
      nicho: c.nicho ?? 'barbeiro', plano: c.plano ?? '',
      estado: c.estado, tipo: c.tipo ?? 'empresa',
      linked_id: c.linked_id ?? '', notas: c.notas ?? '',
    })
    setModal('editar')
  }

  const handleSave = async () => {
    if (!form.nome.trim()) return
    setSaving(true)
    const payload = {
      nome: form.nome.trim(), email: form.email || null, telefone: form.telefone || null,
      nicho: form.nicho || null, plano: form.plano || null, estado: form.estado,
      tipo: form.tipo, linked_id: form.linked_id || null, notas: form.notas || null,
    }
    if (modal === 'novo') {
      const { data, error } = await supabase.from('crm_clientes').insert(payload).select().single()
      if (!error && data) {
        setClientes(prev => [...prev, data].sort((a, b) => a.nome.localeCompare(b.nome)))
        setSelected(data)
      }
    } else if (modal === 'editar' && selected) {
      const { data, error } = await supabase.from('crm_clientes').update(payload).eq('id', selected.id).select().single()
      if (!error && data) {
        setClientes(prev => prev.map(c => c.id === data.id ? data : c))
        setSelected(data)
      }
    }
    setSaving(false)
    setModal(null)
  }

  const handleDelete = async () => {
    if (!selected) return
    await supabase.from('crm_clientes').delete().eq('id', selected.id)
    setClientes(prev => prev.filter(c => c.id !== selected.id))
    setSelected(null)
    setConfirmDelete(false)
  }

  const handleClienteUpdate = useCallback((updated: CRMCliente) => {
    setClientes(prev => prev.map(c => c.id === updated.id ? updated : c))
    setSelected(updated)
  }, [])

  const linkedCliente = selected?.linked_id
    ? clientes.find(c => c.id === selected.linked_id) ?? null
    : null

  // Candidates for linking (opposite tipo)
  const linkCandidates = form.tipo === 'empresa'
    ? clientes.filter(c => c.tipo === 'pessoal')
    : clientes.filter(c => c.tipo === 'empresa')

  return (
    <div className="flex h-screen overflow-hidden" style={{ fontFamily: 'var(--font-poppins, sans-serif)' }}>
      {/* Sidebar */}
      <aside className="w-72 flex-shrink-0 bg-white border-r border-gray-200 flex flex-col">
        <div className="p-4 border-b border-gray-100">
          <div className="flex items-center justify-between mb-3">
            <div>
              <span className="font-bold text-base" style={{ fontFamily: 'var(--font-lora, serif)', color: PRIMARY }}>
                CRM
              </span>
              <span className="text-xs font-medium ml-1.5" style={{ color: GOLD }}>Fatura+</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setMode('clientes')}
                title="Clientes"
                className="flex items-center justify-center w-7 h-7 rounded-lg transition-colors"
                style={mode === 'clientes' ? { backgroundColor: PRIMARY, color: '#fff' } : { color: '#9ca3af' }}>
                <span className="material-symbols-outlined text-[16px]">group</span>
              </button>
              <button
                onClick={() => setMode('outreach')}
                title="Outreach"
                className="flex items-center justify-center w-7 h-7 rounded-lg transition-colors"
                style={mode === 'outreach' ? { backgroundColor: PRIMARY, color: '#fff' } : { color: '#9ca3af' }}>
                <span className="material-symbols-outlined text-[16px]">campaign</span>
              </button>
              {mode === 'clientes' && (
                <button onClick={openNovo}
                  className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg text-white ml-1"
                  style={{ backgroundColor: PRIMARY }}>
                  <span className="material-symbols-outlined text-[14px]">add</span>Novo
                </button>
              )}
            </div>
          </div>

          {mode === 'clientes' && (
            <>
              <div className="relative mb-2">
                <span className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-[15px] text-gray-400">search</span>
                <input type="text" placeholder="Pesquisar..." value={search} onChange={e => setSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 text-sm rounded-lg border border-gray-200 bg-gray-50 focus:outline-none" />
              </div>

              <div className="flex gap-1">
                {(['todos', 'empresa', 'pessoal'] as const).map(t => (
                  <button key={t} onClick={() => setFilterTipo(t)}
                    className={`flex-1 text-[11px] font-medium py-1 rounded-md transition-all ${filterTipo === t ? 'text-white' : 'text-gray-500 bg-gray-100'}`}
                    style={filterTipo === t ? { backgroundColor: PRIMARY } : {}}>
                    {t === 'todos' ? 'Todos' : t === 'empresa' ? 'Empresa' : 'Pessoal'}
                  </button>
                ))}
              </div>
            </>
          )}

          {mode === 'outreach' && (
            <div className="mt-1">
              <p className="text-xs text-gray-400">Rastreio de abordagens</p>
            </div>
          )}
        </div>

        {mode === 'clientes' && (
          <div className="flex-1 overflow-y-auto py-1">
            {filtered.length === 0 && (
              <p className="text-xs text-gray-400 text-center py-8">
                {search ? 'Nenhum resultado' : 'Sem clientes'}
              </p>
            )}
            {filtered.map(c => (
              <button key={c.id} onClick={() => setSelected(c)}
                className={`w-full text-left px-4 py-3 flex items-center gap-3 transition-colors border-r-2 ${
                  selected?.id === c.id ? 'bg-[#0e4324]/5 border-[#0e4324]' : 'border-transparent hover:bg-gray-50'
                }`}>
                <div className="w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center text-white text-xs font-bold"
                  style={{ backgroundColor: c.tipo === 'pessoal' ? '#6d28d9' : PRIMARY }}>
                  {initials(c.nome)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-gray-900 truncate">{c.nome}</p>
                  <div className="flex items-center gap-1 mt-0.5">
                    <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${tipoBadge[c.tipo] ?? 'bg-gray-100 text-gray-500'}`}>
                      {c.tipo}
                    </span>
                    {c.linked_id && (
                      <span className="material-symbols-outlined text-[12px]" style={{ color: GOLD }}>link</span>
                    )}
                  </div>
                </div>
                <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full flex-shrink-0 ${estadoBadge[c.estado] ?? 'bg-gray-100 text-gray-500'}`}>
                  {c.estado}
                </span>
              </button>
            ))}
          </div>
        )}

        {mode === 'outreach' && (
          <div className="flex-1" />
        )}

        <div className="px-4 py-3 border-t border-gray-100">
          {mode === 'clientes' ? (
            <p className="text-[11px] text-gray-400">
              {clientes.filter(c => c.tipo === 'empresa').length} empresa · {clientes.filter(c => c.tipo === 'pessoal').length} pessoal
            </p>
          ) : (
            <p className="text-[11px] text-gray-400">Outreach</p>
          )}
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-hidden">
        {mode === 'outreach' ? (
          <OutreachPanel />
        ) : !selected ? (
          <div className="h-full flex flex-col items-center justify-center text-center">
            <span className="material-symbols-outlined text-[56px] text-gray-200 mb-3">person_search</span>
            <p className="text-sm font-medium text-gray-400">Seleciona um cliente</p>
            <p className="text-xs text-gray-300 mt-1">ou cria um novo com o botão "+ Novo"</p>
          </div>
        ) : (
          <ClienteDetalhe
            cliente={selected}
            linkedCliente={linkedCliente}
            todosClientes={clientes}
            onEdit={() => openEditar(selected)}
            onDelete={() => setConfirmDelete(true)}
            onUpdate={handleClienteUpdate}
          />
        )}
      </main>

      {/* Modal novo/editar */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md mx-4 p-6">
            <h2 className="font-bold text-gray-900 mb-4" style={{ fontFamily: 'var(--font-lora, serif)', fontSize: '1.1rem' }}>
              {modal === 'novo' ? 'Novo cliente' : 'Editar cliente'}
            </h2>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1">Tipo</label>
                  <select value={form.tipo} onChange={e => setForm(p => ({ ...p, tipo: e.target.value, linked_id: '' }))}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none">
                    {TIPOS_CLIENTE.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1">Estado</label>
                  <select value={form.estado} onChange={e => setForm(p => ({ ...p, estado: e.target.value }))}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none">
                    {ESTADOS_CLIENTE.map(e => <option key={e.value} value={e.value}>{e.label}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-gray-600 block mb-1">Nome *</label>
                <input autoFocus type="text" value={form.nome} onChange={e => setForm(p => ({ ...p, nome: e.target.value }))}
                  placeholder="Nome do cliente"
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0e4324]/20" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1">Email</label>
                  <input type="email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1">Telefone</label>
                  <input type="text" value={form.telefone} onChange={e => setForm(p => ({ ...p, telefone: e.target.value }))}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {form.tipo === 'empresa' && (
                  <div>
                    <label className="text-xs font-medium text-gray-600 block mb-1">Nicho</label>
                    <select value={form.nicho} onChange={e => setForm(p => ({ ...p, nicho: e.target.value }))}
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none">
                      {NICHOS.map(n => <option key={n.value} value={n.value}>{n.label}</option>)}
                    </select>
                  </div>
                )}
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1">Plano</label>
                  <input type="text" value={form.plano} onChange={e => setForm(p => ({ ...p, plano: e.target.value }))}
                    placeholder="ex: Mensal €150"
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" />
                </div>
              </div>

              {linkCandidates.length > 0 && (
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1">
                    Ligar a cliente {form.tipo === 'empresa' ? 'pessoal' : 'empresa'}
                  </label>
                  <select value={form.linked_id} onChange={e => setForm(p => ({ ...p, linked_id: e.target.value }))}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none">
                    <option value="">— Nenhum —</option>
                    {linkCandidates.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
                  </select>
                </div>
              )}

              <div>
                <label className="text-xs font-medium text-gray-600 block mb-1">Notas</label>
                <textarea value={form.notas} onChange={e => setForm(p => ({ ...p, notas: e.target.value }))}
                  rows={2} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none resize-none" />
              </div>
            </div>

            <div className="flex gap-2 mt-5">
              <button onClick={() => setModal(null)}
                className="flex-1 py-2 rounded-lg border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50">
                Cancelar
              </button>
              <button onClick={handleSave} disabled={saving || !form.nome.trim()}
                className="flex-1 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-50"
                style={{ backgroundColor: PRIMARY }}>
                {saving ? 'A guardar...' : 'Guardar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm mx-4 p-6">
            <h2 className="font-bold text-gray-900 mb-2" style={{ fontFamily: 'var(--font-lora, serif)' }}>Eliminar cliente?</h2>
            <p className="text-sm text-gray-500 mb-5">Todos os dados associados serão apagados permanentemente.</p>
            <div className="flex gap-2">
              <button onClick={() => setConfirmDelete(false)}
                className="flex-1 py-2 rounded-lg border border-gray-200 text-sm font-medium text-gray-600">Cancelar</button>
              <button onClick={handleDelete} className="flex-1 py-2 rounded-lg text-sm font-semibold text-white bg-red-600">Eliminar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
