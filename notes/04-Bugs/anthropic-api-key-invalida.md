---
tipo: bug
estado: resolvido
sentry: 
criado: 2026-12-01
---
# Chave da Anthropic do investment-chat recusada

**Como reproduzir:** POST a `investment-chat` com `{ "message": "…" }` e o JWT de um utilizador (ex.: `tester@deskmint.app`). Visto a 1 dez 2026 ao testar as funções depois de rodar a chave da Finnhub.
**Esperado vs. atual:** esperado uma resposta do Sr. Mint; atual HTTP 502 "Erro ao contactar o assistente". No log da função: `AuthenticationError: 401 … "invalid x-api-key"`.
**Causa:** o secret `ANTHROPIC_API_KEY` existe no Supabase, mas a Anthropic não aceita a chave (revogada ou expirada do lado deles). Não tem relação com a rotação da Finnhub: o secret não foi mexido nessa altura.
**Impacto:** nenhum para os utilizadores por agora. O assistente está atrás de `EXPO_PUBLIC_ENABLE_ASSISTANT`, desligada nos builds de produção. Bloqueia qualquer teste do Sr. Mint, incluindo a verificação pendente de `dm_agent_usage`/`dm_rate_limits` descrita no AGENTS.md.
**Correção:** criar uma chave nova em console.anthropic.com e atualizar o secret (`npx supabase secrets set "ANTHROPIC_API_KEY=…" --project-ref rmvogflwumxzylfbbuak`), sem a chave passar pelo chat. Depois repetir o POST acima.

Ligações: [[02-Features/assistente-srmint]]

**Resolvido a 1 dez 2026:** chave nova criada na consola da Anthropic e secret atualizado pelo dono. O mesmo POST deu 200: o Sr. Mint chamou `get_market_data` (já com a chave nova da Finnhub) e respondeu com a cotação da INTC. O modelo `claude-sonnet-4-6` continua disponível. Gravou uma linha em `dm_agent_usage` (841 tokens de entrada, 102 de saída, 1 chamada a ferramentas) e outra em `dm_rate_limits`.
