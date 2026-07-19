'use client'

import { useState, useEffect, useCallback } from 'react'
import * as XLSX from 'xlsx'
import { createClient } from '@/lib/supabase/client'
import LogoutButton from '@/components/LogoutButton'

type Tipo = 'in' | 'out'
type Ambito = 'Empresarial' | 'Pessoal'

interface Movimento {
  id: string
  data: string
  tipo: Tipo
  valor: number
  descricao: string
  categoria: string
  ambito: Ambito
}

const CATEGORIES: Record<Tipo, string[]> = {
  in: ['Serviços (cortes, barbas, etc.)', 'Venda de produtos', 'Outras entradas'],
  out: ['Renda do espaço', 'Eletricidade / Água', 'Produtos e materiais', 'Manutenção de equipamento', 'Marketing / Redes sociais', 'Impostos / Contabilidade', 'Salários / Comissões', 'Outras saídas'],
}

const KEYWORD_MAP: { keywords: string[]; type: Tipo; category: string; scope: Ambito }[] = [
  { keywords: ['corte', 'barba', 'serviço', 'sobrancelha'], type: 'in', category: 'Serviços (cortes, barbas, etc.)', scope: 'Empresarial' },
  { keywords: ['produto', 'venda', 'cera', 'shampoo'], type: 'in', category: 'Venda de produtos', scope: 'Empresarial' },
  { keywords: ['renda da loja', 'renda do espaço', 'aluguer da loja'], type: 'out', category: 'Renda do espaço', scope: 'Empresarial' },
  { keywords: ['renda de casa', 'renda da casa', 'aluguer de casa'], type: 'out', category: 'Renda do espaço', scope: 'Pessoal' },
  { keywords: ['luz', 'eletricidade', 'água', 'edp'], type: 'out', category: 'Eletricidade / Água', scope: 'Empresarial' },
  { keywords: ['material', 'lâmina', 'toalha', 'compra'], type: 'out', category: 'Produtos e materiais', scope: 'Empresarial' },
  { keywords: ['máquina', 'manutenção', 'reparação'], type: 'out', category: 'Manutenção de equipamento', scope: 'Empresarial' },
  { keywords: ['instagram', 'anúncio', 'marketing', 'tiktok'], type: 'out', category: 'Marketing / Redes sociais', scope: 'Empresarial' },
  { keywords: ['imposto', 'iva', 'contabilista', 'finanças'], type: 'out', category: 'Impostos / Contabilidade', scope: 'Empresarial' },
  { keywords: ['salário', 'comissão', 'ordenado'], type: 'out', category: 'Salários / Comissões', scope: 'Empresarial' },
  { keywords: ['supermercado', 'mercado', 'ginásio', 'pessoal', 'família', 'restaurante', 'jantar'], type: 'out', category: 'Outras saídas', scope: 'Pessoal' },
]

function autoDetect(desc: string) {
  const lower = desc.toLowerCase()
  return KEYWORD_MAP.find((rule) => rule.keywords.some((k) => lower.includes(k))) ?? null
}

function formatEUR(n: number) {
  return n.toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '€'
}

function formatDate(d: string) {
  const dt = new Date(d + 'T00:00:00')
  return dt.toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function todayISO() {
  return new Date().toISOString().slice(0, 10)
}

export default function CaixaClient({ email, isAdmin }: { email: string; isAdmin: boolean }) {
  const supabase = createClient()

  const [movimentos, setMovimentos] = useState<Movimento[]>([])
  const [loading, setLoading] = useState(true)
  const [currentType, setCurrentType] = useState<Tipo>('in')
  const [date, setDate] = useState(todayISO())
  const [amount, setAmount] = useState('')
  const [desc, setDesc] = useState('')
  const [category, setCategory] = useState(CATEGORIES.in[0])
  const [scope, setScope] = useState<Ambito>('Empresarial')
  const [saving, setSaving] = useState(false)

  const carregar = useCallback(async () => {
    setLoading(true)
    const { data } = await supabase
      .from('movimentos')
      .select('*')
      .order('data', { ascending: false })
      .order('criado_em', { ascending: false })

    setMovimentos(
      (data ?? []).map((m) => ({
        id: m.id,
        data: m.data,
        tipo: m.tipo,
        valor: Number(m.valor),
        descricao: m.descricao,
        categoria: m.categoria,
        ambito: m.ambito,
      }))
    )
    setLoading(false)
  }, [supabase])

  useEffect(() => {
    carregar()
  }, [carregar])

  const escolherTipo = (t: Tipo) => {
    setCurrentType(t)
    setCategory(CATEGORIES[t][0])
  }

  const handleDescBlur = () => {
    const match = autoDetect(desc)
    if (match) {
      setCurrentType(match.type)
      setCategory(match.category)
      setScope(match.scope)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const valor = parseFloat(amount)
    if (!date || !valor || !desc.trim()) return

    setSaving(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setSaving(false); return }

    await supabase.from('movimentos').insert({
      user_id: user.id,
      data: date,
      tipo: currentType,
      valor,
      descricao: desc.trim(),
      categoria: category,
      ambito: scope,
    })

    setAmount('')
    setDesc('')
    setDate(todayISO())
    setSaving(false)
    await carregar()
  }

  const handleDelete = async (id: string) => {
    await supabase.from('movimentos').delete().eq('id', id)
    setMovimentos((prev) => prev.filter((m) => m.id !== id))
  }

  const handleExport = () => {
    if (movimentos.length === 0) {
      alert('Ainda não há registos para exportar.')
      return
    }
    const sorted = [...movimentos].sort((a, b) => new Date(a.data).getTime() - new Date(b.data).getTime())
    const rows = sorted.map((t) => ({
      Data: formatDate(t.data),
      Tipo: t.tipo === 'in' ? 'Entrada' : 'Saída',
      Âmbito: t.ambito,
      Descrição: t.descricao,
      Categoria: t.categoria,
      'Valor (€)': t.valor,
    }))

    const ws = XLSX.utils.json_to_sheet(rows)
    ws['!cols'] = [{ wch: 12 }, { wch: 10 }, { wch: 12 }, { wch: 35 }, { wch: 28 }, { wch: 12 }]
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Movimentos')

    const totalIn = movimentos.filter((t) => t.tipo === 'in').reduce((s, t) => s + t.valor, 0)
    const totalOut = movimentos.filter((t) => t.tipo === 'out').reduce((s, t) => s + t.valor, 0)
    const empIn = movimentos.filter((t) => t.tipo === 'in' && t.ambito === 'Empresarial').reduce((s, t) => s + t.valor, 0)
    const empOut = movimentos.filter((t) => t.tipo === 'out' && t.ambito === 'Empresarial').reduce((s, t) => s + t.valor, 0)
    const pesIn = movimentos.filter((t) => t.tipo === 'in' && t.ambito === 'Pessoal').reduce((s, t) => s + t.valor, 0)
    const pesOut = movimentos.filter((t) => t.tipo === 'out' && t.ambito === 'Pessoal').reduce((s, t) => s + t.valor, 0)

    const summaryRows = [
      { Resumo: 'Total Entradas', 'Valor (€)': totalIn },
      { Resumo: 'Total Saídas', 'Valor (€)': totalOut },
      { Resumo: 'Saldo Geral', 'Valor (€)': totalIn - totalOut },
      { Resumo: '', 'Valor (€)': '' },
      { Resumo: 'Saldo Empresarial', 'Valor (€)': empIn - empOut },
      { Resumo: 'Saldo Pessoal', 'Valor (€)': pesIn - pesOut },
    ]
    const ws2 = XLSX.utils.json_to_sheet(summaryRows)
    XLSX.utils.book_append_sheet(wb, ws2, 'Resumo')

    XLSX.writeFile(wb, `Fatura-Mais_Movimentos_${todayISO()}.xlsx`)
  }

  const totalIn = movimentos.filter((t) => t.tipo === 'in').reduce((s, t) => s + t.valor, 0)
  const totalOut = movimentos.filter((t) => t.tipo === 'out').reduce((s, t) => s + t.valor, 0)
  const empIn = movimentos.filter((t) => t.tipo === 'in' && t.ambito === 'Empresarial').reduce((s, t) => s + t.valor, 0)
  const empOut = movimentos.filter((t) => t.tipo === 'out' && t.ambito === 'Empresarial').reduce((s, t) => s + t.valor, 0)
  const pesIn = movimentos.filter((t) => t.tipo === 'in' && t.ambito === 'Pessoal').reduce((s, t) => s + t.valor, 0)
  const pesOut = movimentos.filter((t) => t.tipo === 'out' && t.ambito === 'Pessoal').reduce((s, t) => s + t.valor, 0)

  return (
    <div className="caixa-wrap">
      <style>{CSS}</style>
      <div className="topbar">
        <span className="topbar-user">{email}</span>
        <div className="topbar-actions">
          {isAdmin && <a href="/admin" className="topbar-link">Painel admin</a>}
          <LogoutButton className="topbar-link" />
        </div>
      </div>

      <div className="wrap">
        <header>
          <span className="eyebrow">Fatura+</span>
          <h1>Livro de Caixa</h1>
          <div className="sub">registo diário de entradas &amp; saídas</div>
        </header>

        <div className="summary">
          <div className="card in">
            <div className="label">Entradas</div>
            <div className="value">{formatEUR(totalIn)}</div>
          </div>
          <div className="card out">
            <div className="label">Saídas</div>
            <div className="value">{formatEUR(totalOut)}</div>
          </div>
          <div className="card bal">
            <div className="label">Saldo</div>
            <div className="value">{formatEUR(totalIn - totalOut)}</div>
          </div>
        </div>

        <div className="scope-summary">
          <div className="scope-card">
            <div className="scope-label">Saldo Empresarial</div>
            <div className="scope-value">{formatEUR(empIn - empOut)}</div>
          </div>
          <div className="scope-card">
            <div className="scope-label">Saldo Pessoal</div>
            <div className="scope-value">{formatEUR(pesIn - pesOut)}</div>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <h2>Novo registo</h2>
          <div className="type-toggle">
            <button type="button" className={`in ${currentType === 'in' ? 'active' : ''}`} onClick={() => escolherTipo('in')}>Entrada</button>
            <button type="button" className={`out ${currentType === 'out' ? 'active' : ''}`} onClick={() => escolherTipo('out')}>Saída</button>
          </div>
          <div className="row">
            <div>
              <label htmlFor="date">Data</label>
              <input type="date" id="date" value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
            <div>
              <label htmlFor="amount">Valor (€)</label>
              <input type="number" id="amount" step="0.01" min="0" placeholder="0,00" value={amount} onChange={(e) => setAmount(e.target.value)} required />
            </div>
          </div>
          <div className="row full">
            <div>
              <label htmlFor="desc">Descrição</label>
              <input type="text" id="desc" placeholder="ex: Corte + barba, Renda da loja, Produtos..." value={desc} onChange={(e) => setDesc(e.target.value)} onBlur={handleDescBlur} required />
            </div>
          </div>
          <div className="row">
            <div>
              <label htmlFor="category">Categoria</label>
              <select id="category" value={category} onChange={(e) => setCategory(e.target.value)}>
                {CATEGORIES[currentType].map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="scope">Âmbito</label>
              <select id="scope" value={scope} onChange={(e) => setScope(e.target.value as Ambito)}>
                <option value="Empresarial">Empresarial</option>
                <option value="Pessoal">Pessoal</option>
              </select>
            </div>
          </div>
          <button type="submit" className="submit-btn" disabled={saving}>{saving ? 'A guardar...' : 'Adicionar registo'}</button>
        </form>

        <div className="list-header">
          <h2>Registos</h2>
          <button className="export-btn" onClick={handleExport} type="button">Exportar para Excel</button>
        </div>

        <div>
          {loading ? (
            <div className="loading">A carregar...</div>
          ) : movimentos.length === 0 ? (
            <div className="empty">Ainda não há registos. Adiciona o primeiro acima.</div>
          ) : (
            movimentos.map((t) => (
              <div className="txn" key={t.id}>
                <div className="left">
                  <span className="desc">{t.descricao}</span>
                  <span className="meta">{formatDate(t.data)}</span>
                  <span className="tags">
                    <span className="cat">{t.categoria}</span>
                    <span className={`stamp ${t.ambito === 'Pessoal' ? 'scope-p' : 'scope-e'}`}>{t.ambito}</span>
                  </span>
                </div>
                <div className="right">
                  <span className={`amount ${t.tipo}`}>{t.tipo === 'in' ? '+' : '-'}{formatEUR(t.valor)}</span>
                  <button className="del" onClick={() => handleDelete(t.id)} title="Remover" type="button">✕</button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,600;9..144,700&family=IBM+Plex+Mono:wght@400;500;600;700&display=swap');

.caixa-wrap {
  --paper: #EFE9DC;
  --paper-card: #F7F3E9;
  --ink: #21201C;
  --ink-soft: #6B6558;
  --rule: #C9C0AC;
  --green: #3B6E4E;
  --green-wash: #E3EBE2;
  --red: #9C3B2E;
  --red-wash: #F1E2DD;
  --gold: #A47C2B;
  min-height: 100vh;
  background: var(--paper);
  background-image: repeating-linear-gradient(0deg, transparent, transparent 27px, rgba(107,101,88,0.09) 28px);
  color: var(--ink);
  font-family: 'IBM Plex Mono', monospace;
}
.caixa-wrap * { box-sizing: border-box; }

.topbar {
  max-width: 720px;
  margin: 0 auto;
  padding: 16px 20px 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
}
.topbar-user { color: var(--ink-soft); }
.topbar-actions { display: flex; gap: 16px; }
.topbar-link {
  background: none;
  border: none;
  color: var(--gold);
  font-family: 'IBM Plex Mono', monospace;
  font-size: 12px;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  padding: 0;
}
.topbar-link:hover { text-decoration: underline; }

.wrap { max-width: 720px; margin: 0 auto; padding: 24px 20px 90px; }
header { position: relative; margin-bottom: 36px; padding-bottom: 22px; text-align: center; }
header::after {
  content: '';
  position: absolute;
  bottom: 0; left: 0; right: 0;
  height: 10px;
  background:
    linear-gradient(135deg, var(--paper) 50%, transparent 50%) 0 0/10px 10px repeat-x,
    linear-gradient(-135deg, var(--paper) 50%, transparent 50%) 0 0/10px 10px repeat-x;
  background-color: var(--ink);
}
header .eyebrow { font-size: 11px; letter-spacing: 3px; text-transform: uppercase; color: var(--gold); font-weight: 600; display: block; margin-bottom: 6px; }
header h1 { font-family: 'Fraunces', serif; font-size: 30px; font-weight: 600; margin: 0; letter-spacing: 0.2px; }
header .sub { font-size: 11px; color: var(--ink-soft); margin-top: 6px; letter-spacing: 0.5px; }

.summary { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0; margin-bottom: 4px; border: 1.5px solid var(--ink); border-radius: 2px; }
.summary .card { background: var(--paper-card); padding: 16px 12px; text-align: center; border-right: 1px dashed var(--rule); }
.summary .card:last-child { border-right: none; }
.summary .card .label { font-size: 10px; text-transform: uppercase; letter-spacing: 1.2px; color: var(--ink-soft); margin-bottom: 8px; }
.summary .card .value { font-size: 19px; font-weight: 600; font-variant-numeric: tabular-nums; }
.summary .in .value { color: var(--green); }
.summary .out .value { color: var(--red); }
.summary .bal .value { color: var(--ink); }

.scope-summary { display: grid; grid-template-columns: 1fr 1fr; gap: 0; margin-bottom: 30px; border: 1.5px dashed var(--rule); border-top: none; }
.scope-card { padding: 10px 12px; text-align: center; border-right: 1px dashed var(--rule); }
.scope-card:last-child { border-right: none; }
.scope-label { font-size: 9px; text-transform: uppercase; letter-spacing: 1px; color: var(--ink-soft); margin-bottom: 3px; }
.scope-value { font-size: 14px; font-weight: 600; font-variant-numeric: tabular-nums; }

form { background: var(--paper-card); border: 1.5px solid var(--ink); border-radius: 2px; padding: 22px 20px; margin-bottom: 30px; }
form h2 { font-family: 'Fraunces', serif; font-weight: 600; font-size: 16px; margin: 0 0 16px; padding-bottom: 10px; border-bottom: 1px dashed var(--rule); }
.row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 12px; }
.row.full { grid-template-columns: 1fr; }
label { display: block; font-size: 10px; text-transform: uppercase; letter-spacing: 0.8px; color: var(--ink-soft); margin-bottom: 5px; }
input, select {
  width: 100%; padding: 9px 10px; border: 1px solid var(--rule); border-radius: 2px;
  font-size: 13.5px; background: var(--paper); color: var(--ink); font-family: 'IBM Plex Mono', monospace;
}
input:focus, select:focus { outline: none; border-color: var(--ink); }
.type-toggle { display: flex; gap: 8px; margin-bottom: 16px; }
.type-toggle button {
  flex: 1; padding: 10px; border-radius: 2px; border: 1.5px solid var(--rule); background: var(--paper);
  font-size: 12px; text-transform: uppercase; letter-spacing: 0.8px; font-weight: 600;
  font-family: 'IBM Plex Mono', monospace; cursor: pointer; color: var(--ink-soft);
}
.type-toggle button.active.in { background: var(--green-wash); border-color: var(--green); color: var(--green); }
.type-toggle button.active.out { background: var(--red-wash); border-color: var(--red); color: var(--red); }

.submit-btn {
  width: 100%; padding: 12px; border-radius: 2px; border: 1.5px solid var(--ink); background: var(--ink);
  color: var(--paper); font-size: 12.5px; font-weight: 600; text-transform: uppercase; letter-spacing: 1px;
  font-family: 'IBM Plex Mono', monospace; cursor: pointer; margin-top: 6px;
}
.submit-btn:hover { background: var(--green); border-color: var(--green); }
.submit-btn:disabled { opacity: 0.6; cursor: not-allowed; }

.list-header { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 14px; padding-bottom: 8px; border-bottom: 2px solid var(--ink); }
.list-header h2 { font-family: 'Fraunces', serif; font-weight: 600; font-size: 19px; margin: 0; }
.export-btn {
  padding: 8px 14px; border-radius: 2px; border: 1.5px solid var(--green); background: var(--green-wash);
  color: var(--green); font-size: 11px; text-transform: uppercase; letter-spacing: 0.6px; font-weight: 600;
  font-family: 'IBM Plex Mono', monospace; cursor: pointer;
}
.export-btn:hover { background: var(--green); color: var(--paper); }

.txn { background: var(--paper-card); border-bottom: 1px dashed var(--rule); padding: 13px 4px; display: flex; justify-content: space-between; align-items: center; }
.txn .left { display: flex; flex-direction: column; gap: 4px; }
.txn .desc { font-size: 13.5px; font-weight: 600; }
.txn .meta { font-size: 11px; color: var(--ink-soft); }
.txn .tags { display: flex; gap: 6px; margin-top: 2px; flex-wrap: wrap; }
.txn .cat { display: inline-block; font-size: 9px; text-transform: uppercase; letter-spacing: 0.4px; color: var(--ink-soft); border: 1px solid var(--rule); padding: 1px 6px; border-radius: 2px; }
.txn .stamp { display: inline-block; font-size: 9px; text-transform: uppercase; letter-spacing: 1px; font-weight: 700; padding: 1px 7px; border-radius: 2px; border: 1.5px solid; transform: rotate(-2deg); }
.txn .stamp.scope-e { color: var(--green); border-color: var(--green); }
.txn .stamp.scope-p { color: var(--gold); border-color: var(--gold); }
.txn .right { display: flex; align-items: center; gap: 12px; }
.txn .amount { font-size: 15px; font-weight: 700; font-variant-numeric: tabular-nums; }
.txn .amount.in { color: var(--green); }
.txn .amount.out { color: var(--red); }
.txn .del { background: none; border: none; color: var(--ink-soft); cursor: pointer; font-size: 15px; line-height: 1; padding: 4px; font-family: 'IBM Plex Mono', monospace; }
.txn .del:hover { color: var(--red); }

.empty { text-align: center; padding: 44px 20px; color: var(--ink-soft); font-size: 13px; border: 1px dashed var(--rule); font-style: italic; font-family: 'Fraunces', serif; }
.loading { text-align: center; padding: 20px; color: var(--ink-soft); font-size: 12px; }

@media (max-width: 480px) {
  .summary { grid-template-columns: 1fr; }
  .summary .card { border-right: none; border-bottom: 1px dashed var(--rule); }
  .summary .card:last-child { border-bottom: none; }
  .scope-summary { grid-template-columns: 1fr; }
  .scope-card { border-right: none; border-bottom: 1px dashed var(--rule); }
  .row { grid-template-columns: 1fr; }
}
`
