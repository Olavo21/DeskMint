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
- Um registo por posição e por dia, a **preço de mercado** desse dia (não o
  valor gravado na app), e o custo conhecido para mostrar o resultado no tempo.
- O gráfico só aparece com **≥ 30 dias** de registos. Antes disso, nada (ou
  uma linha "A recolher dados: N de 30 dias").
- Períodos limitados ao que existe (sem "5A" com 2 meses de dados).

## Notas técnicas

### Preços: o cron vai buscá-los (decidido a 7 dez 2026)
Guardar só o `current_value` gravado não serve: fica igual entre importações e
a linha sai plana, o que dá uma ideia errada da carteira. O cron diário, do lado
do servidor (sem CORS):
- **Preço de fecho:** Yahoo `/v8/finance/chart/{símbolo}?range=5d&interval=1d`,
  último fecho. Cobre os ETF `.DE`, que a Finnhub grátis não tem (verificado a 7
  dez: VWCE.DE, AAPL e BTC-EUR dão histórico). Mesma conversão de símbolos da
  app: `.US` retirado, cripto como `BASE-EUR`.
- **Cache da `market-data`:** só tem as cotações que alguém pediu no último
  minuto (TTL 60 s), por isso não chega para um cron. Pode servir de primeira
  tentativa para ações dos EUA; a Yahoo fica como fonte principal.
- **Moeda:** a Yahoo devolve na moeda da bolsa (AAPL em USD, VWCE.DE em EUR). O
  valor guardado tem de estar na moeda da app: câmbio do mesmo dia pela Yahoo
  (`EURUSD=X`, …), com a taxa guardada na linha.
- **Unidades:** `dm_portfolio_assets.units` no dia do registo × preço.
- **Sem preço** (ticker desconhecido, Yahoo em baixo): usa o `current_value`
  gravado e marca a linha (`price_source = 'stored'`), para se saber que esse dia
  não é preço de mercado.
- **Limites:** a Yahoo não é oficial; pedidos em série com pausa, e um símbolo
  pedido uma vez por dia para todos os utilizadores que o têm.

### Reaproveitar `dm_portfolio_snapshots` (avaliado a 7 dez 2026)
Esquema atual: `id`, `portfolio_asset_id` (FK `ON DELETE CASCADE`), `date`,
`price`, `total_value`, `unique (portfolio_asset_id, date)`, RLS com uma política
`ALL` (`portfolio_snapshots_own`). 0 linhas. **Serve, com ajustes**, e dá de
graça o histórico por posição:
- **Acrescentar `user_id`** (not null): o total por dia passa a ser uma soma
  direta, sem juntar com `dm_portfolio_assets`.
- **Trocar o `ON DELETE CASCADE`.** Hoje, apagar ou vender um ativo apaga o
  histórico dele, e os totais dos dias passados encolhem. Passar a
  `ON DELETE SET NULL` (coluna nullable) e guardar `ticker` na linha.
- **Acrescentar** `units`, `currency`, `fx_rate`, `price_source` e
  `known_cost` (custo pela regra única; null com lotes parciais).
- **Política:** trocar a `ALL` por só `SELECT` do próprio; escreve só a
  `service_role` do cron (mesmo padrão de `dm_rate_limits` desde 30 nov).
- Nenhuma tabela nova. Como não há dados, a migração é só `ALTER TABLE`.

### Opção a decidir: recuperar o passado
Com lotes completos (datas e quantidades de compra) e os fechos históricos da
Yahoo, dá para reconstruir o valor diário antes do cron começar, e o gráfico não
esperaria 30 dias. Só funciona para posições com lotes completos. Decidir antes
de implementar.

### Resto
- `pg_cron` já está instalado no projeto (7 dez 2026). O cron chama uma Edge
  Function (`portfolio-snapshot`) que faz os pedidos à Yahoo.
- O gráfico volta a ler esta tabela e só aparece com ≥ 30 dias.
- Ficheiros: `app/(tabs)/investimentos.tsx`, `components/investments/AnaliseModal.tsx`.

## Critérios de pronto
- [ ] Migração da `dm_portfolio_snapshots` e cron, revistos antes de aplicar
- [ ] Testado com a `tester@` (nunca a conta do dono)
- [ ] Gráfico escondido abaixo de 30 dias

## Ligações
- [[investimentos-portefolio]]
