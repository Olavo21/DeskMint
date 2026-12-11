---
tipo: feature
estado: planeada
versao: 1.10.0
criado: 2026-12-07
---
# Composição automática dos ETF e lotes automáticos (investigação)

Investigação de 7 dez 2026, sem alterar código. Decide-se o que entra na 1.10.0
depois de ler isto.

## Resumo e recomendação

| Parte | Recomendação | Esforço |
|---|---|---|
| A1. Composição pela Yahoo (servidor, crumb) | Fazer na 1.10.0 | ~1 a 1,5 dias |
| A2. Ficheiros dos emissores | Adiar; só se a Yahoo falhar num ETF muito usado | ~0,5 a 1 dia por emissor, frágil |
| B1. Lotes na importação da XTB | Fazer na 1.10.0 (o maior ganho) | ~0,5 a 1 dia, com um ficheiro real |
| B2. Lotes pelo sync da Trading 212 | Depois da B1 | ~1 a 1,5 dias |

B1 é o que mais muda a app: com os lotes criados na importação, o resultado
deixa de mostrar "Faltam lotes" e a regra do IRS por lote passa a funcionar sem
trabalho manual.

---

## A) Composição automática dos ETF

### O que existe hoje
`dm_etf_composition` é **por utilizador e por ativo** (`user_id`, `etf_id` =
id do ativo, `company_ticker`, `company_name`, `weight_pct`), preenchida à mão no
modal "Composição". Usada pelo look-through (`useEtfComposition`,
`useLookThrough`).

### Fontes testadas (7 dez 2026)

**Yahoo `quoteSummary` (`topHoldings`, `fundProfile`), com crumb.** O crumb
obtém-se com um pedido a `fc.yahoo.com` (guarda o cookie) e outro a
`query2.finance.yahoo.com/v1/test/getcrumb`. Funcionou a partir desta máquina,
sem login. Resultado:

| ETF (Yahoo) | Emissor | Posições | Setores | Ações/obrig. |
|---|---|---|---|---|
| VWCE.DE | Vanguard | 10 (AAPL 4,80%, NVDA 4,60%, MSFT 3,74%…) | 11 | 99,95% / 0% |
| SXRV.DE | iShares | 10 (AAPL 8,18%, NVDA 8,02%, MSFT 6,30%…) | 10 | 99,95% / 0% |
| LSMC.DE | Amundi | **0** | 10, **suspeitos** (imobiliário, consumo, num ETF de semicondutores) | 0% / 0% |
| QUTM.DE | VanEck | 10 (IONQ 7,38%, QBTS 5,78%, SNPS 5,57%…) | 5 | 100% / 0% |

- Cobertura: boa para os grandes; falha (ou dá lixo) em ETF menores, como o LSMC.
- Detalhe: só as **10 maiores** posições, setores e divisão ações/obrigações.
  **Não dá países.**
- Estabilidade: API não oficial. O crumb já mudou uma vez (por isso o
  `quoteSummary` deixou de funcionar sem sessão, ver AGENTS.md). Pode partir sem
  aviso. Os termos da Yahoo não autorizam uso automatizado; para uma app pequena,
  com cache longa e um pedido por ETF por mês, o risco é baixo, mas existe.
- Do lado do servidor não há CORS.

**Ficheiros dos emissores.** Composição completa e oficial, com países.
- iShares (SXRV): a página do produto tem um link "latest-holdings.csv", mas o
  pedido direto devolve HTML ou "Unknown site: uk" (site refeito; o download
  passa por JavaScript). Precisa de engenharia inversa por emissor.
- Vanguard, Amundi e VanEck: não testados; cada um tem formato e caminho
  próprios (Excel, JSON interno, páginas com aviso legal).
- Conclusão: funciona, mas é trabalho e manutenção por emissor. Só vale a pena
  para os 10 a 15 ETF mais comuns, e só se a Yahoo não chegar.

**Finnhub.** O endpoint de composição de ETF (`/etf/holdings`) é premium; a
página da Finnhub diz que a cobertura global de ETF é para clientes avançados e
empresas, com preço sob contacto. Não serve no plano grátis.

**Outras.** EODHD: a API de composição de ETF é **só para ETF dos EUA**
(devolve 422 para bolsas europeias; para UCITS remete para a API de
fundamentais, a partir de 19,99 $/mês, cobertura por confirmar). FMP: planos a
partir de 29 $/mês, cobertura UCITS por confirmar. Nenhuma grátis cobre UCITS.

### Proposta
1. **Tabela partilhada nova**, por exemplo `dm_etf_holdings_cache` (`symbol`
   Yahoo, `holdings` jsonb com as 10 maiores, `sectors` jsonb, `stock_pct`,
   `bond_pct`, `source`, `fetched_at`). Igual para todos; RLS com leitura para
   autenticados e escrita só pela `service_role`. O nome `dm_etf_composition`
   já está ocupado pela tabela manual por utilizador, que continua a existir.
2. **Edge Function `etf-composition`**: recebe um símbolo, devolve a cache se
   tiver menos de 30 dias, senão vai à Yahoo (crumb do lado do servidor, com
   repetição se o crumb expirar) e grava. Usa `_shared/cors.ts` e conta no
   limite por utilizador, como a `market-data`.
3. **Ordem de preferência no look-through:** composição manual do utilizador
   (se existir) → cache da Yahoo → nada. O manual fica como último recurso e
   para corrigir casos como o LSMC.
4. **Respostas vazias ou suspeitas** (0 posições, setores a somar muito longe
   de 100%): não guardar como dados; o ecrã mostra o caminho manual.
5. **Países:** a Yahoo não dá. Para o look-through por região, continuar com
   `lib/assetRegions.ts` sobre as posições conhecidas.

As 10 maiores posições cobrem cerca de 25% do VWCE e cerca de 50% do SXRV. O
look-through tem de dizer que o resto não está visível.

---

## B) Lotes automáticos

### Os lotes vêm da corretora, não do ETF
Cada lote é uma compra tua (data, quantidade, preço). Só a corretora os tem.

### XTB: o ficheiro já traz as compras, a app é que as deita fora
O relatório da XTB, na folha de posições abertas, tem **duas espécies de
linha** por ativo:
- uma linha de **resumo** por ticker (coluna 4 vazia): unidades totais, valor,
  preço médio;
- uma linha **por compra ainda aberta** (coluna 4 = "BUY"), com o ID da posição.

O `lib/xtbParser.ts` lê **só o resumo** e salta as linhas "BUY", de propósito
desde agosto (commit `b940357`: "summary rows por ticker, não ordens individuais
com IDs numéricos"). Essa decisão corrigiu um erro de então (a importação lia
ordens como se fossem ativos), mas deitou fora exatamente os lotes.

- **Por confirmar com um ficheiro real:** as colunas de data e preço de abertura
  das linhas "BUY". O código só documenta as colunas do resumo (unidades 5,
  valor 6, preço médio 8, resultado 12 e 13). Não há nenhum ficheiro de exemplo
  no repositório.
- As posições abertas da XTB já estão "líquidas": uma compra vendida em parte
  aparece com a quantidade que resta. Não é preciso FIFO do lado da app.

**Proposta B1:**
1. O parser passa a ler também as linhas "BUY": `{ positionId, ticker,
   quantidade, data de abertura, preço de abertura }`, agrupadas por ticker.
2. `dm_portfolio_lots` ganha `source` (`manual`/`xtb`/`t212`), `external_id`
   (ID da posição na XTB), `closed_at` e `opened_quantity`, com uma restrição
   única `(user_id, source, external_id)`. A reimportação faz upsert por ela:
   **não duplica**.
3. **Lotes importados nunca são apagados** (decidido a 7 dez 2026). O relatório
   de posições abertas só mostra o que ainda se tem: se a próxima importação
   apagasse o lote de uma compra vendida, perdia-se a data e o preço de compra,
   que é o que o IRS precisa. A compra que desaparece do export fica com
   `closed_at`; se voltar, reabre. Venda parcial: `quantity` passa à quantidade
   aberta e `opened_quantity` guarda a maior quantidade vista. Lotes fechados
   não contam para as unidades atuais nem para "Faltam lotes". Os lotes manuais
   nunca são tocados. Na base de dados: um trigger recusa o DELETE de lotes
   importados aos papéis da API, e apagar um ativo fecha os importados (o FK
   passou a `SET NULL`) e apaga só os manuais.
4. Pré-visualização: "VWCE.DE: 7 compras" antes de gravar.
5. Verificação: a soma das quantidades dos lotes tem de bater com as unidades do
   resumo. Se não bater, a posição fica "Faltam lotes" (regra atual), e não um
   custo inventado.

**B1 implementada a 11 dez 2026 (feat-1.10.0), por validar no telemóvel.**
- Parser (`lib/xtbParser.ts`): `account` (célula B1 da folha) e `buys` (linhas
  com col4 = "BUY"). `external_id = "<conta>:<Position ID>"`; só se fecham lotes
  com o mesmo prefixo de conta.
- **Custo em EUR = o que a XTB debitou** (decidido a 11 dez 2026: a conversão
  cambial de ~0,5% nas ações em USD conta para o valor de aquisição no IRS). A
  folha Open Positions não tem valor de compra em EUR; a Cash Operations tem uma
  linha "Stock purchase" por compra (ou várias, se a ordem foi executada em
  partes) com o montante debitado e o `Position ID`. Custo unitário = debitado ÷
  volume comprado (número antes do "@" no comentário), certo também depois de uma
  venda parcial. Sem essa linha: `(Value − Gross Profit) / Volume` (câmbio de cada
  compra); em último caso o Open price (USD nas `.US`). No ficheiro real, as 100
  compras usam o debitado, e o debitado é igual a `(Value − Gross Profit)` nas
  100: o lucro bruto da XTB já parte do montante debitado. A soma dos lotes por
  ativo é igual ao capital investido (`Value − Net Profit`) a 0,0000% nos 6
  ativos. (Correção: a 11 dez escrevi que havia uma diferença de <0,5% vinda das
  comissões; o 0,5% era só a tolerância do teste, e as comissões são 0.)
- Lógica pura em `lib/xtbLots.ts` (`planLotSync`), testes em
  `lib/xtbLots.test.ts` com o fixture anónimo `tests/fixtures/xtb-anonimo.xlsx`
  (gerado por `make-xtb-fixture.mjs`; valores inventados).
- Ficheiro real (11 dez): 100 compras em 6 ativos, todas as somas batem com as
  unidades. Lote manual + importados no mesmo ativo passam as unidades → "Faltam
  lotes"; a pré-visualização avisa.

### Por testar: apagar a conta pelo serviço de Auth
O teste de 8 dez 2026 (transação revertida) apagou a conta como `postgres`, não
com o papel do serviço de Auth. Teste real: criar uma conta descartável na app,
importar um ativo com lote, apagá-la no painel do Supabase (Authentication →
Users) e confirmar 0 lotes dela (`select count(*) ... where user_id = <id>`).
É o caminho que passa pelo trigger `dm_portfolio_assets_close_lots` (security
definer) com o papel `supabase_auth_admin`.

### Backlog: comissão de cada compra (`fee_eur`)
Pedido a 11 dez 2026: guardar a comissão de cada compra numa coluna `fee_eur` do
lote, separada do `unit_price`, para o resumo do IRS (despesas de aquisição,
art. 51.º do CIRS, **a confirmar com o contabilista**).

O que o export real mostra (11 dez 2026), para não desenhar às cegas:
- A Cash Operations **não tem linhas de comissão** (tipos: Stock purchase, Stock
  sell, Deposit, Dividend, Withholding tax, Subaccount transfer, Transfer, juros e
  imposto dos juros). A comissão está na coluna **Open Commission** (16) de cada
  linha BUY das Open Positions, e em **Commission** nas Closed Positions.
- Nesta conta é **0 nas 100 compras abertas e nas 43 fechadas**; Net Profit =
  Gross Profit em todas.
- A conversão cambial das `.US` já está dentro do montante debitado (o EUR que a
  XTB cobrou), por isso já está no `unit_price`. Não dá para a separar: o export
  não traz a taxa de conversão das compras abertas (as Closed Positions trazem
  "Open Conversion Rate"). Se o contabilista quiser a conversão como despesa à
  parte, é preciso decidir de onde vem.

Implementação: coluna `fee_eur numeric not null default 0` em `dm_portfolio_lots`
(e `types/database.ts`), o parser lê a col 16 (`Math.abs`), `planLotSync` passa-a
no upsert, o fixture ganha uma compra com comissão. Nos lotes manuais, campo
opcional no `LotsModal`. O custo para "Faltam lotes"/resultado continua a ser
`quantity × unit_price`; a comissão entra só no resumo do IRS (e em
`opened_quantity` numa venda parcial: a comissão é da compra inteira).

### Backlog: posições fechadas da XTB (mais-valias realizadas)
O export da XTB tem também uma folha de **posições fechadas**, com compra e
venda (datas, quantidades, preços). Lida na importação, dá as mais-valias
realizadas por lote, que são a base do "resumo para o IRS". Fecha também o
buraco da venda parcial (a parte vendida de um lote). Depois da B1.

### Trading 212
O sync (`supabase/functions/sync-trading212`) usa só
`/api/v0/equity/portfolio`: uma linha por posição com `averagePrice` e
`initialFillDate` (a primeira compra), sem cada compra.

A API tem `GET /api/v0/equity/history/orders` (paginada por cursor, 6 pedidos
por minuto). Problemas relatados na comunidade da Trading 212 (não
verificados, de data incerta): `filledQuantity` vem nulo em ordens por valor,
que são a maioria; o histórico pela API pode ter falhas face ao CSV. A API está
em beta.

**Proposta B2 (depois da B1):** reconstruir os lotes a partir das ordens
executadas (compras menos vendas, FIFO, que é a regra fiscal portuguesa),
quantidade = valor ÷ preço quando `filledQuantity` vier nulo, `external_id` =
id da ordem. Verificar contra as unidades atuais, como na XTB. Testar primeiro
com uma conta real, porque os relatos de dados em falta mudam a decisão.

---

## Ligações
- [[investimentos-portefolio]]
- [[look-through-etf]]
- [[lotes-irs]]
- [[importacao-xtb]]
- [[trading212-sync]]
- [[evolucao-carteira]]

Fontes externas consultadas a 7 dez 2026: Finnhub, ETF e índices
(https://www.finnhub.io/pricing-etf-indices); documentação da Trading 212
(https://docs.trading212.com/api/historical-items/orders_1.md); fórum da
Trading 212 sobre `filledQuantity`
(https://community.trading212.com/t/new-equity-trading-api-in-beta-try-it-out-in-practice-mode/61788?page=10);
EODHD, API de composição de ETF (https://eodhd.com/financial-apis/etf-holdings-api);
FMP, preços (https://site.financialmodelingprep.com/api/pricing-md).
