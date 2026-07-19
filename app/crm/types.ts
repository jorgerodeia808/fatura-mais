export interface CRMCliente {
  id: string
  nome: string
  email: string | null
  telefone: string | null
  nicho: string | null
  plano: string | null
  estado: string
  tipo: string // 'empresa' | 'pessoal'
  linked_id: string | null
  notas: string | null
  created_at: string
}

export interface CRMReuniao {
  id: string
  cliente_id: string
  data: string
  hora: string | null
  assunto: string | null
  notas: string | null
  estado: string
  created_at: string
}

export interface CRMObjetivo {
  id: string
  cliente_id: string
  titulo: string
  descricao: string | null
  meta: number | null
  atual: number
  prazo: string | null
  estado: string
  created_at: string
}

export interface CRMLink {
  id: string
  cliente_id: string
  titulo: string
  url: string
  descricao: string | null
  created_at: string
}

// ── Empresa ──────────────────────────────────────────────────

export interface CRMEmpresaMes {
  id: string
  cliente_id: string
  ano: number
  mes: number
  receita: number
  despesas: number
  notas: string | null
  created_at: string
}

export interface CRMEmpresaServico {
  id: string
  cliente_id: string
  nome: string
  preco: number
  descricao: string | null
  ativo: boolean
  created_at: string
}

export interface CRMEmpresaDespesaFixa {
  id: string
  cliente_id: string
  nome: string
  valor: number
  categoria: string | null
  ativo: boolean
  created_at: string
}

export interface CRMEmpresaDespesaVariavel {
  id: string
  cliente_id: string
  nome: string
  valor: number
  data: string
  categoria: string | null
  ano_ref: number | null
  mes_ref: number | null
  created_at: string
}

export interface CRMEmpresaClientesMes {
  id: string
  cliente_id: string
  ano: number
  mes: number
  novos: number
  recorrentes: number
  created_at: string
}

export interface CRMEmpresaServicoMes {
  id: string
  cliente_id: string
  ano: number
  mes: number
  tipo: string
  quantidade: number
  valor_unitario: number
  created_at: string
}

// ── Pessoal ───────────────────────────────────────────────────

export interface CRMPessoalMes {
  id: string
  cliente_id: string
  ano: number
  mes: number
  receita: number
  despesas: number
  poupanca: number
  notas: string | null
  created_at: string
}

export interface CRMPessoalDespesa {
  id: string
  cliente_id: string
  nome: string
  valor: number
  data: string
  categoria: string | null
  created_at: string
}

export interface CRMPessoalDivida {
  id: string
  cliente_id: string
  nome: string
  valor_total: number
  valor_pago: number
  prazo: string | null
  estado: string
  created_at: string
}

export interface CRMPessoalDividaHist {
  id: string
  divida_id: string
  valor: number
  data: string
  notas: string | null
  created_at: string
}

export interface CRMPessoalCartao {
  id: string
  cliente_id: string
  nome: string
  limite: number
  saldo_usado: number
  taxa_juros: number
  ativo: boolean
  created_at: string
}

export interface CRMPessoalCredito {
  id: string
  cliente_id: string
  nome: string
  valor_total: number
  valor_pago: number
  prestacao_mensal: number
  taxa_juros: number
  data_inicio: string | null
  estado: string
  created_at: string
}

export interface CRMPessoalPoupanca {
  id: string
  cliente_id: string
  nome: string
  valor_atual: number
  objetivo: number | null
  data_objetivo: string | null
  created_at: string
}

// ── Helpers ───────────────────────────────────────────────────

export const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
export const MESES_FULL = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']

export const NICHOS = [
  { value: 'barbeiro', label: 'Barbearia' },
  { value: 'nails', label: 'Nails+' },
  { value: 'lash', label: 'Lash+' },
  { value: 'tatuador', label: 'Tattoo+' },
  { value: 'outro', label: 'Outro' },
]

export const ESTADOS_CLIENTE = [
  { value: 'ativo', label: 'Ativo' },
  { value: 'prospeto', label: 'Prospeto' },
  { value: 'inativo', label: 'Inativo' },
]

export const TIPOS_CLIENTE = [
  { value: 'empresa', label: 'Empresa' },
  { value: 'pessoal', label: 'Pessoal' },
]

export const PRIMARY = '#0e4324'
export const GOLD = '#c9a84c'

export function fmtEuro(v: number) {
  return v.toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' })
}

export function fmtPct(v: number, decimals = 1) {
  return `${v.toFixed(decimals)}%`
}

export function fmtData(d: string) {
  return new Date(d + 'T12:00:00').toLocaleDateString('pt-PT', { day: '2-digit', month: 'short', year: 'numeric' })
}

export function diasUteisNoMes(ano: number, mes: number) {
  let count = 0
  const d = new Date(ano, mes - 1, 1)
  while (d.getMonth() === mes - 1) {
    const dow = d.getDay()
    if (dow !== 0 && dow !== 6) count++
    d.setDate(d.getDate() + 1)
  }
  return count
}

export function mesesAnteriores(ano: number, mes: number, n: number) {
  const result: { ano: number; mes: number }[] = []
  let a = ano, m = mes
  for (let i = 0; i < n; i++) {
    m--
    if (m === 0) { m = 12; a-- }
    result.push({ ano: a, mes: m })
  }
  return result
}
