---
tipo: feature
estado: planeada
versao:
criado: 2026-12-07
---
# Evolução da carteira

## Objetivo
Mostrar como o valor total da carteira mudou ao longo do tempo, com dados reais
guardados pela app, e não um gráfico vazio.

## Porque é que o gráfico antigo saiu (1.9.1)
O gráfico "1M · 3M · YTD · 1A · 5A · Max" do Investir (e da Análise detalhada)
lia `dm_portfolio_snapshots` (`usePortfolioHistory`, somando `total_value` por
data). **Nada escreve nessa tabela:** nenhum código da app nem das Edge
Functions, nenhum trigger, nenhum cron. Verificado a 7 dez 2026: 0 linhas na
conta do dono e na `tester@`. O gráfico mostrou sempre "Sem dados para este
período". Saiu na 1.9.1; o código está no git (`PortfolioLineChart.tsx`,
`usePortfolioHistory.ts`, antes do commit da 1.9.1).

## Comportamento esperado
- Um registo por utilizador e por dia com o **valor total** da carteira (e,
  se for barato, o custo conhecido para mostrar o resultado no tempo).
- O gráfico só aparece com **≥ 30 dias** de registos. Antes disso, nada (ou
  uma linha "A recolher dados: N de 30 dias").
- Períodos limitados ao que existe (sem "5A" com 2 meses de dados).

## Notas técnicas
- Tabela nova (ex.: `dm_portfolio_daily`: `user_id`, `date`, `total_value`,
  `known_cost`, `unique (user_id, date)`), RLS só leitura para o próprio; escrita
  pela `service_role`.
- Cron diário (pg_cron ou Edge Function agendada) que soma
  `dm_portfolio_assets.current_value` por utilizador. Atenção: o
  `current_value` só é tão fresco quanto a última atualização do utilizador
  (importação ou edição); o cron regista o que lá está, não vai buscar preços.
- Decidir o que fazer a `dm_portfolio_snapshots` (por ativo, nunca usada):
  reaproveitar ou apagar.
- O resultado no tempo segue a regra única (`positionResult` /
  `summarizeResults`): dias com lotes parciais não inventam custo.
- Ficheiros: `app/(tabs)/investimentos.tsx`, `components/investments/AnaliseModal.tsx`.

## Critérios de pronto
- [ ] Tabela e cron criados, migração revista antes de aplicar
- [ ] Testado com a `tester@` (nunca a conta do dono)
- [ ] Gráfico escondido abaixo de 30 dias

## Ligações
- [[investimentos-portefolio]]
