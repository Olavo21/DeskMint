---
tipo: revisao
criado: 2026-12-05
ramo: redesign-1.9
---
# Revisão geral da DeskMint (5 dez 2026)

Revisão de código e ecrãs do ramo `redesign-1.9` (web local, conta `tester@deskmint.app`,
Playwright, só leitura) e pesquisa de concorrentes. O objetivo é decidir o roadmap.

**Limites do que foi visto:** os ecrãs foram lidos pelo texto renderizado de cada rota. Ao
abrir uma rota diretamente, as capturas mostravam sempre o Início, por isso não servem como
prova visual dos outros ecrãs. Definições e Notificações aparecem em branco quando se abre o
URL diretamente na web; é provável que seja só da web, porque na app chega-se lá por
navegação. O onboarding foi lido no código, não no ecrã. As notícias e as cotações falham na
web local por CORS, o que já era esperado.

---

## Corrigir antes do teste fechado

### 1. A regra dos 365 dias do IRS está errada para ações e ETFs
- **O problema:** `hooks/usePortfolioLots.ts:27` marca qualquer lote detido há 365 dias ou
  mais como `irsExempt`. O `components/investments/LotsModal.tsx` mostra então "Isento IRS"
  e "Nd para isenção" em ações e ETFs, porque o modal abre a partir de `AnaliseModal` e
  `FundamentalsModal`.
- **O que diz a lei:** em Portugal, a isenção aos 365 dias só existe para cripto. O próprio
  ecrã Fiscal diz que nas ações "a taxa é sempre 28% independentemente do período de
  detenção" (`app/(tabs)/fiscal.tsx:209`). A app contradiz-se a si mesma, e no ponto que é o
  seu maior trunfo.
- **Porquê agora:** um testador que confie no selo pode vender a pensar que não paga
  imposto. É o tipo de erro que destrói a confiança numa app de finanças.
- **Correção:**
  - Calcular a isenção só quando `asset_type === 'CRYPTO'`.
  - Em ações e ETFs, contar os dias apenas como informação para o englobamento (ver abaixo).
- **Rever no `fiscal.tsx`, de preferência com um contabilista:**
  - Desde o OE 2023, as mais-valias de títulos detidos menos de 365 dias têm englobamento
    obrigatório quando o rendimento coletável chega ao último escalão. "Sempre 28%" não é
    exato para todos.
  - A nota que diz que BTC → ETH é um facto tributável parece contrariar o regime de 2023,
    em que a permuta entre criptoativos não é tributada no momento da troca.
  - O cabeçalho ainda diz "IRS 2025".

### 2. O primeiro uso não pergunta o número que mais importa
- **O problema:** o onboarding (`app/(auth)/onboarding.tsx`) tem 4 passos: nome, perfil,
  objetivo e horizonte. Não pergunta o rendimento, e é o rendimento que alimenta o Início
  inteiro: "Este mês", a regra, a taxa de poupança e o "livre para gastar".
- **Pergunta inútil:** o `invest_goal` do passo 3 grava-se mas não é usado em lado nenhum (só
  aparece nas Definições).
- **Duplicação:** o perfil de investidor é declarado no onboarding e volta a ser perguntado
  no Quiz das Ferramentas.
- **Resultado:** depois do registo, o Início abre vazio ou sem sentido até a pessoa descobrir
  o lápis do rendimento.
- **Proposta:** ver o primeiro minuto, na secção Simplificação.

### 3. O Investir tem demasiadas coisas e as ações principais estão no fundo
- **O que lá está, por ordem:**
  1. Bolsa/Poupança, valor e P/L, "Ver Análise Detalhada"
  2. Cartão de tetos, gráfico com 6 períodos
  3. Donut com Ativos/Tipo/Setor, Editar Ativos
  4. Análise do portfólio com 6 vistas
  5. Notícias com 9 categorias
  6. Só no fim: Importar XTB, Corretoras e Novo Ativo
- **O fluxo mais lento:** registar uma segunda compra de um ativo que já existe passa pela
  análise do ativo e depois pelos lotes.
- **Correção na 1.9.0:**
  - Um único botão "Adicionar" no topo, com três opções: compra, importar ou ativo novo.
  - A compra adiciona um lote ao ativo existente.
  - Os tetos só aparecem se estiverem definidos.
  - As notícias ficam fechadas por omissão.
- **Ficheiros:** `app/(tabs)/investimentos.tsx`, `NovoAtivoModal.tsx`, `LotsModal.tsx`.

### 4. Os ecrãs não parecem da mesma app
- **Cabeçalho:** o Início tem o cabeçalho novo. Orçamento, Investir, Créditos, Comissões,
  Relatórios, Fiscal, Ferramentas e Assistente ainda mostram "DeskMint / Olá,
  tester@deskmint.app", ou seja, o email no lugar do nome (`components/ui/Header.tsx`).
- **Percentagens:** no Investir aparece "+0.00%" e "+0.0%" com ponto, ao lado de "0,2%"
  noutros ecrãs.
- **Emojis como ícones:** no Fiscal, nas dicas dos Créditos e nas notícias.
- **Prioridade:** já está no plano da 1.9.0. Fica aqui porque é a primeira impressão do
  teste fechado.

### 5. As Comissões confundem quem não trabalha à comissão
- **O que são:** a funcionalidade regista comissões de serviços como tours e táxi, com
  estados a validar, a pagar e pagas (`notes/02-Features/comissoes.md`).
- **Onde aparecem:**
  - No Mais.
  - Nos Relatórios: "Este mês já faturaste", "A receber deste mês", "Média dias a receber".
- **O efeito:** para a maioria dos utilizadores não faz sentido e faz a app parecer de nicho.
- **Correção:** escondê-las atrás de uma opção "Recebo comissões" nas Definições, desligada
  por omissão. Os Relatórios deixam de mostrar os blocos de comissões quando a opção está
  desligada.
- **Ficheiros:** `app/(tabs)/mais.tsx`, `app/(tabs)/relatorios.tsx`, `app/definicoes.tsx`.

### Riscos técnicos que importam já
- **Exatidão fiscal:** o ponto 1 é o único risco grave.
- **Notificações:** `app/notificacoes.tsx:61` chama `markAllRead` ao montar o ecrã. Numa
  carga direta, a mutação corre antes da sessão e falha com "Cannot read properties of null
  (reading 'user')". O mesmo acontece em `market-news`. O ideal é esperar por `session` antes
  de mutar ou consultar. Não é grave, mas aparece no Sentry.
- **Aviso do React na web:** "Received `%s` for a non-boolean attribute" é ruído, mas vale
  identificar o componente.
- **Fora de prioridade antes do teste:** dívida de cores (já está no plano), ESLint e modo
  escuro.

---

## Funcionalidades confusas, duplicadas ou pouco usadas

| O quê | Onde | Porquê | Proposta |
|---|---|---|---|
| Motor FIRE e Simulador FIRE | `components/ferramentas/` | Duas ferramentas para a mesma pergunta | Juntar numa só, usando o portfólio real |
| Projeção no Início, separador Projeção na Análise e Calculadora ETF | Início, `PortfolioInsights.tsx`, Ferramentas | Três projeções com pressupostos diferentes | Manter a do Início; a Calculadora ETF fica como "e se eu poupar X por mês" |
| Quiz do Investidor e passo 2 do onboarding | Ferramentas, onboarding | O mesmo perfil perguntado duas vezes | O quiz passa a ser a opção "Não sei" no onboarding |
| Pesquisa de Ativos com "histórico simulado" | Ferramentas | Dados simulados ao lado de dados reais induzem em erro | Tirar, ou usar histórico real (já existe `useYahooChart`) |
| Relatórios | Mais | Repete o Início (rendimento, P/L, top despesas) mais as comissões | Juntar num resumo mensal no Orçamento |
| Dicas fixas nos Créditos | `components/creditos/DicasFinanceiras.tsx` | Quatro cartões de texto genérico, sempre visíveis | Uma linha que abre as dicas, ou só quando há créditos |
| Simulador com o teu portfólio e Calculadora de Mais-Valias | Fiscal | Duas calculadoras no mesmo ecrã | Uma só, que parte do portfólio e deixa editar |

## Fluxos com passos a mais
- **Primeiro uso:** 4 perguntas, das quais só 2 são usadas, e mesmo assim o Início fica vazio.
  Ver o primeiro minuto abaixo.
- **Registar uma compra de um ativo existente:** Investir → ativo → análise → lotes →
  adicionar. Deve ser "Adicionar → Compra → escolher ativo".
- **Adicionar uma despesa** (botão "+" → modal → tipo → valor → categoria): é razoável. O
  ganho seria sugerir a última categoria usada.

---

## Concorrentes

As fontes são sobretudo blogues de comparação, alguns de empresas concorrentes, e os preços
não batem certo entre elas. Fica uma linha por app sobre o que fazem melhor do que nós.

| App | O que faz melhor |
|---|---|
| YNAB | Um método: dar destino a cada euro antes de o gastar, o que muda comportamentos |
| Monarch Money | Visão de casal ou agregado e do património, com acesso partilhado |
| Copilot Money | Polimento visual e categorização automática (só Apple) |
| Wallet (BudgetBakers) | Sincronização bancária na UE (paga) |
| Spendee | Carteiras partilhadas e multi-moeda por carteira |
| Fintonic | Ligação gratuita a bancos portugueses e espanhóis |
| Getquin | Comunidade em torno da carteira e um plano grátis generoso |
| Parqet | Importação de corretoras e relatórios pensados para investidores europeus |
| Snowball | Dividendos: calendário e previsão de rendimento |
| Delta | Muitos tipos de ativos, cripto incluída, no telemóvel |

### As 5 ideias que mais valem a pena

| # | Ideia | Inspiração | Esforço | Porquê e onde |
|---|---|---|---|---|
| 1 | **Resumo para o IRS:** vendas do ano, mais-valias por anexo (G/J) e cripto com menos ou mais de 365 dias, a partir dos lotes | Parqet | Médio | Transforma o Fiscal de texto informativo numa ferramenta. Depende da correção do ponto 1. `fiscal.tsx`, `usePortfolioLots.ts` |
| 2 | **Atribuir o que sobra:** um toque para mandar o "livre" do mês para um objetivo ou para o fundo de emergência | YNAB | Pequeno | O Início já mostra "por atribuir". Falta a ação. `index.tsx`, `useSavingBuckets.ts` |
| 3 | **Importação CSV de mais corretoras** (Degiro, IBKR) | Parqet, Getquin | Médio | Introduzir dados à mão é o maior atrito num tracker. Já existe a base do `XtbImportModal`. |
| 4 | **Calendário de dividendos** e rendimento anual previsto | Snowball, Getquin | Médio | Dá uma razão para abrir a app todos os meses. Usa o proxy `market-data`. |
| 5 | **Cripto que passa a isenta em N dias** como alerta nas notificações | Exclusivo DeskMint | Pequeno | Torna visível a vantagem dos 365 dias. `useNotificationEngine.ts` |

**Fora por agora:**
- Sincronização bancária: exige um agregador PSD2, que custa dinheiro e tem suporte frágil,
  segundo as queixas sobre a Wallet e o Spendee.
- Partilha a dois: é grande.

### O que só a DeskMint tem, e como o mostrar
- **IRS e regra dos 365 dias da cripto:**
  - Hoje está enterrado em Mais → Fiscal.
  - Depois do ponto 1 corrigido, entre janeiro e junho aparece no Início um cartão "IRS
    2026", com vendas do ano, mais-valias e o prazo de entrega.
  - No resto do ano, o alerta da ideia 5.
- **Certificados de aforro e depósitos:**
  - Estão em Investir → Poupança, um separador fácil de não ver.
  - Devem aparecer como opção no "Adicionar" e como mosaico "Poupança" no cartão do
    património (já existe, mas só aparece quando é maior que 0).
- **Foco em Portugal:** a retenção de 28% nos juros, o Anexo J e o fundo de emergência
  "à portuguesa" devem estar em frases curtas no primeiro minuto e na ficha da Play, não só
  no Fiscal.

---

## Simplificação

**Tirar:**
- O passo "objetivo" do onboarding (`invest_goal` não é usado).
- A Pesquisa de Ativos com histórico simulado.

**Juntar:**
- Os dois simuladores FIRE.
- As duas calculadoras do Fiscal.
- Os Relatórios num resumo mensal no Orçamento.

**Esconder:**
- Comissões: só com a opção "Recebo comissões".
- Tetos: só quando estão definidos.
- Notícias: fechadas por omissão.
- Dicas dos Créditos: só quando há créditos.

### Primeiro minuto (proposta)
1. **Um só ecrã depois do registo:** nome, rendimento líquido mensal e "Investes?", com as
   respostas XTB / Trading 212 / outra / ainda não.
2. **Início já com números reais.** O "Este mês" e a regra funcionam desde o primeiro
   segundo.
3. **Lista de 3 passos no Início** (`QuickstartChecklist`):
   1. "Adiciona as despesas fixas", com sugestões pré-preenchidas: renda, luz, telemóvel,
      ginásio.
   2. "Cria um objetivo".
   3. "Importa ou adiciona os teus investimentos".
4. **Perfil de investidor:** pergunta-se ao abrir o Investir pela primeira vez, com
   "Moderado" por omissão e a opção "Não sei", que abre o quiz.

### O Mais
- **Sobe:** Fiscal, como cartão sazonal no Início e entrada no topo do Mais.
- **Fica:** Créditos e Definições.
- **Desce ou desaparece:**
  - Comissões: passa a opcional.
  - Relatórios: junta-se ao Orçamento.
  - Ferramentas: fica com 3 ferramentas (FIRE, Otimizador de Débito, Triângulo).

---

## Backlog (depois do teste fechado)
- As ideias 2 a 5 dos concorrentes.
- O cartão sazonal do IRS no Início.
- A Pesquisa de Ativos com histórico real.
- A partilha a dois.
- As tarefas que já estavam no backlog do AGENTS.md: modo escuro, Inter e classificação na
  importação.

## Fontes
- [YNAB vs Monarch vs Copilot — Asian Efficiency](https://www.asianefficiency.com/technology/copilot-money-vs-monarch-vs-ynab/)
- [YNAB vs Monarch vs Copilot — InvestorMint](https://investormint.com/software-tools/ynab-vs-monarch-vs-copilot-budgeting-app)
- [Copilot vs YNAB (página da Copilot)](https://www.copilot.money/compare/ynab)
- [Portfolio tracker comparison — MyFinanceTools (concorrente)](https://myfinancetools.io/portfolio-tracker-comparison/)
- [Best Portfolio Trackers in Europe 2026 — Freenance](https://freenance.io/financial-tools/best-portfolio-trackers-2026/)
- [Best free budgeting apps Europe 2026 — Freenance](https://freenance.io/budgeting/best-free-budgeting-apps-europe/)
- [Wallet by BudgetBakers review 2026 — Finny](https://getfinny.app/blog/wallet-budgetbakers-review-2026)
- [Spendee — Capterra](https://www.capterra.com/p/238829/Spendee/)

## Ligações
- [[02-Features/lotes-irs]]
- [[02-Features/comissoes]]
- [[02-Features/autenticacao-onboarding]]
- [[02-Features/investimentos-portefolio]]
