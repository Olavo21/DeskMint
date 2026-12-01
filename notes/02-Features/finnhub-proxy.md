---
tipo: feature
estado: em-curso
versao: 1.7.0
criado: 2026-11-08
---
# Proxy da Finnhub

## Objetivo
Tirar a chave da Finnhub do APK. Todas as chamadas da app à Finnhub passam por uma edge function, que passa a ser o único sítio onde se trata a cache, os 429 e o reporte ao Sentry.

## Comportamento esperado
- Nenhuma chamada da app vai diretamente a `finnhub.io`. A app chama a edge function com o JWT do utilizador e a função chama a Finnhub com `FINNHUB_KEY` lido de `Deno.env`
- `EXPO_PUBLIC_FINNHUB_KEY` sai do código, do `.env.local` e das env vars do EAS (`preview` e `production`)
- Ticker bar, notícias, pesquisa de tickers e detalhe do ativo continuam a funcionar como hoje
- Um 429 mostra "Limite de pedidos atingido, tenta daqui a pouco", diferente de "sem dados para este ativo" e de um erro genérico — incluindo no `FundamentalsModal`, que hoje mostra a mesma mensagem para tudo

## Endpoints usados hoje pela app
| Endpoint Finnhub | Ficheiro | Quem usa |
|---|---|---|
| `/quote` | `hooks/useTickerBarQuotes.ts` | `components/TickerBar.tsx` (refetch a cada 60 s; cripto como `BINANCE:XXXUSDT`) |
| `/search` | `hooks/useTickerSearch.ts` | `components/investments/NovoAtivoModal.tsx` (debounce 400 ms) |
| `/news?category=` | `lib/newsApi.ts` → `getMarketNews` | `hooks/useMarketNews.ts` → `components/investments/MarketNews.tsx` |
| `/company-news` | `lib/newsApi.ts` → `getCompanyNews`, `getMultiNews`, `getSectorNews`, `getPortfolioNews` | `hooks/useCompanyNews.ts` (StockDetailModal), `hooks/useMarketNews.ts` |

Já no servidor (não mudam de sítio): `stock-fundamentals` (`stock/metric`, `stock/profile2`, `quote`) e `investment-chat` (`quote`, `company-news`).

## Notas técnicas
- Ficheiros/ecrãs afetados: os quatro da tabela; `components/investments/MarketNews.tsx` perde o `HAS_KEY` e o ecrã "Adiciona EXPO_PUBLIC_FINNHUB_KEY"; `components/investments/FundamentalsModal.tsx` (mensagem de 429)
- Supabase: edge function `market-data` com lista fechada de operações (`quotes`, `search`, `market-news`, `company-news`) — nunca um proxy genérico que aceite qualquer caminho. Decisões de implementação no AGENTS.md, secção "Proxy da Finnhub"
- Autenticação: `auth.getUser()` com o JWT do cliente, igual ao `stock-fundamentals`
- Cache: os dados de mercado não são do utilizador, por isso a cache pode ser partilhada por endpoint + parâmetros. TTL: quote 60 s, notícias 5 min, pesquisa 24 h (tabela `dm_market_cache`). Regra de [[03-Decisoes/cache-nao-guarda-falhas]]: só se guardam respostas `ok`
- Limites: o plano grátis tem uma quota por chave para todos os utilizadores. Limite por utilizador em `dm_rate_limits` e um `/quote` em lote por pedido do ticker bar (hoje é um pedido por ativo a cada 60 s)
- 429 e falhas: reutilizar `supabase/functions/_shared/sentry.ts` (`failureFromStatus`, `failureFromError`, `reportFinnhubFailures`) e `FINNHUB_TIMEOUT_MS`. Nunca logar o URL (leva o token)
- Resposta ao cliente com um estado explícito (`ok` / `sem_cobertura` / `limite_pedidos` / `erro`), igual ao do `investment-chat`
- Sufixos: manter as regras atuais (`.US` sai, cripto passa a `BINANCE:XXXUSDT`) dentro da função — ver [[04-Bugs/sufixo-us-finnhub]]
- CORS: a app nativa não precisa. A build Web corre em `https://www.deskmint.app` (`deskmint.app` redireciona para lá): aceitar as duas, via `_shared/cors.ts`
- **Fora do proxy, mas no mesmo build:** a Receita/Emp. do `FundamentalsModal` passa de € para "$" (`unit` e os textos `good`/`bad`/`example` de `revenuePerEmployee` em `lib/fundamentalsMetrics.ts`). O valor vem da Finnhub em USD. Ver [[03-Decisoes/moeda-receita-empregado-aproximada]]. *Nice to have, não bloqueia:* o campo mostra `7213500.00` (o modal faz `toFixed(2)` a tudo); a linha "≈ 7.2M por empregado" por baixo já o torna legível

## Fora do proxy, no mesmo build: texto do veredito da Análise
Item separado do proxy, com critério de pronto próprio, para uma falha num não ser confundida com uma falha no outro. A regra **não** muda. Ver [[03-Decisoes/veredito-texto-antes-da-regra]].

- **O que faz:** quando há vermelhos, o veredito do `FundamentalsModal` mostra que métricas o impediram de subir. Formato: rótulo do veredito + ` · ` + `label` da métrica + `getLightLabel` em minúsculas (ex.: "Qualidade moderada · Beta muito volátil")
- **Vários vermelhos:** mostrar até dois e depois "+N" (ex.: "· Beta muito volátil, P/E caro +1")
- **Sem vermelhos:** o texto fica igual ao de hoje
- **Ficheiros:** `lib/fundamentalsMetrics.ts` (`computeVerdict` passa a devolver as métricas a vermelho, não só a contagem) e o cartão do veredito no `FundamentalsModal`
- **Tradução:** os textos do veredito e os rótulos dos semáforos estão hoje escritos à mão em português, fora do `t()` (bug em produção: [[04-Bugs/i18n-veredito-semaforos]]). O sufixo novo junta os dois, por isso **as 33 strings (27 rótulos de semáforo + 6 do veredito) passam para o `t()` neste build, nos três idiomas** (confirmado a 8 nov 2026). As fichas de informação e o resto do modal ficam no backlog

**Critérios de pronto (veredito):**
- [ ] NVDA (Beta 2,35, resto como a 8 nov): "Qualidade moderada · Beta muito volátil" — lógica confirmada a 30 nov com os valores reais (Beta 2,42); falta ver no ecrã
- [ ] Um ticker sem vermelhos mostra o veredito sem sufixo
- [ ] Com três ou mais vermelhos aparecem dois nomes e "+N", e o texto não sai do cartão
- [ ] Os mesmos casos com a app em inglês
- [ ] Em inglês e espanhol, nenhum rótulo de semáforo nem texto do veredito aparece em português
- [x] O veredito (alta / moderada / fragilidades) é o mesmo de antes para os mesmos valores, porque a regra não mudou (30 nov 2026: 200 000 combinações aleatórias comparadas com a versão anterior, 0 diferenças)

## Progresso
- **22 nov 2026:** função `market-data` (`b13258b`) e migração da app (`dd48fc5`). `tsc` e `deno check` a passar; camada da Finnhub testada contra a API real (NVDA, BTC como `BINANCE:BTCUSDT`, VWCE.DE sem cobertura, pesquisa, notícias, chave inválida → `auth_error`). Por fazer: teste com a app, build
- **22 nov 2026:** `dm_market_cache` criada e `market-data` em produção. Testada ao vivo com `tester@deskmint.app`: cotações e notícias `ok`, segunda chamada servida pela cache (mesmo `fetched_at`), 401 sem JWT, contador de `dm_rate_limits` a subir só nos pedidos válidos, tickers maliciosos sem chegar à Finnhub, erros genéricos
- **30 nov 2026:** `deskmint.app` redireciona para `www.deskmint.app`, que é a origem real da build Web. CORS corrigido para aceitar as duas (`59f6134`, `_shared/cors.ts`), também na `stock-fundamentals` e no `investment-chat` (`bcbc938`). Deploy das três e teste ao vivo das duas origens feitos. Depois do push, o bundle Web publicado deixou de ter a chave e `finnhub.io` (verificado no `www.deskmint.app`)
- **30 nov 2026, fora do proxy (`bf76e41`):** texto do veredito, semáforos e veredito no `t()`, e Receita/Emp. em "$". Testado com o i18next real e os `locales` do projeto, nos três idiomas: NVDA real dá "Qualidade moderada · Beta muito volátil" / "Moderate quality · Beta very volatile" / "Calidad moderada · Beta muy volátil"; sem vermelhos, sem sufixo; com três ou mais, dois nomes e "+N". Entraram 37 strings por língua, não 33: o plural do subtítulo "Fragilidades" passou a duas chaves (7 do veredito), e os rótulos `Margem Op.`, `Dív./Capital` e `Receita/Emp.` também, porque aparecem no sufixo e o critério "nada em português em inglês" falhava sem eles. "Fraco" da Margem Op. passou a "Fraca" (concordância). Falta ver no ecrã, num build: o texto dentro do cartão e a língua a mudar com o modal aberto
- **Achado, não corrigido (regra igual):** com zero vermelhos e menos de metade de verdes, o veredito é "Fragilidades detectadas" com "0 indicador crítico". Já era assim. Fica para a revisão da regra em [[01-Ideias/veredito-qualidade-vs-risco]]
- **1 dez 2026, rotação da chave:** Regenerate na Finnhub (a nova termina em `…b7o4fg`) e secret `FINNHUB_KEY` atualizado pelo dono no terminal. A primeira tentativa gravou um valor que a Finnhub não aceitava (provavelmente o texto de exemplo do comando): durante uns minutos, `market-data` deu `erro` e `stock-fundamentals` 503. Corrigido ao regravar com a chave copiada. **Meia hora depois do Regenerate, a chave antiga ainda respondia 200 na Finnhub**, ao contrário do que diz a nota de 23 set (que a invalida "no instante"). A chave antiga saiu de `.env.local`, `.env.vercel`, da pasta `dist/` antiga e de dois logs em `.expo/dev/logs/`, e do EAS (`production` e `preview`). Na mesma noite a Finnhub já a recusava ("Invalid API key"), por isso a invalidação não é instantânea mas acontece. Falta só o Vercel

## Rollout
1. Implementar a função e migrar os quatro pontos da app; testar com o utilizador de teste
2. Deploy da função **antes** de publicar o build (a app nova depende dela; a antiga não)
3. Publicar a release 1.7.0
4. Esperar alguns dias pela adoção (ver as versões ativas na Play Console)
5. Só então carregar em **Regenerate** na Finnhub e atualizar o secret `FINNHUB_KEY` no Supabase. Quem ainda tiver a 1.6.0 perde o ticker bar, as notícias e a pesquisa — é o custo aceite
6. Remover `EXPO_PUBLIC_FINNHUB_KEY` do EAS

Decisão e porquê da ordem: [[03-Decisoes/finnhub-proxy-pendente]]. Problema que resolve: [[04-Bugs/expo-public-finnhub-key]].

## Critérios de pronto
- [x] `grep -r "finnhub.io\|EXPO_PUBLIC_FINNHUB_KEY"` em `app/ components/ hooks/ lib/` sem resultados (22 nov 2026, commit `dd48fc5`)
- [x] Bundle de produção sem a chave: `npx expo export --platform android` e procurar no output a chave atual e `finnhub.io` — zero ocorrências (30 nov 2026, antes do build 22)
- [x] `EXPO_PUBLIC_FINNHUB_KEY` removida das env vars do EAS (`eas env:list`): `production` e `preview`, 1 dez 2026
- [ ] Ticker bar, notícias de mercado, notícias do ativo e pesquisa testados num build `preview`
- [ ] 429 simulado mostra "tenta daqui a pouco" no ticker bar, nas notícias e no `FundamentalsModal`, e chega ao Sentry com `edge_function`, `runtime:edge`, `finnhub_endpoint` e `finnhub_failure:rate_limit`
- [ ] "Sem cobertura" (ex.: `VWCE.DE`) não gera evento no Sentry
- [ ] Cache verificada: duas aberturas seguidas do ticker bar = uma ida à Finnhub
- [ ] Receita/Emp. com "$" no `FundamentalsModal` (código feito em `bf76e41`, falta ver no ecrã)
- [x] Chave regenerada (1 dez 2026, antes da adoção completa — decisão de 30 nov, por a chave ter estado pública no site e nos APKs). `market-data` e `stock-fundamentals` testadas com a nova. `investment-chat` testado a seguir, depois de trocada também a chave da Anthropic ([[04-Bugs/anthropic-api-key-invalida]])

## Ligações
- [[03-Decisoes/finnhub-proxy-pendente]]
- [[04-Bugs/expo-public-finnhub-key]]
- [[04-Bugs/stock-fundamentals-cacheia-null]]
- [[02-Features/ticker-bar]]
- [[02-Features/sentry]]
