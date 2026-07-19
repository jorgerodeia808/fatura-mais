import { createClient } from '@/lib/supabase/server'
import CaixaClient from './CaixaClient'

export default async function CaixaPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const ADMIN_EMAILS = (process.env.ADMIN_EMAILS ?? 'jorgerodeia808@gmail.com')
    .split(',').map((e) => e.trim().toLowerCase())
  const isAdmin = !!user?.email && ADMIN_EMAILS.includes(user.email.toLowerCase())

  return <CaixaClient email={user?.email ?? ''} isAdmin={isAdmin} />
}
