import type { CRMCliente, CRMEmpresaMes, CRMPessoalMes, CRMReuniao, CRMObjetivo, CRMEmpresaClientesMes, CRMPessoalCredito, CRMPessoalCartao, CRMPessoalPoupanca } from './types'
import { MESES } from './types'

function fmt(v: number) { return v.toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' }) }
function pct(v: number) { return `${v.toFixed(1)}%` }

// ── Excel export ───────────────────────────────────────────────

export async function exportarExcel(
  cliente: CRMCliente,
  data: {
    empMeses?: CRMEmpresaMes[]
    pesMeses?: CRMPessoalMes[]
    reunioes?: CRMReuniao[]
    objetivos?: CRMObjetivo[]
  }
) {
  const XLSX = await import('xlsx')
  const wb = XLSX.utils.book_new()

  const fichaRows = [
    ['Campo', 'Valor'],
    ['Nome', cliente.nome],
    ['Tipo', cliente.tipo],
    ['Email', cliente.email ?? ''],
    ['Telefone', cliente.telefone ?? ''],
    ['Nicho', cliente.nicho ?? ''],
    ['Plano', cliente.plano ?? ''],
    ['Estado', cliente.estado],
    ['Notas', cliente.notas ?? ''],
    ['Criado em', new Date(cliente.created_at).toLocaleDateString('pt-PT')],
  ]
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(fichaRows), 'Ficha')

  if (data.empMeses?.length) {
    const rows = [['Mês', 'Ano', 'Receita (€)', 'Despesas (€)', 'Lucro (€)', 'Margem (%)', 'Notas']]
    data.empMeses.forEach(m => {
      const lucro = m.receita - m.despesas
      const margem = m.receita > 0 ? ((lucro / m.receita) * 100).toFixed(1) : '0.0'
      rows.push([MESES[m.mes - 1], String(m.ano), m.receita.toFixed(2), m.despesas.toFixed(2), lucro.toFixed(2), margem, m.notas ?? ''])
    })
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'Empresa - Meses')
  }

  if (data.pesMeses?.length) {
    const rows = [['Mês', 'Ano', 'Receita (€)', 'Despesas (€)', 'Poupança (€)', 'Notas']]
    data.pesMeses.forEach(m => {
      rows.push([MESES[m.mes - 1], String(m.ano), m.receita.toFixed(2), m.despesas.toFixed(2), m.poupanca.toFixed(2), m.notas ?? ''])
    })
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'Pessoal - Meses')
  }

  if (data.reunioes?.length) {
    const rows = [['Data', 'Hora', 'Assunto', 'Estado', 'Notas']]
    data.reunioes.forEach(r => rows.push([r.data, r.hora ?? '', r.assunto ?? '', r.estado, r.notas ?? '']))
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'Reuniões')
  }

  if (data.objetivos?.length) {
    const rows = [['Título', 'Estado', 'Meta', 'Atual', 'Prazo']]
    data.objetivos.forEach(o => rows.push([o.titulo, o.estado, String(o.meta ?? ''), String(o.atual), o.prazo ?? '']))
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'Objetivos')
  }

  XLSX.writeFile(wb, `CRM_${cliente.nome.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.xlsx`)
}

// ── PDF export ─────────────────────────────────────────────────

interface PDFData {
  empMeses?: CRMEmpresaMes[]
  pesMeses?: CRMPessoalMes[]
  cliMes?: CRMEmpresaClientesMes[]
  reunioes?: CRMReuniao[]
  objetivos?: CRMObjetivo[]
  creditos?: CRMPessoalCredito[]
  cartoes?: CRMPessoalCartao[]
  poupancas?: CRMPessoalPoupanca[]
}

export async function exportarPDF(cliente: CRMCliente, data: PDFData) {
  const { default: jsPDF } = await import('jspdf')

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const W = pdf.internal.pageSize.getWidth()
  const H = pdf.internal.pageSize.getHeight()
  const M = 14
  let y = 0

  const PRIMARY_R = 14, PRIMARY_G = 67, PRIMARY_B = 36
  const GOLD_R = 201, GOLD_G = 168, GOLD_B = 76

  function newPage() {
    pdf.addPage()
    y = M
  }

  function checkY(needed: number) {
    if (y + needed > H - M) newPage()
  }

  function section(title: string) {
    checkY(12)
    pdf.setFillColor(PRIMARY_R, PRIMARY_G, PRIMARY_B)
    pdf.rect(M, y, W - M * 2, 7, 'F')
    pdf.setTextColor(255, 255, 255)
    pdf.setFontSize(9)
    pdf.setFont('helvetica', 'bold')
    pdf.text(title.toUpperCase(), M + 3, y + 5)
    pdf.setTextColor(30, 30, 30)
    y += 10
  }

  function row(label: string, value: string, highlight = false) {
    checkY(6)
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(9)
    pdf.setTextColor(100, 100, 100)
    pdf.text(label, M + 2, y + 4)
    pdf.setTextColor(highlight ? PRIMARY_R : 30, highlight ? PRIMARY_G : 30, highlight ? PRIMARY_B : 30)
    pdf.setFont('helvetica', highlight ? 'bold' : 'normal')
    pdf.text(value, W - M - 2, y + 4, { align: 'right' })
    pdf.setDrawColor(230, 230, 230)
    pdf.line(M, y + 6, W - M, y + 6)
    y += 7
  }

  function tableHeader(cols: { label: string; w: number; align?: 'left' | 'right' }[]) {
    checkY(8)
    pdf.setFillColor(245, 245, 245)
    pdf.rect(M, y, W - M * 2, 6, 'F')
    pdf.setFontSize(8)
    pdf.setFont('helvetica', 'bold')
    pdf.setTextColor(100, 100, 100)
    let x = M + 2
    cols.forEach(c => {
      if (c.align === 'right') pdf.text(c.label, x + c.w - 2, y + 4.5, { align: 'right' })
      else pdf.text(c.label, x, y + 4.5)
      x += c.w
    })
    y += 7
  }

  function tableRow(cols: { label: string; w: number; align?: 'left' | 'right' }[], values: string[], idx: number) {
    checkY(6)
    if (idx % 2 === 0) { pdf.setFillColor(252, 252, 252); pdf.rect(M, y, W - M * 2, 6, 'F') }
    pdf.setFontSize(8)
    pdf.setFont('helvetica', 'normal')
    pdf.setTextColor(40, 40, 40)
    let x = M + 2
    cols.forEach((c, i) => {
      if (c.align === 'right') pdf.text(values[i] ?? '', x + c.w - 2, y + 4.5, { align: 'right' })
      else pdf.text(values[i] ?? '', x, y + 4.5)
      x += c.w
    })
    y += 6
  }

  // ── Cover ──
  pdf.setFillColor(PRIMARY_R, PRIMARY_G, PRIMARY_B)
  pdf.rect(0, 0, W, 50, 'F')

  pdf.setTextColor(255, 255, 255)
  pdf.setFontSize(28)
  pdf.setFont('helvetica', 'bold')
  pdf.text('Fatura+', M, 25)
  pdf.setFontSize(11)
  pdf.setFont('helvetica', 'normal')
  pdf.setTextColor(GOLD_R, GOLD_G, GOLD_B)
  pdf.text('Relatório de Cliente', M, 34)

  pdf.setTextColor(30, 30, 30)
  pdf.setFontSize(20)
  pdf.setFont('helvetica', 'bold')
  pdf.text(cliente.nome, M, 65)

  pdf.setFontSize(10)
  pdf.setFont('helvetica', 'normal')
  pdf.setTextColor(100, 100, 100)
  pdf.text(`${cliente.tipo === 'empresa' ? 'Empresa' : 'Pessoal'} · ${cliente.estado}`, M, 74)
  if (cliente.email) pdf.text(cliente.email, M, 81)
  if (cliente.telefone) pdf.text(cliente.telefone, M, 88)
  pdf.text(`Gerado em ${new Date().toLocaleDateString('pt-PT')}`, M, 100)

  if (cliente.notas) {
    pdf.setFontSize(9)
    pdf.setTextColor(120, 120, 120)
    pdf.text(cliente.notas, M, 110, { maxWidth: W - M * 2 })
  }

  // ── Empresa section ──
  if (data.empMeses?.length) {
    newPage()
    section('Dados financeiros — Empresa')
    y += 2

    const empMeses = data.empMeses.slice(0, 12)
    const receitas = empMeses.map(m => m.receita)
    const totalReceita = receitas.reduce((a, b) => a + b, 0)
    const totalDespesas = empMeses.reduce((a, m) => a + m.despesas, 0)
    const totalLucro = totalReceita - totalDespesas
    const mediaReceita = totalReceita / empMeses.length

    row('Período analisado', `${empMeses.length} meses`)
    row('Receita total', fmt(totalReceita), true)
    row('Despesas totais', fmt(totalDespesas))
    row('Lucro total', fmt(totalLucro), totalLucro > 0)
    row('Média mensal receita', fmt(mediaReceita))
    row('Margem média', totalReceita > 0 ? pct((totalLucro / totalReceita) * 100) : '—')

    y += 4
    const cols = [
      { label: 'Mês', w: 30 },
      { label: 'Receita', w: 40, align: 'right' as const },
      { label: 'Despesas', w: 40, align: 'right' as const },
      { label: 'Lucro', w: 40, align: 'right' as const },
      { label: 'Margem', w: 28, align: 'right' as const },
    ]
    tableHeader(cols)
    empMeses.forEach((m, i) => {
      const lucro = m.receita - m.despesas
      const margem = m.receita > 0 ? pct((lucro / m.receita) * 100) : '—'
      tableRow(cols, [`${MESES[m.mes - 1]} ${m.ano}`, fmt(m.receita), fmt(m.despesas), fmt(lucro), margem], i)
    })

    if (data.cliMes?.length) {
      y += 6
      section('Clientes por mês')
      y += 2
      const cCols = [
        { label: 'Mês', w: 35 },
        { label: 'Novos', w: 35, align: 'right' as const },
        { label: 'Recorrentes', w: 45, align: 'right' as const },
        { label: 'Total', w: 30, align: 'right' as const },
        { label: 'Taxa Rec.', w: 33, align: 'right' as const },
      ]
      tableHeader(cCols)
      data.cliMes.slice(0, 12).forEach((c, i) => {
        const total = c.novos + c.recorrentes
        const taxa = total > 0 ? pct((c.recorrentes / total) * 100) : '—'
        tableRow(cCols, [`${MESES[c.mes - 1]} ${c.ano}`, String(c.novos), String(c.recorrentes), String(total), taxa], i)
      })
    }
  }

  // ── Pessoal section ──
  if (data.pesMeses?.length) {
    newPage()
    section('Dados financeiros — Pessoal')
    y += 2

    const pesMeses = data.pesMeses.slice(0, 12)
    const totalReceita = pesMeses.reduce((a, m) => a + m.receita, 0)
    const totalDespesas = pesMeses.reduce((a, m) => a + m.despesas, 0)
    const totalPoupanca = pesMeses.reduce((a, m) => a + m.poupanca, 0)

    row('Período analisado', `${pesMeses.length} meses`)
    row('Rendimento total', fmt(totalReceita), true)
    row('Despesas totais', fmt(totalDespesas))
    row('Poupança total', fmt(totalPoupanca))
    row('Taxa poupança média', totalReceita > 0 ? pct((totalPoupanca / totalReceita) * 100) : '—')

    if (data.creditos?.length) {
      const prestacoes = data.creditos.reduce((a, c) => a + c.prestacao_mensal, 0)
      row('Prestações mensais (créditos)', fmt(prestacoes))
    }
    if (data.cartoes?.length) {
      const juros = data.cartoes.reduce((a, c) => a + (c.saldo_usado * c.taxa_juros / 100 / 12), 0)
      row('Juros mensais estimados (cartões)', fmt(juros))
    }

    y += 4
    const cols = [
      { label: 'Mês', w: 30 },
      { label: 'Rendimento', w: 45, align: 'right' as const },
      { label: 'Despesas', w: 40, align: 'right' as const },
      { label: 'Poupança', w: 40, align: 'right' as const },
      { label: 'Taxa Poup.', w: 23, align: 'right' as const },
    ]
    tableHeader(cols)
    pesMeses.forEach((m, i) => {
      const taxa = m.receita > 0 ? pct((m.poupanca / m.receita) * 100) : '—'
      tableRow(cols, [`${MESES[m.mes - 1]} ${m.ano}`, fmt(m.receita), fmt(m.despesas), fmt(m.poupanca), taxa], i)
    })

    if (data.poupancas?.length) {
      y += 6
      section('Poupanças')
      y += 2
      const pCols = [
        { label: 'Nome', w: 60 },
        { label: 'Atual', w: 40, align: 'right' as const },
        { label: 'Objetivo', w: 40, align: 'right' as const },
        { label: 'Progresso', w: 38, align: 'right' as const },
      ]
      tableHeader(pCols)
      data.poupancas.forEach((p, i) => {
        const prog = p.objetivo ? pct((p.valor_atual / p.objetivo) * 100) : '—'
        tableRow(pCols, [p.nome, fmt(p.valor_atual), p.objetivo ? fmt(p.objetivo) : '—', prog], i)
      })
    }
  }

  // ── Reuniões ──
  if (data.reunioes?.length) {
    checkY(20)
    y += 4
    section('Reuniões')
    y += 2
    const cols = [
      { label: 'Data', w: 28 },
      { label: 'Hora', w: 20 },
      { label: 'Assunto', w: 80 },
      { label: 'Estado', w: 30, align: 'right' as const },
    ]
    tableHeader(cols)
    data.reunioes.slice(0, 20).forEach((r, i) => {
      tableRow(cols, [r.data, r.hora ?? '—', r.assunto ?? '—', r.estado], i)
    })
  }

  // ── Objetivos ──
  if (data.objetivos?.length) {
    checkY(20)
    y += 4
    section('Objetivos')
    y += 2
    data.objetivos.forEach((o, i) => {
      checkY(10)
      pdf.setFontSize(9)
      pdf.setFont('helvetica', 'bold')
      pdf.setTextColor(30, 30, 30)
      pdf.text(o.titulo, M + 2, y + 4)
      pdf.setFont('helvetica', 'normal')
      pdf.setTextColor(100, 100, 100)
      pdf.setFontSize(8)
      const prog = o.meta ? ` · ${pct((o.atual / o.meta) * 100)} concluído` : ''
      pdf.text(`${o.estado}${prog}${o.prazo ? ' · prazo: ' + o.prazo : ''}`, M + 2, y + 9)
      if (i < data.objetivos!.length - 1) { pdf.setDrawColor(230, 230, 230); pdf.line(M, y + 11, W - M, y + 11) }
      y += 12
    })
  }

  // Footer on all pages
  const totalPages = (pdf.internal as unknown as { getNumberOfPages: () => number }).getNumberOfPages()
  for (let p = 1; p <= totalPages; p++) {
    pdf.setPage(p)
    pdf.setFontSize(7)
    pdf.setTextColor(180, 180, 180)
    pdf.text(`Fatura+ CRM · ${new Date().toLocaleDateString('pt-PT')} · pág. ${p} de ${totalPages}`, W / 2, H - 6, { align: 'center' })
  }

  pdf.save(`Relatorio_${cliente.nome.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`)
}
