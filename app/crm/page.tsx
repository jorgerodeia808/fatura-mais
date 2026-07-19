export const dynamic = 'force-dynamic'

import { createAdminClient } from '@/lib/supabase/admin'
import CRM from './CRM'

export default async function CRMPage() {
  const supabase = createAdminClient()
  const { data: clientes } = await supabase
    .from('crm_clientes')
    .select('*')
    .order('nome')

  return <CRM clientesIniciais={clientes ?? []} />
}
