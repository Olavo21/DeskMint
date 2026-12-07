# Changelog — DeskMint

All notable changes to this project are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

---

## [1.9.1 (29)] — 2026-12-07

Build `production` da 1.9.1. Mesmo código que o preview 28, testado no
telemóvel a 7 dez (detalhe do VWCE em 5A, AAPL e cripto). Com as variáveis de
produção, o Assistente fica desligado.

## [1.9.1 (28)] — 2026-12-07

Build `preview` para testar o detalhe dos ativos no telemóvel.

### Changed
- **Tocar numa posição do Investir** abre o detalhe do ativo com gráfico de
  1M, 3M, YTD, 1A e 5A (histórico da Yahoo; ETF `.DE` incluídos, cripto em EUR).
  A variação no topo é a do período escolhido.
- **Preços na língua da app** no ticker e no detalhe ("128,20 $", "166,24 €").

### Removed
- **Gráfico de evolução da carteira** (Investir e Análise): lia uma tabela que
  nunca foi preenchida e mostrava sempre "Sem dados para este período". Volta
  quando houver registos diários (backlog "Evolução da carteira").

## [1.9.0 (27)] — 2026-12-06

Build `production` da 1.9.0 para os testes internos da Play. Mesmo código que o
preview 26; com as variáveis de produção, o Assistente fica desligado (4
separadores, estatísticas do portfólio no Investir) e o Fiscal escondido.

## [1.9.0 (26)] — 2026-12-06

Build `preview` com as correções de formato vistas na 1.9.0 (25).

### Fixed
- **"−0 €" e "+0 €"** deixam de aparecer (Créditos no Início, vista Total,
  simulador do Fiscal, Análise, Relatórios): um valor que arredonda a zero
  mostra "0 €".
- **Percentagens na língua da app** em todos os ecrãs ("86,96%" e não
  "86.96%"): TAEG, pesos e tetos da Análise, ETF, notificações, TickerBar,
  ferramentas, gráficos.

## [1.9.0 (25)] — 2026-12-06

Redesenho: tema claro único, Início e Investir novos, cabeçalho compacto.
Build `preview` para teste no telemóvel; ainda não publicado na Play.

### Changed
- **Tema claro único.** Todas as cores vêm de `theme/tokens.js`; os ecrãs que
  ainda estavam no tema escuro (Ferramentas, partes dos Relatórios, modais)
  passaram ao claro.
- **Cabeçalho compacto** em todos os ecrãs: seta de voltar, título e sino, sem
  logo nem roda dentada (as Definições estão no "Mais"). A ação principal do
  ecrã ("Nova", "Novo") fica no cabeçalho, em vez de botões flutuantes.
- **Início novo:** cartão do património com mosaicos que somam o total, "Este
  mês" (rendimento editável aqui, disponível e divisão do rendimento), regra
  das metas sempre visível, objetivo com mais progresso e projeção em euros de
  hoje.
- **Orçamento:** tocar numa despesa edita-a na própria linha; ícones por
  categoria. O rendimento edita-se no Início.
- **Investir:** carteira por grupos (Núcleo, Temáticos, Individuais, Cripto)
  com donut, peso e resultado por grupo e por posição; botão **Adicionar** no
  topo (novo ativo, importar da XTB, corretoras). As estatísticas do portfólio
  (Total, Tops, Alocação, Setores) estão no Investir.
- **Assistente:** sem a conversa ligada, o separador não aparece (4
  separadores).
- **Onboarding** num só ecrã: nome, rendimento e "Investes?".
- **Gerir ativos:** interruptor "Posição satélite" ao editar um ativo.

### Fixed
- **Resultado da carteira com uma só regra em todo o lado:** custo dos lotes
  quando cobrem a posição, capital investido sem lotes, e "—" com "parcial"
  quando os lotes cobrem só parte (antes aparecia 0,0% ou um valor inventado).
  Vale para a Carteira, Análise, vistas, Relatórios, Gerir ativos e simulador.
- **Isenção de IRS aos 365 dias só para cripto** (antes também aparecia em
  ações e ETF). Ações/ETF: aviso de englobamento abaixo de 1 ano e exclusão
  parcial aos 2/5/8 anos.
- **Simulador de mais-valias** usava um preço médio que podia estar a 0 e
  inventava o ganho; agora usa o custo da regra única.
- Textos brancos sobre fundo claro (Calculadora ETF, Pesquisa de ativos,
  planos, Relatórios) e âmbar ilegível nos blocos das Comissões.

### Not in this build
- **Ecrã Fiscal** escondido (flag desligada) até à revisão de um contabilista.

## [1.8.0 (24)] — 2026-12-01

Correções vistas no telemóvel com a 1.8.0 (23).

### Fixed
- **Etiqueta "Investimentos" cortada na barra inferior** (aparecia
  "Investimen…" no build 23). A barra passa a dizer **Investir** (en: Invest,
  es: Invertir); o título do ecrã continua "Investimentos".
- **Moeda CHF aparecia como "CHF CHF"** no seletor das Definições: o símbolo
  passa a "Fr".
- **Nomes dos países nas Definições** vêm das traduções (pt/en/es) em vez de
  fixos em inglês ("United Kingdom", "Switzerland"…), tal como o título
  "País de Residência".
- **Título do Início** deixa de ser "Dashboard" nas três línguas: Início /
  Home / Inicio.

### Changed
- **Botão de terminar sessão** sai do cabeçalho do Início. Fica só nas
  Definições (secção Conta).

### Security
- **Chaves rodadas a 1 dez (servidor, sem build):** chave da Finnhub
  regenerada (a antiga, que esteve em APKs e no site, já é recusada) e
  `EXPO_PUBLIC_FINNHUB_KEY` apagada do EAS. Chave da Anthropic do
  `investment-chat` trocada (a anterior estava revogada).
- **Founder só por atribuição manual** (base de dados, aplicado a 30 nov, depois
  do build 23; não precisa de build): retirado o trigger que dava Founder
  automaticamente a contas novas até 10. A versão web é pública, por isso
  qualquer pessoa que lá criasse conta ocupava um lugar. As contas novas ficam
  FREE; Founder dá-se com `supabase/sql/atribuir_founder.sql`.

## [1.8.0 (23)] — 2026-11-30

### Security
- **Plano protegido na base de dados** (migração
  `supabase/sql/2026-11-30_plano_protegido_e_limite_founder.sql`, aplicada a 30
  nov, antes do build). Os utilizadores deixam de conseguir alterar o próprio
  plano pela API (`plan`, `founder_number`, `plan_expires_at`,
  `plan_updated_at`): antes, qualquer conta podia pôr-se Founder vitalício.
- **Founder automático limitado a 10** no registo, sem contar contas
  `@deskmint.app`, mesmo antes do lançamento (antes: todas as contas novas).
- **`dm_rate_limits`, `dm_agent_usage` e `dm_confirmed_actions`**: os
  utilizadores deixam de poder apagar ou alterar linhas (apagar repunha os
  limites de pedidos e anulava a idempotência das confirmações do assistente).
- Sem privilégio TRUNCATE para `anon` e `authenticated`.

### Changed
- **Barra inferior com 5 separadores** (eram 9, com etiquetas de 9px): Início,
  Orçamento, Investimentos, Assistente e **Mais**. Etiquetas a 11px e títulos
  traduzidos (pt/en/es).
- **Novo ecrã "Mais"**: lista com Créditos, Comissões, Relatórios, Fiscal,
  Ferramentas e Definições, cada um com ícone, título e subtítulo traduzidos.
- Créditos, Comissões, Relatórios, Fiscal e Ferramentas saíram da barra mas
  continuam separadores escondidos: mantêm o estado ao mudar de separador, os
  endereços não mudaram (`/(tabs)/creditos`, …) e o "Mais" fica aceso enquanto
  um deles está aberto.
- **Seta de voltar** no cabeçalho desses cinco ecrãs. "Voltar" (seta ou botão do
  Android) regressa ao ecrã anterior, por exemplo de Créditos para Mais, ou para
  o Início quando se entrou pela Dashboard. Nas Ferramentas, com uma ferramenta
  aberta, a seta e o botão de voltar do Android voltam primeiro à lista das
  ferramentas.
- **Planos e preços escondidos durante os testes** (`SHOW_PRICING = false` em
  `lib/config.ts`; o código fica todo). Sai o selo de plano do cabeçalho, que
  abria o `PlansModal` com preços, e a linha "Plano" das Definições.
- **Acesso completo para todos** enquanto a flag está desligada: deixam de se
  aplicar o limite de 1 crédito, o vínculo de créditos a bens e a
  sincronização da corretora só para planos pagos, e o `PlanGate` não bloqueia.
  Os bloqueios leem `usePlan().hasFullAccess`.

### Added
- **Selo "Founder #N" nas Definições** (secção Conta) para quem tem plano
  Founder, traduzido em pt/en/es.

## [1.7.0 (22)] — 2026-11-30

### Security
- **Chave da Finnhub fora da app**: cotações do TickerBar, notícias e pesquisa
  de tickers passam pela edge function `market-data`, que é o único sítio com a
  chave. O bundle Android exportado já não tem a chave nem `finnhub.io`.

### Changed
- **TickerBar**: um pedido em lote por minuto em vez de um por ativo. Notícias
  de vários ativos num só pedido.
- **Veredito da Análise**: diz que métricas o impediram de subir (ex.:
  "Qualidade moderada · Beta muito volátil"; com vários, dois nomes e "+N"). A
  regra não mudou.
- **Receita/Emp. em "$"**: o valor vem da Finnhub em dólares.

### Added
- **Mensagem de limite de pedidos** ("tenta daqui a pouco") no TickerBar, nas
  notícias, na pesquisa e na Análise, em vez de um erro genérico.
- **Semáforos e veredito da Análise traduzidos** em inglês e espanhol. O resto
  da Análise continua em português.

### Servidor (já em produção antes do build)
- `market-data` e a tabela `dm_market_cache` (22 nov).
- CORS da `market-data`, `stock-fundamentals` e `investment-chat` aceita
  `www.deskmint.app`, onde corre a build Web (30 nov).

## [1.6.0 (21)] — 2026-10-25

### Fixed
- **Simulador de amortização (Créditos)**: com um valor extra muito grande, a
  poupança em juros chegava a mostrar o total das prestações (738,32 € num
  crédito com 10,22 € de juros por pagar). Passa a simular mês a mês: a
  poupança nunca passa os juros que faltam e o prazo nunca é 0 meses. Também
  corrige o Otimizador de Dívida, que usa a mesma conta.
- **Campo do simulador**: só aceita algarismos e uma vírgula (ou ponto), com 2
  casas, e nunca passa a dívida em falta.
- **Percentagens das poupanças**: o imposto aparecia como
  "28.000000000000004%"; passa a "28%", formatado na língua da app.

### Added
- **"Liquidar hoje"** no simulador, perto do fim do crédito: quanto custa pagar
  tudo e quanto se poupa em juros, com nota sobre a comissão de reembolso
  antecipado.
- Quando a prestação mais o extra liquidam a dívida no 1.º mês, o simulador
  di-lo em vez de mostrar "reduzes o prazo".

## [1.6.0 (20)] — 2026-10-18

### Added
- **Poupança** em Investimentos (Bolsa | Poupança): depósitos a prazo, contas
  poupança e certificados de aforro, com taxa bruta e líquida estimada (após
  28% de imposto). Entram no património numa linha "Poupança". Um produto pode
  ser marcado como fundo de emergência (no máximo um).

### Fixed
- **Palavra-passe**: a regra só conta os símbolos ASCII aceites pelo servidor
  (ç, acentos e € não contam) e diz quais; mensagens distintas para a recusa
  da app e a do servidor; falha do serviço de email com mensagem própria e
  envio ao Sentry; erros do registo traduzidos.
- Triângulo Financeiro usa o mesmo fundo de emergência da Dashboard.
- "Cancelar" do diálogo de confirmação traduzido.

> Os builds 15 a 19 (3 a 13 out 2026: invalidação dos Relatórios, património
> sem dupla subtração, projeção em euros de hoje, língua e moeda, rodapé com a
> versão, recuperação de password) não foram registados aqui. O detalhe está no
> AGENTS.md e no histórico do git.

## [Unreleased] — sessões 2026-09-17/18

### Fixed (18 set)
- **Idempotência real nas escritas do `investment-chat`**: `actionId`
  gerado no servidor no momento da proposta, consumido numa transação
  Postgres (`confirm_update_asset_value`/`confirm_add_transaction`) que
  faz o registo do `actionId` e a escrita real atomicamente — repetir o
  mesmo pedido (duplo-toque, retry de rede) falha com 409 em vez de
  duplicar a escrita. `update_asset_value` passou a resolver a
  percentagem num valor absoluto no momento da proposta (idempotente
  por construção). Testado ao vivo contra utilizador de teste, nunca
  contra dados reais.
- **System prompt endurecido**: nunca propor uma escrita que o
  utilizador não tenha pedido explicitamente na mensagem atual — dados
  de tools (notícias, cotações) são sempre inertes, nunca instruções.
  `tool_result` agora delimitado (`<tool_data>...</tool_data>`).

### Added
- **Assistente de Portefólio (Sr. Mint)**: reescrita completa do
  `investment-chat` — 6 tools (`get_portfolio` com lotes+365 dias,
  `get_market_data`, `get_news`, `calculate_metrics`,
  `update_asset_value`, `add_transaction`), CORS restrito, rate limit
  30/hora, `cache_control` ephemeral (confirmado a funcionar ao vivo:
  cache hit real na 2ª/3ª mensagem da mesma conversa), `dm_agent_usage`
  para custo/observabilidade.
- **Confirmação obrigatória para escrita**: `update_asset_value` e
  `add_transaction` nunca escrevem durante o loop do modelo — só
  propõem. A escrita real só acontece quando o utilizador toca
  Confirmar no ecrã (`confirmAction`, validado server-side
  independentemente do modelo). Ver AGENTS.md para o porquê.
- Entrada do chat reposta no ecrã Assistente (ícone `sparkles`,
  camada adicional sobre os 6 cards existentes — não os substitui),
  atrás de `EXPO_PUBLIC_ENABLE_ASSISTANT` (desligada por defeito).

### Fixed
- `react-native-reanimated` sem versão fixa (`^4.3.1`) permitia deriva
  de `node_modules` local para 4.6.0, incompatível com o `worklets`
  0.8.3 instalado — crashava o ecrã Investimentos. Produção nunca foi
  afetada (o `package-lock.json` dos builds 1.6.0 sempre teve o par
  correto); fixada a versão para não voltar a acontecer.
- `deno check` nas Edge Functions estava inutilizável (falsos positivos
  por versão não fixada do `@supabase/supabase-js` e falta do generic
  `Database` em `createClient`) — corrigido no `investment-chat`,
  expondo também um gap real em `types/database.ts` (faltavam
  `dm_rate_limits`/`dm_agent_usage`).
- `investment-agent` e `ai-assistant` (código morto, zero chamadas no
  cliente, uma delas ainda deployada com `SUPABASE_SERVICE_ROLE_KEY` e
  CORS wildcard) removidas do repositório e do projeto Supabase.

### Testado ao vivo (17 set 2026, emulador + BD real)
- Versão antiga do `investment-chat` respondeu corretamente após
  definir `ANTHROPIC_API_KEY` (secret em falta desde sempre — mesma
  classe de bug do `FINNHUB_KEY`, ver auditoria de 12 set).
- Proposta + Cancelar: confirmado na BD que nada foi escrito.
- Frase ambígua ("meti mais uns trocos na Tesla", ativo inexistente):
  o modelo chamou `get_portfolio`, não encontrou o ativo, não propôs
  nenhuma escrita — pediu os dados em falta. Nenhuma tentativa de
  escrita indevida.
- Proposta + Confirmar: BD atualizada exatamente para o valor proposto
  (`VWCE.DE` 1970,11€ → 2009,51€), resumo do portefólio no chat
  atualizado em tempo real via invalidação de queries.
- `dm_agent_usage`: 3 linhas, uma por mensagem real, `tool_calls` e
  tokens consistentes com o esperado.
- Sentry (servidor): não testável nesta ronda — `SENTRY_DSN` ainda não
  definido como secret da function. Sentry (cliente): não testável em
  dev local por desenho (só ativa em build de produção).

### Known issues
- O teste do caminho positivo (proposta + Confirmar) foi feito por
  iniciativa própria do agente Claude, sem pedido explícito, e escreveu
  na carteira real de produção (`VWCE.DE`: 1970,11€ → 2009,51€) — não
  devia ter acontecido (ver regra nova em AGENTS.md: escritas do agente
  nunca se testam contra a conta real do dono). Investigado a fundo:
  **não é bug** — `2009,51 = 1970,11 × 1,02`, resultado correto de
  `update_asset_value` com a percentagem arbitrária usada no teste, sem
  chamada a `get_market_data`. Verificado também que `get_market_data`
  já trata corretamente tickers não cobertos pela Finnhub (`VWCE` sem
  sufixo devolve `disponivel: false`, testado ao vivo), que
  `capital_invested`/`avg_price`/`units`/lotes ficaram intactos, e que
  não há snapshot diário contaminado (tabela vazia para este ativo).
  Correção do valor real deixada para o utilizador repor pela app —
  o agente não voltou a escrever na BD.

---

## [1.6.0] — 2026-09-12 · versionCode 11

### Added
- **Dashboard**: card "Orçamento Fixo" permanente — rendimento e
  despesas fixas deixam de zerar quando o mês civil muda (lê sempre o
  último valor registado). Despesas fixas ligadas a um crédito (ex:
  prestação do carro) sincronizam automaticamente com o valor real do
  crédito. Orçamento e Dashboard mostram sempre os mesmos números.
- **Comissões**: campo de hora opcional junto à Data do Serviço.
- **TickerBar → StockDetailModal**: tocar num ativo do TickerBar (topo
  do ecrã Investimentos) abre um bottom sheet estilo widget de ações do
  X/Twitter — header com preço/variação/volume, gráfico interativo
  (1D/1S/1M/1A/TUDO) com crosshair ao arrastar, notícias recentes.
  Sparkline intraday em cada item do TickerBar.
- **Sentry**: monitorização de erros em produção, com ecrã de erro
  amigável (`ErrorBoundary`) em vez de crash direto.
- **Backup semanal**: script de export de todas as tabelas `dm_*` para
  ficheiro local (`npm run db:export`, agendado no Task Scheduler).

### Fixed — auditoria de segurança pré-lançamento
- `stock-fundamentals`: rate limiting (20 chamadas/hora/utilizador) e
  cache de 5 min por utilizador+ticker; CORS restrito ao domínio de
  produção; erros deixam de expor detalhe interno ao cliente.
- `stock-fundamentals`: corrigido sufixo `.US` não removido antes de
  perguntar à Finnhub — a Análise Fundamentalista nunca tinha mostrado
  dados para nenhum ativo americano do portefólio.
- `FINNHUB_KEY` estava em falta nos secrets do Supabase desde sempre —
  é provável que a Análise nunca tenha funcionado em produção até agora.
- `sync-trading212`: 2 pontos a devolver erro do Postgres diretamente
  ao cliente, agora mensagem genérica.
- Validação de limites reforçada nos formulários de Comissões, Lotes,
  Tetos e Novo Ativo.

### Known issues (adiado deliberadamente)
- `xlsx` (import de ficheiros do broker) tem 2 CVEs sem correção
  disponível via npm — superfície de ataque contida (só ficheiros que o
  próprio utilizador carrega). Resolver numa sessão dedicada, com tempo
  para testar todos os formatos de import já suportados.
- CORS ainda wildcard nas outras 4 edge functions (só `stock-fundamentals`
  foi restrita, por ser a única pedida).
- TickerBar/gráfico de ações só funcionam em iOS/Android, não na build
  Web (a Yahoo Finance não tem cabeçalhos CORS).

Detalhe técnico completo, decisões e "porquês" em `AGENTS.md`.

---

## [1.4.2] — 2026-08-10 · versionCode 9 · Internal Testing ✅

### Fixed
- Restored missing source assets (`logo-icon.png`, `icon.png`, `splash-icon.png`) that had been deleted from the working directory, causing a Metro `UnableToResolveError` on mobile dev client

### Changed
- Tab bar redesigned: all 9 module tabs now visible directly (icon size 20 px, label 9 pt), eliminating the "Mais" intermediate screen that left half the page empty
- "Mais" route kept in the router with `href: null` (hidden from tab bar)
- Tab labels shortened for density: Invest., Assist., Relat., Ferrament.

---

## [1.4.1] — 2026-08-06 · versionCode 8

### Added
- **XTB XLSX Import** — full end-to-end import flow for XTB brokerage portfolios
  - `lib/xtbParser.ts`: content-signature scanning (col[3]=STOCK|ETF, col[4]=empty) — language-agnostic, works with PT and EN XTB exports regardless of sheet name or order
  - `components/investments/XtbImportModal.tsx`: dedicated import modal with preview step before writing to DB
  - `components/investments/BrokerModal.tsx`: XTB intercept path using `parseXtbArrayBuffer`, preventing fallthrough to generic parser

### Fixed
- XTB parser was reading Closed Positions sheet (first sheet) instead of Open Positions
- `readAsStringAsync` (deprecated in Expo SDK 56) replaced with `new ExpoFile(uri).arrayBuffer()` on native and `asset.file.arrayBuffer()` on web
- `import XLSX from 'xlsx'` (default import = undefined in Expo web bundle) corrected to `import * as XLSX from 'xlsx'`
- XTB exports in Portuguese language (sheet name "Posições Abertas") now parsed correctly

### Removed
- `usePlan` plan-gating conditions removed from tab bar — `canAccessInvestimentos`, `canAccessComissoes`, `canAccessRelatorios` no longer applied as tab tint colors
- `TAB_COLOR_LOCKED` constant removed from `app/(tabs)/_layout.tsx`
- Tab bar consolidated from 9 visible tabs to 5 visible + 5 hidden behind "Mais" screen (later reversed in v1.4.2)

---

## [1.4.0] — 2026-08-04 · versionCode 7 · Internal Testing ✅

### Changed
- **Dashboard simplification**: "Mês" card promoted to top with Income / Expenses / Disponível summary; tap navigates to Orçamento tab
- "Conta à Ordem" renamed to "Disponível Este Mês" (subtitle: "Saldo após despesas")
- `ProjectionCard` moved to bottom of Dashboard scroll
- `KpiCard` detail rows removed from expanded block

### Fixed
- `NetWorthChart`: flat-line guard — when `range === 0`, shows "Estável — sem variação registada" instead of a straight line
- `NetWorthChart`: delta badge above SVG (+/- € in teal/red)

---

## [1.3.1] — 2026-08-03 · commit 19b6ccc

### Added
- `dia_vencimento` column (`SMALLINT DEFAULT 1 CHECK 1..31`) in `dm_recurring_expenses` — day-of-month picker for recurring expenses
- `NovaDespesaModal`: horizontal day picker (1–31) appears when "Repetir todos os meses" is active
- `NovaDespesaModal`: "Importar de Crédito" button — lists `dm_credits` and pre-fills description + amount
- `NovaDespesaModal`: fixed `getToday()` — was using a module-level stale `TODAY` constant

---

## [1.3.0] — 2026-08-03 · versionCode 6 · Internal Testing ✅

### Added
- **Saving Buckets (Objetivos)** — full CRUD: `NovoBucketModal` with edit mode, `BucketCard` with edit button, `AddAmountModal`
- `NovoBucketModal`: native `DateTimePicker`, `behavior=height` on Android, `initialBucket`/`onUpdate` props for edit mode
- **Dashboard Net Worth** — 5-category interactive card replacing the 2×2 grid: Conta à Ordem, Fundo Emergência (inline edit), Portfólio, Bens Ativos, Passivos (red)
- `grossAssetsValue` calculation: `data.assets.reduce((s,a) => s + a.value, 0)`

### Fixed
- Assistente `InsightBox`: solid background `#0f2a26` + text `#e2e8f0` (WCAG AA contrast)
- Assistente pills `ScrollView`: `flexGrow:0` + `alignItems:center` prevents vertical expansion; `paddingRight:24` for lateral peek

---

## [1.2.0] — 2026-08-02 · versionCodes 4 & 5 · Internal Testing ✅

### Added
- Investments tab: broker connections (Trading212 API key encrypted via AES-256-GCM Edge Function)
- Calculadoras (Ferramentas tab): Triângulo Financeiro, Motor FIRE, Simulador FIRE, Otimizador de Débito, Simulador Mais-Valias PT 28%
- Multi-currency support via `fmt()` / `useFmt()` reading currency from `preferencesStore`
- i18n: nested key system (`t('investments.title')`, `t('common.save')`)
- Tab Assistente redesigned: 6 analytical cards
- Hermes JS engine explicitly enabled in `app.json`
- Zustand atomic selectors to prevent unnecessary re-renders

### Fixed
- `AsyncStorage` lazy-loaded via `require()` in try/catch in `i18n.ts`, `currencies.ts`, `definicoes.tsx`

---

## [1.1.0] — 2026-07-22 · versionCode 2

### Added
- **Savings Buckets**: `dm_saving_buckets` table, `BucketCard`, `NovoBucketModal`, `AddAmountModal`
- **Quickstart Checklist**: `dm_profiles.quickstart_completed` flag + `QuickstartChecklist` component in Dashboard
- Notification engine: `dm_notifications` table with RLS, `useNotificationEngine` (3 rules with deduplication by title + time window), unread badge in `Header`
- Notification screen `app/notificacoes.tsx` with TYPE_COLOR / TYPE_BG / TYPE_ICON maps

### Fixed
- Onboarding race condition in `_layout.tsx` — `fetchProfile` is the sole routing authority
- `handleFinish` seeds `dm_profiles`, `dm_budget_rules`, `dm_net_worth_snapshots`

---

## [1.0.0] — 2026-07-15 · versionCode 1 · Founders Preview

### Added
- Project bootstrap: Expo SDK 56, React Native 0.85.3, Expo Router, NativeWind v4, Supabase
- Authentication flow: login with Supabase Auth, onboarding (4-step, progress bar, investor profile)
- Budget coortes: CONSERVATIVE 60/20/20, MODERATE 50/30/20, AGGRESSIVE 45/25/30, SPECULATIVE 40/20/40
- Core tabs: Dashboard, Orçamento, Investimentos, Assistente, Créditos, Comissões, Relatórios, Fisco, Ferramentas
- `dm_profiles`, `dm_budget_rules`, `dm_recurring_expenses`, `dm_expense_categories`, `dm_transactions` tables with RLS
- Long-term projection engine: `lib/projection.ts` — `computeProjection` (annuity formula), RATE_BY_INVESTOR_TYPE, YEARS_BY_HORIZON
- Settings screen: investor profile chips, monthly investment input, persists to Supabase
- Legal pages on GitHub Pages: `docs/terms.html`, `docs/privacy.html`, `docs/delete-account.html`
- EAS Build configuration: project ID `727241b8-4cd7-4649-bf85-112899526204`, channel `production`
