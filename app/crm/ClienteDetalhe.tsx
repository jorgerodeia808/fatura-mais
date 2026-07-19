'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { CRMCliente } from './types'
import { NICHOS, ESTADOS_CLIENTE, PRIMARY, GOLD } from './types'
import { exportarExcel, exportarPDF } from './exportUtils'
import ReunioesTab from './tabs/ReunioesTab'
import ObjetivosTab from './tabs/ObjetivosTab'
import LinksTab from './tabs/LinksTab'
import EmpresaTab from './tabs/EmpresaTab'
import PessoalTab from './tabs/PessoalTab'
import CombinedTab from './tabs/CombinedTab'

const estadoBadge: Record<string, string> = {
  ativo: 'bg-green-100 text-green-700',
  prospeto: 'bg-amber-100 text-amber-700',
  inativo: 'bg-gray-100 text-gray-500',
}

interface Props {
  cliente: CRMCliente
  linkedCliente: CRMCliente | null
  todosClientes: CRMCliente[]
  onEdit: () => void
  onDelete: () => void
  onUpdate: (c: CRMCliente) => void
}

export default function ClienteDetalhe({ cliente, linkedCliente, onEdit, onDelete }: Props) {
  const supabase = createClient()
  const [tab, setTab] = useState('reunioes')
  const [exporting, setExporting] = useState<'pdf' | 'xlsx' | null>(null)

  const fetchAllData = async () => {
    const [em, pm, cm, re, ob, cr, ca, po] = await Promise.all([
      supabase.from('crm_empresa_meses').select('*').eq('cliente_id', cliente.id).order('ano', { ascending: false }).order('mes', { ascending: false }),
      supabase.from('crm_pessoal_meses').select('*').eq('cliente_id', cliente.id).order('ano', { ascending: false }).order('mes', { ascending: false }),
      supabase.from('crm_empresa_clientes_mes').select('*').eq('cliente_id', cliente.id).order('ano', { ascending: false }).order('mes', { ascending: false }),
      supabase.from('crm_reunioes').select('*').eq('cliente_id', cliente.id).order('data', { ascending: false }),
      supabase.from('crm_objetivos').select('*').eq('cliente_id', cliente.id),
      supabase.from('crm_pessoal_creditos').select('*').eq('cliente_id', cliente.id),
      supabase.from('crm_pessoal_cartoes').select('*').eq('cliente_id', cliente.id),
      supabase.from('crm_pessoal_poupancas').select('*').eq('cliente_id', cliente.id),
    ])
    return {
      empMeses: em.data ?? [],
      pesMeses: pm.data ?? [],
      cliMes: cm.data ?? [],
      reunioes: re.data ?? [],
      objetivos: ob.data ?? [],
      creditos: cr.data ?? [],
      cartoes: ca.data ?? [],
      poupancas: po.data ?? [],
    }
  }

  const handleExcelExport = async () => {
    setExporting('xlsx')
    try {
      const data = await fetchAllData()
      await exportarExcel(cliente, data)
    } finally {
      setExporting(null)
    }
  }

  const handlePDFExport = async () => {
    setExporting('pdf')
    try {
      const data = await fetchAllData()
      await exportarPDF(cliente, data)
    } finally {
      setExporting(null)
    }
  }
  const nichoLabel = NICHOS.find(n => n.value === cliente.nicho)?.label ?? cliente.nicho ?? null

  const baseTabs = [
    { id: 'reunioes', label: 'Reuniões', icon: 'event' },
    { id: 'objetivos', label: 'Objetivos', icon: 'flag' },
    { id: 'links', label: 'Links', icon: 'link' },
    ...(cliente.tipo === 'empresa' || !cliente.tipo ? [{ id: 'empresa', label: 'Empresa', icon: 'store' }] : []),
    ...(cliente.tipo === 'pessoal' ? [{ id: 'pessoal', label: 'Pessoal', icon: 'person' }] : []),
    ...(linkedCliente ? [{ id: 'combined', label: 'Combinado', icon: 'hub' }] : []),
  ]

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <div
              className="w-12 h-12 rounded-full flex items-center justify-center text-white font-bold text-lg flex-shrink-0"
              style={{ backgroundColor: cliente.tipo === 'pessoal' ? '#6d28d9' : PRIMARY }}
            >
              {cliente.nome.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg font-bold text-gray-900">{cliente.nome}</h1>
                <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${estadoBadge[cliente.estado] ?? 'bg-gray-100 text-gray-500'}`}>
                  {ESTADOS_CLIENTE.find(e => e.value === cliente.estado)?.label ?? cliente.estado}
                </span>
                {nichoLabel && (
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">{nichoLabel}</span>
                )}
                {cliente.plano && (
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-purple-50 text-purple-700">{cliente.plano}</span>
                )}
              </div>
              <div className="flex items-center gap-4 mt-1 flex-wrap">
                {cliente.email && (
                  <span className="text-xs text-gray-500 flex items-center gap-1">
                    <span className="material-symbols-outlined text-[13px]">mail</span>{cliente.email}
                  </span>
                )}
                {cliente.telefone && (
                  <span className="text-xs text-gray-500 flex items-center gap-1">
                    <span className="material-symbols-outlined text-[13px]">phone</span>{cliente.telefone}
                  </span>
                )}
                {linkedCliente && (
                  <span className="text-xs flex items-center gap-1" style={{ color: GOLD }}>
                    <span className="material-symbols-outlined text-[13px]">link</span>
                    {linkedCliente.nome}
                  </span>
                )}
              </div>
              {cliente.notas && (
                <p className="text-xs text-gray-400 mt-1 italic">{cliente.notas}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button onClick={handleExcelExport} disabled={exporting !== null} title="Exportar Excel"
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-600 hover:bg-gray-50 transition-colors disabled:opacity-50">
              <span className="material-symbols-outlined text-[15px]">table_view</span>
              {exporting === 'xlsx' ? '...' : 'XLSX'}
            </button>
            <button onClick={handlePDFExport} disabled={exporting !== null} title="Exportar PDF"
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-600 hover:bg-gray-50 transition-colors disabled:opacity-50">
              <span className="material-symbols-outlined text-[15px]">picture_as_pdf</span>
              {exporting === 'pdf' ? '...' : 'PDF'}
            </button>
            <button onClick={onEdit}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors">
              <span className="material-symbols-outlined text-[15px]">edit</span>Editar
            </button>
            <button onClick={onDelete}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-100 text-sm font-medium text-red-500 hover:bg-red-50 transition-colors">
              <span className="material-symbols-outlined text-[15px]">delete</span>
            </button>
          </div>
        </div>

        <div className="flex gap-1 mt-4 -mb-4 border-b border-gray-100 overflow-x-auto">
          {baseTabs.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 px-3 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                tab === t.id ? 'border-[#0e4324] text-[#0e4324]' : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}>
              <span className="material-symbols-outlined text-[15px]">{t.icon}</span>
              {t.label}
              {t.id === 'combined' && (
                <span className="text-[10px] px-1 py-0.5 rounded" style={{ backgroundColor: GOLD + '22', color: GOLD }}>novo</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Tab content */}
      <div className="flex-1 overflow-y-auto p-6">
        {tab === 'reunioes' && <ReunioesTab clienteId={cliente.id} />}
        {tab === 'objetivos' && <ObjetivosTab clienteId={cliente.id} />}
        {tab === 'links' && <LinksTab clienteId={cliente.id} />}
        {tab === 'empresa' && <EmpresaTab clienteId={cliente.id} />}
        {tab === 'pessoal' && <PessoalTab clienteId={cliente.id} />}
        {tab === 'combined' && linkedCliente && (
          <CombinedTab
            empresa={cliente.tipo === 'empresa' ? cliente : linkedCliente}
            pessoal={cliente.tipo === 'pessoal' ? cliente : linkedCliente}
          />
        )}
      </div>
    </div>
  )
}
