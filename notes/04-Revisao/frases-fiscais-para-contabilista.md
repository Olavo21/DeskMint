---
tipo: revisao
criado: 2026-12-05
estado: por enviar
---
# Frases sobre impostos na DeskMint — para revisão por um contabilista

A DeskMint é uma app de finanças pessoais para residentes em Portugal (orçamento, poupança e
carteira de investimentos). Abaixo estão **todas as frases sobre impostos que a app mostra em
português**, com o sítio onde aparecem. Pedimos que indique, para cada uma, se está **correta,
incompleta ou errada**, e a redação certa quando for o caso.

Todos os ecrãs fiscais terminam com: *"Informação geral, não substitui um contabilista."*

## Perguntas concretas

1. **Exclusão parcial por anos de detenção (ações e ETF):** a app aplica 10% do ganho excluído
   entre 2 e 5 anos de detenção, 20% entre 5 e 8 anos e 30% a partir de 8 anos. A regra está em
   vigor? Desde que ano de venda? Aplica-se só a ações e ETF, ou também a obrigações e fundos?
   Depende da data de compra?
2. **Englobamento obrigatório:** a app avisa que, para títulos detidos menos de 365 dias, o
   englobamento é obrigatório quando o rendimento coletável está no último escalão. A redação
   está certa?
3. **Cripto:** a app trata como isenta a mais-valia de cripto detida 365 dias ou mais e como
   tributada a 28% abaixo disso. As trocas entre criptoativos são tributadas no momento da troca?
   O staking/mining/airdrop é categoria B ou E?
4. **Menos-valias:** a app diz que basta declarar a perda para a poder deduzir nos 5 anos
   seguintes. O reporte exige optar pelo englobamento nesse ano?
5. **Contagem de prazos:** a app conta os 365 dias a partir da data de compra de cada lote e os
   anos pelo aniversário dessa data (29 de fevereiro passa a 1 de março). Está correto?

## O que os testadores veem (5 dez 2026)

O ecrã Fiscal (secções 3 e 4) está escondido atrás de uma flag
(`FISCAL_SCREEN_ENABLED`, em `lib/config.ts`) até esta revisão: sem ela não há
entrada no "Mais", e aberto por endereço mostra só "Ecrã Fiscal em revisão".
**Continuam visíveis aos testadores**, porque estão no Investir e não no Fiscal:
a secção 1 (lotes), a 2 (notificação da cripto) e a 5 (vista Imposto). São
estas as mais urgentes de rever.

## 1. Lotes de um ativo (Investir → Análise detalhada → ativo → Lotes)

Cada compra (lote) mostra uma etiqueta conforme o tipo de ativo:

| Tipo | Situação | Etiqueta / frase |
|---|---|---|
| Cripto | < 365 dias | "Isenta em N dias" |
| Cripto | ≥ 365 dias | "Isenta de IRS" |
| Ações e ETF | < 365 dias | "Menos de 365 dias" + "Pode ter englobamento obrigatório se estiver no último escalão de IRS." |
| Ações e ETF | 365 dias a 2 anos | "Exclusão de 10% em N dias" |
| Ações e ETF | 2 a 5 anos | "Exclusão de 10% do ganho" + "Passa a 20% daqui a N dias." |
| Ações e ETF | 5 a 8 anos | "Exclusão de 20% do ganho" + "Passa a 30% daqui a N dias." |
| Ações e ETF | ≥ 8 anos | "Exclusão de 30% do ganho" |
| Obrigações e outros | — | sem etiqueta |

Resumo no topo: "Isentos x/y" (cripto) ou "Com exclusão parcial x/y" (ações e ETF).
Botão de registo de compra (ações): "Regista o lote para controlo fiscal (dias e anos de detenção)".
Rodapé da lista de lotes: "Informação geral, não substitui um contabilista."

## 2. Notificação automática (só cripto)

> **Cripto isenta em breve — BTC**
> Um lote de BTC comprado a dd/mm/aaaa fica isento de IRS daqui a N dias (dd/mm/aaaa). Se venderes antes, a mais-valia é tributada.

Enviada quando falta 30 dias ou menos, no máximo uma vez por mês por ativo.

## 3. Simulador "com o teu portfólio" (ecrã Fiscal)

- Cripto ≥ 365 dias: "Isento · Cripto detida N dias (regra ≥ 365 dias PT)"; imposto 0 €.
- Restantes, com ganho: "Taxa Autónoma 28% · N dias detidos"; imposto = 28% do ganho.
- Ações e ETF com 2+ anos: imposto = 28% sobre (100% − exclusão) do ganho, com a etiqueta
  "Imposto estimado (28% sobre 90% do ganho)" e a nota "Detido há 2 anos ou mais: 10% do
  ganho fica fora do imposto."
- Ações e ETF com < 365 dias: "Menos de 365 dias: pode ter englobamento obrigatório se estiver
  no último escalão de IRS."
- Nota de englobamento: "se a tua taxa marginal de IRS for inferior a 28%, somar estas
  mais-valias ao rendimento colectável pode ser mais vantajoso."
- Nota de menos-valia: "declara no Anexo G mesmo com prejuízo — podes compensar com lucros do
  mesmo ano ou nos próximos 5 anos fiscais."

## 4. Ecrã Fiscal (texto integral)

Cabeçalho: "Portugal · IRS" / "Fiscalidade".
Aviso no topo: "Informação geral, não substitui um contabilista. As regras fiscais mudam com
frequência: confirma sempre a tua situação com um profissional."
Destaques: "28% — Taxa liberatória sobre mais-valias e dividendos"; "365 — Dias para isenção
de cripto (+ de 1 ano)".

Etiquetas usadas: *Obrigatório*, *Atenção*, *Isento* (só cripto ≥ 365 dias), *Vantagem*, *Info*.



### Contas e Brokers Estrangeiros

- _Aviso (obrigatorio):_ Todos os rendimentos obtidos em bancos ou brokers estrangeiros devem ser declarados no IRS em Anexo J — independentemente do valor.
- **Trade Republic (banco alemão)** — Declarar juros _(etiqueta: obrigatorio)_
  É um banco licenciado na Alemanha. Juros da conta poupança (ex: 3.75% a.a.) declarar em Anexo J como rendimentos de capitais. Retenção na fonte alemã pode ser creditada em Portugal.
- **XTB (broker polaco)** — Declarar mais-valias e dividendos _(etiqueta: obrigatorio)_
  Vendas de ETFs/ações: Anexo G. Dividendos recebidos: Anexo J. O XTB emite relatório anual de transações — exportar em formato PDF/CSV antes do IRS.
- **Degiro (broker holandês)** — Declarar mais-valias e dividendos _(etiqueta: obrigatorio)_
  Mesmo processo que XTB. Descarregar o relatório anual em Degiro > Conta > Relatórios.
- **Interactive Brokers (EUA/Irlanda)** — Declarar tudo _(etiqueta: obrigatorio)_
  Conta em USD/EUR. Atenção à conversão cambial — mais-valias calculadas em EUR à data de compra e venda. Relatório disponível no portal IB.
- **Trading212 (Reino Unido/Bulgária)** — Declarar mais-valias e dividendos _(etiqueta: obrigatorio)_
  Relatório anual disponível na app. Declarar Anexo G (vendas) e Anexo J (dividendos).
- **Revolut (Lituânia — licença bancária EU)** — Declarar juros, mais-valias e dividendos _(etiqueta: obrigatorio)_
  A Revolut tem licença bancária na Lituânia. Juros da conta poupança e rendimentos do Revolut Invest declarar em Anexo J. Descarregar extrato anual em Revolut > Perfil > Extratos > Anual. Atenção: o Revolut pode fazer retenção na fonte lituana — creditar em Portugal para evitar dupla tributação.
- _Aviso (atencao):_ Conta poupança estrangeira (ex: Trade Republic) com saldo superior a €50.000 pode ter obrigações adicionais de reporte (Modelo 49). Consultar AT.gov.pt.

### Ações (Stocks)

- **Mais-valias (lucro na venda)** — 28% _(etiqueta: obrigatorio)_
  Calculado sobre: preço de venda − preço de compra − comissões. Declarar em Anexo G.
- **Dividendos de ações** — 28% _(etiqueta: obrigatorio)_
  Se o broker fez retenção na fonte (ex: 15% nos EUA via W-8BEN), a diferença até 28% deve ser regularizada em Portugal. Declarar Anexo J.
- **Ações e ETF detidos < 365 dias** — Pode haver englobamento _(etiqueta: atencao)_
  Não há isenção aos 365 dias para ações e ETF. Se os títulos forem detidos menos de 365 dias e o teu rendimento coletável estiver no último escalão de IRS, o englobamento é obrigatório (deixa de valer a taxa de 28%).
- **Ações e ETF detidos 2 anos ou mais** — Exclusão parcial _(etiqueta: vantagem)_
  Parte do ganho fica de fora do imposto: 10% entre 2 e 5 anos de detenção, 20% entre 5 e 8 anos, 30% a partir de 8 anos. O resto é tributado normalmente.
- **Ação vendida com PERDA (menos-valia)** — Declarar em Anexo G _(etiqueta: obrigatorio)_
  Mesmo vendendo com prejuízo, tens de declarar no IRS (Anexo G, Quadro 9). É fundamental fazê-lo para poder deduzir as perdas em mais-valias futuras nos próximos 5 anos. Exemplo: perdes €500 na TSLA em 2024 → podes descontar esses €500 de lucros em ETFs ou ações até 2029.
- _Aviso (atencao):_ Se não declarares a menos-valia no ano em que ocorreu, PERDES o direito a usá-la como dedução futura. O AT não aceita declarações retroactivas de prejuízos.
- _Aviso (info):_ Formulário W-8BEN: ao assinar este formulário num broker americano, a retenção na fonte americana em dividendos fica em 15% (vs 30% sem o formulário), e regularizas os restantes 13% em Portugal.

### ETFs — Acumulativos vs Distributivos

- _Aviso (info):_ A grande maioria dos ETFs irlandeses (domiciliados na Irlanda) disponíveis na Europa beneficiam de isenção de withholding tax em dividendos internos — vantagem fiscal importante vs ETFs americanos.
- **ETFs Acumulativos (ex: VWCE, SXRV, LSMC)** — Só na venda _(etiqueta: vantagem)_
  Reinvestem os dividendos internamente. Não há tributação anual. Só pagas 28% na mais-valia quando venderes. Vantagem: compound interest sem fricção fiscal anual.
- **ETFs Distributivos (ex: VWRL, IWDA.AS)** — 28% por dividendo _(etiqueta: atencao)_
  Distribuem dividendos periodicamente (trimestral ou anual). Cada distribuição é tributada a 28% — mesmo que reinvestas manualmente. Menos eficiente fiscalmente que acumulativos.
- **ETFs domiciliados na Irlanda (.IE ISIN)** — Vantajoso _(etiqueta: vantagem)_
  Portugal tem convenção de dupla tributação com a Irlanda. ETFs como VWCE.DE (domiciliado na Irlanda, listado em Frankfurt) beneficiam de 0% withholding tax interno.
- **ETFs americanos (ex: QQQ, SPY, VTI)** — Não recomendado _(etiqueta: atencao)_
  Investidores europeus não podem legalmente comprar novos ETFs americanos sem KIID (MiFID II). Além disso, sujeitos a estate tax americana de 40% para não-residentes com >$60k em ativos EUA.
- _Aviso (info):_ 💡 VWCE, SXRV e LSMC são todos acumulativos e domiciliados na Irlanda — a escolha mais eficiente fiscalmente para investidores portugueses.

### Criptomoedas

- **Mais-valias detidas > 365 dias** — 0% (isento) _(etiqueta: isento)_
  Desde 2023. Criptoativos detidos mais de 1 ano estão isentos de IRS em Portugal. Data conta da compra original.
- **Mais-valias detidas < 365 dias** — 28% _(etiqueta: obrigatorio)_
  Declarar em Anexo G. As trocas entre criptoativos têm regras próprias: confirma com um contabilista.
- **Staking / Mining / Airdrop** — IRS progressivo _(etiqueta: atencao)_
  Considerados rendimentos de trabalho ou empresariais. Tributados à taxa marginal do IRS, não à taxa liberatória de 28%.

### Fundo de Emergência e Poupança

- **Conta poupança portuguesa (ex: CGD, Novobanco)** — 28% sobre juros _(etiqueta: obrigatorio)_
  Juros declarados em Anexo E. Normalmente a retenção na fonte já é feita pelo banco — verificar certificado anual.
- **Trade Republic — conta de poupança** — 28% sobre juros _(etiqueta: obrigatorio)_
  Banco alemão, sem retenção portuguesa automática. Os juros recebidos devem ser declarados em Anexo J. Guarda os extractos mensais como comprovativos.
- **Certificados de Aforro / Tesouro** — 28% sobre juros _(etiqueta: obrigatorio)_
  Emitidos pelo Estado português. Retenção na fonte efetuada automaticamente — normalmente não precisas de declarar separadamente.

### Formulários IRS — O que preencher

- **Anexo G** — Mais-valias _(etiqueta: info)_
  Vendas de ações, ETFs, fundos. Inclui data de compra, data de venda, preço de compra, preço de venda e comissões.
- **Anexo J** — Rendimentos estrangeiros _(etiqueta: info)_
  Dividendos, juros e mais-valias obtidos em brokers/bancos estrangeiros. Campo 8.2 para mais-valias, campo 7.A para rendimentos de capitais.
- **Anexo E** — Rendimentos de capitais PT _(etiqueta: info)_
  Dividendos de empresas portuguesas, juros de contas portuguesas. Frequentemente já vem pré-preenchido.
- **Prazo de entrega** — 1 Abril – 30 Junho _(etiqueta: atencao)_
  IRS do ano anterior: os rendimentos de [ano anterior] declaram-se entre abril e junho de [ano corrente].
- _Aviso (atencao):_ Guarda TODOS os comprovativos de compra e venda (notas de execução, extractos do broker) durante pelo menos 4 anos — o prazo de caducidade do AT é 4 anos.

### Dicas de Optimização Fiscal

- **Preferir ETFs acumulativos** — Diferimento fiscal _(etiqueta: vantagem)_
  Com ETFs acumulativos (VWCE, etc.) adiás o pagamento de impostos para quando venderes — permite que os dividendos compostos trabalhem sem tributação anual.
- **Englobamento: quando vale a pena?** — Rendimento colectável baixo _(etiqueta: info)_
  Se a tua taxa marginal de IRS for inferior a 28%, podes optar pelo englobamento (somar as mais-valias ao rendimento colectável). Calcula os dois cenários antes de escolher.
- **Compensar mais-valias com menos-valias** — Poupança real _(etiqueta: vantagem)_
  Se tens ETF A em lucro e ETF B em prejuízo, vender ambos no mesmo ano compensa fiscalmente. Técnica conhecida como 'tax-loss harvesting'.
- **W-8BEN no broker americano** — Reduz withholding EUA _(etiqueta: info)_
  Preenche no XTB/IBKR para reduzir retenção americana em dividendos de 30% para 15%. A diferença até 28% regularizas em Portugal.


### Calculadora de Mais-Valias
Opções: "ETF / Ação" (28%), "Cripto <365d" (28%), "Cripto ≥365d" (0% Isento).
Nota: "Menos-valia: podes compensar com ganhos do mesmo ano ou nos 5 anos seguintes."
Rodapé: "Estimativa simplificada. Não considera custos de transação, englobamento nem a
exclusão parcial por anos de detenção (ações e ETF com 2 anos ou mais). Informação geral, não
substitui um contabilista."

## 5. Investir → Análise do portfólio → Imposto

"Imposto estimado (28%)" sobre as mais-valias brutas; "Menos-valia — sem imposto".
Nota: "Simulação com taxa de 28% sobre todo o ganho. Não considera a isenção da cripto detida
365 dias ou mais, a exclusão parcial de ações e ETF com 2 anos ou mais, nem o englobamento.
Informação geral, não substitui um contabilista."

## 6. Poupança (depósitos e certificados de aforro)

"Estimativa: taxa líquida depois de 28% de imposto sobre os juros. Nos bancos portugueses é
retido na fonte; num banco estrangeiro é declarado no IRS, e na conta entra a taxa bruta."

## 7. Créditos (dicas)

As dicas do ecrã Créditos não mencionam impostos. "Fundo de emergência primeiro" e "Compara taxa
do crédito vs. retorno de investir" são conselhos gerais.
