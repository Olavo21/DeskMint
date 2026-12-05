---
tipo: feature
estado: feita
versao: 1.5.0
criado: 2026-08-22
---
# Lotes e isenção de IRS

## Objetivo
Registar cada compra (lote) de um ativo e mostrar a situação fiscal do lote conforme o tipo de ativo.

## Comportamento esperado
- Cada lote tem data de compra, quantidade e preço unitário
- **Corrigido a 5 dez 2026 (1.9.0):** até aqui qualquer lote com ≥ 365 dias aparecia "Isento IRS",
  também ações e ETF. A regra passou para `lib/irsLots.ts` (`lotTaxStatus`), com testes:
  - Cripto: "Isenta em N dias" até aos 365 dias, depois "Isenta de IRS"
  - Ações/ETF: nunca isentas. < 365 dias → aviso de englobamento obrigatório (último escalão);
    ≥ 2 anos → exclusão parcial do ganho (2–5 anos 10%, 5–8 anos 20%, > 8 anos 30%)
  - Obrigações e outros: sem selo
- O texto fiscal está a ser revisto por um contabilista: [[04-Revisao/frases-fiscais-para-contabilista]]
- Validação de limites máximos em quantidade/valor no `LotsModal`

## Notas técnicas
- Ficheiros: `hooks/usePortfolioLots.ts`, `components/investments/LotsModal.tsx`
- Supabase: `dm_portfolio_lots` (RLS `user_id = auth.uid()`)
- Datas: comparar sempre duas strings ISO (`localIsoToday()` vs `purchase_date`), ambas lidas como UTC. Misturar `Date.parse('AAAA-MM-DD')` com `new Date()` dava um dia de erro perto dos 365 dias (corrigido)

## Ligações
- [[02-Features/investimentos-portefolio]]
- [[04-Bugs/datas-utc-vs-local]]
- [[05-Releases/v1.5.0]]
