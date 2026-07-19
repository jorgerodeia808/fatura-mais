-- ================================================================
-- Fatura+ — Livro de Caixa
-- Tabela de movimentos (entradas/saídas) + RLS
-- Executa este ficheiro no SQL Editor do Supabase
-- ================================================================

CREATE TABLE IF NOT EXISTS public.movimentos (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  data        DATE NOT NULL,
  tipo        TEXT NOT NULL CHECK (tipo IN ('in', 'out')),
  valor       NUMERIC(12, 2) NOT NULL CHECK (valor >= 0),
  descricao   TEXT NOT NULL,
  categoria   TEXT NOT NULL,
  ambito      TEXT NOT NULL DEFAULT 'Empresarial' CHECK (ambito IN ('Empresarial', 'Pessoal')),
  criado_em   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS movimentos_user_id_idx ON public.movimentos(user_id);
CREATE INDEX IF NOT EXISTS movimentos_data_idx ON public.movimentos(data);

ALTER TABLE public.movimentos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Utilizador gere os seus movimentos" ON public.movimentos;
CREATE POLICY "Utilizador gere os seus movimentos" ON public.movimentos
  FOR ALL USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
