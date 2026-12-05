---
tipo: decisao
data: 2026-12-05
---
# Um só tema claro, com as cores definidas num só sítio (1.9.0)

**Contexto:** a app misturava três estilos: fundo verde-acinzentado com cartões brancos, botões azul-marinho no Assistente e Definições em modo escuro. Havia uma escala Tailwind `dark-*` invertida (`dark-50` = texto escuro, `dark-900` = fundo claro) com ~600 usos, e ~1 400 cores hex escritas à mão em 60 ficheiros. A maqueta "Início — proposta" (dez 2026) fixou a paleta.

**Decisão:**
- As cores vivem só em `theme/tokens.js`, com nomes de função: `brand` #0B3B36, `accent` #0F766E, `canvas` #F6F7F9 (fundo), `surface` #FFFFFF (cartões), `line` #EEF2F6 (bordas), `ink` #0F172A (texto), `muted` #64748B (secundário), `expense` #F97316, mais `accentSoft`, `surfaceMuted`, `pressed`, `inkSoft`, `subtle`, `onBrand`, `danger` e `warning`.
- O Tailwind lê esse ficheiro (`bg-canvas`, `bg-surface`, `border-line`, `text-ink`, `text-muted`, `bg-accent`…). Os estilos inline usam `colors` de `lib/theme.ts`.
- A escala `dark-*` fica, marcada como antiga, mas aponta para as cores novas. Desaparece ecrã a ecrã, à medida que cada um é refeito.
- Regra: não se escrevem cores hex nos ecrãs. Se faltar uma cor, acrescenta-se um nome em `theme/tokens.js`.
- A 1.9.0 só sai num build quando todos os ecrãs estiverem passados: não há builds no estado intermédio.

**Alternativas consideradas:**
- *Reescrever os 31 ficheiros com classes `dark-*` de uma vez:* muito risco num só passo, sem ganho visível em relação a reapontar a escala.
- *Fonte Inter já:* fica no backlog. No Android cada peso precisa de família própria (298 `fontWeight` inline) e obriga a testar num build; rende menos do que cores e arrumação.
- *Modo escuro:* backlog. Com as cores num só sítio passa a ser um segundo conjunto de valores.

**Consequências:** no passo 1 (5 dez 2026) mudou só o que usa classes: fundo #F6F7F9, cartões brancos, bordas mais leves, em toda a app. As cores hex escritas à mão (Definições escuras, cabeçalho verde, chips azul-marinho do Assistente, calendário das Comissões, modal dos Tetos, chips da Nova Despesa, botões do Novo Crédito) ficam como estavam até cada ecrã ser passado.

Ligações: [[05-Releases/v1.7.0]]
