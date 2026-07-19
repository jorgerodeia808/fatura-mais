import { NextResponse } from 'next/server'
import * as XLSX from 'xlsx'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const ADMIN_EMAILS = (process.env.ADMIN_EMAILS ?? 'jorgerodeia808@gmail.com')
    .split(',').map((e) => e.trim().toLowerCase())

  if (!user?.email || !ADMIN_EMAILS.includes(user.email.toLowerCase())) {
    return NextResponse.json({ error: 'Sem acesso' }, { status: 403 })
  }

  const admin = createAdminClient()
  const [{ data: movimentos }, { data: usersData }] = await Promise.all([
    admin.from('movimentos').select('*').order('data', { ascending: false }),
    admin.auth.admin.listUsers({ perPage: 1000 }),
  ])

  const emailById = new Map((usersData?.users ?? []).map((u) => [u.id, u.email ?? u.id]))

  const rows = (movimentos ?? []).map((m) => ({
    Utilizador: emailById.get(m.user_id) ?? m.user_id,
    Data: new Date(m.data).toLocaleDateString('pt-PT'),
    Tipo: m.tipo === 'in' ? 'Entrada' : 'Saída',
    Âmbito: m.ambito,
    Descrição: m.descricao,
    Categoria: m.categoria,
    'Valor (€)': Number(m.valor),
  }))

  const ws = XLSX.utils.json_to_sheet(rows)
  ws['!cols'] = [{ wch: 28 }, { wch: 12 }, { wch: 10 }, { wch: 12 }, { wch: 35 }, { wch: 28 }, { wch: 12 }]
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Todos os movimentos')

  const buffer: Uint8Array = XLSX.write(wb, { type: 'array', bookType: 'xlsx' })

  return new NextResponse(buffer as unknown as BodyInit, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="Fatura-Mais_Todos_${new Date().toISOString().slice(0, 10)}.xlsx"`,
    },
  })
}
